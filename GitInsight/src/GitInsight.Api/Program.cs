using System.Security.Cryptography;
using GitInsight.Api.Background;
using GitInsight.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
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

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();
app.UseMiddleware<GitInsight.Api.Middleware.TenantResolverMiddleware>();
app.MapControllers();

app.Run();

public partial class Program;
