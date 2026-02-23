using System.Security.Cryptography;
using System.Net.Sockets;
using GitInsight.Api.Background;
using GitInsight.Infrastructure;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddCors(options =>
{
    options.AddPolicy("GitInsightClient", policy =>
    {
        policy
            .WithOrigins("http://localhost:5173", "https://localhost:5173")
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});
builder.Services.AddSingleton<IWebhookEventQueue, InMemoryWebhookEventQueue>();
builder.Services.AddScoped<IWebhookEventProcessor, IssuesWebhookEventProcessor>();
builder.Services.AddScoped<IWebhookEventProcessor, RepositoryWebhookEventProcessor>();
builder.Services.AddScoped<IWebhookEventProcessor, LabelWebhookEventProcessor>();
builder.Services.AddScoped<IWebhookEventProcessor, MilestoneWebhookEventProcessor>();
builder.Services.AddScoped<IWebhookEventProcessor, ProjectsV2ItemWebhookEventProcessor>();
builder.Services.AddHostedService<SyncBackgroundService>();
builder.Services.AddHostedService<WebhookProcessingService>();

var connectionString = builder.Configuration.GetConnectionString("PostgreSQL")
    ?? "Host=localhost;Port=5432;Database=gitinsight;Username=postgres;Password=postgres";

var encryptionKey = builder.Configuration["Encryption:MasterKey"];
if (string.IsNullOrWhiteSpace(encryptionKey))
{
    encryptionKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
}

var gitHubApiBaseUrl = builder.Configuration["GitHub:ApiBaseUrl"] ?? "https://api.github.com";
builder.Services.AddGitInsightInfrastructure(connectionString, encryptionKey, gitHubApiBaseUrl);

var app = builder.Build();

var autoMigrate = app.Configuration.GetValue("Database:AutoMigrate", true);
if (autoMigrate && IsDatabaseEndpointReachable(connectionString, app.Logger))
{
    try
    {
        using var scope = app.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<GitInsightDbContext>();
        dbContext.Database.Migrate();
    }
    catch (Exception ex)
    {
        app.Logger.LogWarning(ex, "Database migration skipped because migration failed during startup.");
    }
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();
app.UseCors("GitInsightClient");
app.UseMiddleware<GitInsight.Api.Middleware.TenantResolverMiddleware>();
app.MapControllers();

app.Run();

static bool IsDatabaseEndpointReachable(string connectionString, ILogger logger)
{
    try
    {
        var builder = new NpgsqlConnectionStringBuilder(connectionString);
        var host = (builder.Host ?? "localhost").Split(',')[0];
        var port = builder.Port > 0 ? builder.Port : 5432;

        using var client = new TcpClient();
        var connectTask = client.ConnectAsync(host, port);
        if (!connectTask.Wait(TimeSpan.FromSeconds(2)))
        {
            logger.LogWarning("Database endpoint {Host}:{Port} is unreachable at startup. Skipping auto-migrate.", host, port);
            return false;
        }

        return true;
    }
    catch (Exception ex)
    {
        logger.LogWarning(ex, "Failed to evaluate database endpoint reachability. Skipping auto-migrate.");
        return false;
    }
}

public partial class Program;
