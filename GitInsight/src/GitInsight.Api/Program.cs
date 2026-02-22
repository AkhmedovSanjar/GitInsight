using System.Security.Cryptography;
using GitInsight.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddHostedService<GitInsight.Api.Background.SyncBackgroundService>();

var connectionString = builder.Configuration
        .GetConnectionString("PostgreSQL") ?? throw new InvalidOperationException("Connection string not found.");

var encryptionKey = builder.Configuration["Encryption:MasterKey"];
if (string.IsNullOrWhiteSpace(encryptionKey))
{
    encryptionKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
}

var gitHubApiBaseUrl = builder.Configuration["GitHub:ApiBaseUrl"] ?? throw new InvalidOperationException("GitHub API base URL not found.");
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
