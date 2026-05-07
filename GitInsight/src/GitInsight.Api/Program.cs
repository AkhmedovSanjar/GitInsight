using System.Net.Sockets;
using System.Text;
using System.Threading.RateLimiting;
using GitInsight.Api.Background;
using GitInsight.Api.Hubs;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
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
            .WithOrigins(
                "http://localhost:5173",
                "https://localhost:5173",
                "http://localhost:8080",
                "https://localhost:8080")
            .WithMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
            // Headers the SPA actually sends + SignalR upgrade headers.
            .WithHeaders(
                "Accept",
                "Authorization",
                "Content-Type",
                "X-Tenant-Id",
                "X-Requested-With",
                "x-signalr-user-agent")
            .AllowCredentials();
    });
});

var allowDevDefaults = builder.Environment.IsDevelopment();

var jwtKey = builder.Configuration["Auth:Jwt:Key"];
if (string.IsNullOrWhiteSpace(jwtKey))
{
    if (!allowDevDefaults)
    {
        throw new InvalidOperationException(
            "Auth:Jwt:Key is required outside Development. " +
            "Set Auth:Jwt:Key (e.g. env Auth__Jwt__Key) to a 32+ char secret, " +
            "or set Auth:AllowDevDefaults=true to opt into the deprecated dev fallback (will be removed).");
    }
    Console.Error.WriteLine("[CRITICAL] Auth:Jwt:Key not configured; using deterministic dev fallback. DO NOT USE IN PRODUCTION.");
    jwtKey = "dev-only-change-me-key-with-at-least-32-chars";
}
var jwtIssuer = builder.Configuration["Auth:Jwt:Issuer"] ?? "GitInsight";
var jwtAudience = builder.Configuration["Auth:Jwt:Audience"] ?? "GitInsight.Client";

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateIssuerSigningKey = true,
            ValidateLifetime = true,
            ValidIssuer = jwtIssuer,
            ValidAudience = jwtAudience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ClockSkew = TimeSpan.FromMinutes(1)
        };
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var accessToken = context.Request.Query["access_token"];
                var path = context.HttpContext.Request.Path;
                if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs"))
                {
                    context.Token = accessToken;
                }
                return Task.CompletedTask;
            }
        };
    });

builder.Services.AddAuthorization();

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    // Per-IP fixed window: 10 attempts per minute on /auth/login and /oauth/*.
    options.AddPolicy("auth-sensitive", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
});

builder.Services.AddSingleton<IWebhookEventQueue, InMemoryWebhookEventQueue>();
builder.Services.AddScoped<IWebhookEventProcessor, IssuesWebhookEventProcessor>();
builder.Services.AddScoped<IWebhookEventProcessor, RepositoryWebhookEventProcessor>();
builder.Services.AddScoped<IWebhookEventProcessor, LabelWebhookEventProcessor>();
builder.Services.AddScoped<IWebhookEventProcessor, MilestoneWebhookEventProcessor>();
builder.Services.AddScoped<IWebhookEventProcessor, ProjectsV2ItemWebhookEventProcessor>();
builder.Services.AddHostedService<SyncBackgroundService>();
builder.Services.AddHostedService<WebhookProcessingService>();

builder.Services.AddSignalR();
builder.Services.AddSingleton<INotificationService, NotificationService>();
builder.Services.AddHealthChecks();

var connectionString = builder.Configuration.GetConnectionString("PostgreSQL");
if (string.IsNullOrWhiteSpace(connectionString))
{
    if (!allowDevDefaults)
    {
        throw new InvalidOperationException(
            "ConnectionStrings:PostgreSQL is required outside Development. " +
            "Set the connection string (e.g. env ConnectionStrings__PostgreSQL), " +
            "or set Auth:AllowDevDefaults=true to opt into the deprecated localhost fallback (will be removed).");
    }
    Console.Error.WriteLine("[CRITICAL] ConnectionStrings:PostgreSQL not configured; using localhost/postgres/postgres dev fallback. DO NOT USE IN PRODUCTION.");
    connectionString = "Host=localhost;Port=5432;Database=gitinsight;Username=postgres;Password=postgres";
}

var encryptionKey = builder.Configuration["Encryption:MasterKey"];
var usingFallbackEncryptionKey = false;
if (string.IsNullOrWhiteSpace(encryptionKey))
{
    if (!allowDevDefaults)
    {
        throw new InvalidOperationException(
            "Encryption:MasterKey is required outside Development. " +
            "Set Encryption:MasterKey (e.g. env Encryption__MasterKey) to a base64-encoded 32-byte key, " +
            "or set Auth:AllowDevDefaults=true to opt into the deprecated dev fallback (will be removed).");
    }
    Console.Error.WriteLine("[CRITICAL] Encryption:MasterKey not configured; using deterministic dev fallback. ALL ENCRYPTED TOKENS ARE TRIVIALLY DECRYPTABLE.");
    encryptionKey = "R2l0SW5zaWdodERldkVuY3J5cHRpb25LZXlGb3JSdW5zISE=";
    usingFallbackEncryptionKey = true;
}

var gitHubApiBaseUrl = builder.Configuration["GitHub:ApiBaseUrl"] ?? "https://api.github.com";
builder.Services.AddGitInsightInfrastructure(connectionString, encryptionKey, gitHubApiBaseUrl);

var app = builder.Build();
if (usingFallbackEncryptionKey)
{
    app.Logger.LogWarning("Encryption:MasterKey is not set. Using deterministic development fallback key. Configure a real key for production.");
}

var autoMigrate = app.Configuration.GetValue("Database:AutoMigrate", true);
if (await IsDatabaseEndpointReachableAsync(connectionString, app.Logger))
{
    using var scope = app.Services.CreateScope();
    var dbContext = scope.ServiceProvider.GetRequiredService<GitInsightDbContext>();
    if (autoMigrate)
    {
        try
        {
            await dbContext.Database.MigrateAsync();
        }
        catch (Exception ex)
        {
            app.Logger.LogError(ex, "Automatic database migration failed. The API cannot safely start until the schema is updated.");
            throw;
        }
    }

    try
    {
        await EnsurePlatformAdminAsync(scope.ServiceProvider, app.Configuration, app.Logger, allowDevDefaults);
    }
    catch (Exception ex)
    {
        app.Logger.LogWarning(ex, "Database bootstrap partially completed because seed admin setup failed.");
    }
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
    app.UseHttpsRedirection();
}
app.UseCors("GitInsightClient");
app.UseMiddleware<GitInsight.Api.Middleware.CorrelationIdMiddleware>();
app.UseRateLimiter();
app.UseAuthentication();
app.UseMiddleware<GitInsight.Api.Middleware.TenantResolverMiddleware>();
app.UseAuthorization();
app.MapControllers();
app.MapHub<NotificationHub>("/hubs/notifications");
app.MapHealthChecks("/health");

app.Run();

static async Task<bool> IsDatabaseEndpointReachableAsync(string connectionString, ILogger logger)
{
    try
    {
        var builder = new NpgsqlConnectionStringBuilder(connectionString);
        var host = (builder.Host ?? "localhost").Split(',')[0];
        var port = builder.Port > 0 ? builder.Port : 5432;

        using var client = new TcpClient();
        using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(2));
        try
        {
            await client.ConnectAsync(host, port, cts.Token);
            return true;
        }
        catch (OperationCanceledException)
        {
            logger.LogWarning("Database endpoint {Host}:{Port} is unreachable at startup. Skipping DB bootstrap.", host, port);
            return false;
        }
    }
    catch (Exception ex)
    {
        logger.LogWarning(ex, "Failed to evaluate database endpoint reachability. Skipping DB bootstrap.");
        return false;
    }
}

static async Task EnsurePlatformAdminAsync(IServiceProvider services, IConfiguration configuration, ILogger logger, bool allowDevDefaults)
{
    var configuredUsername = configuration["Auth:SeedAdmin:Username"];
    var configuredPassword = configuration["Auth:SeedAdmin:Password"];
    var hasConfiguredCreds = !string.IsNullOrWhiteSpace(configuredUsername) && !string.IsNullOrWhiteSpace(configuredPassword);

    if (!hasConfiguredCreds && !allowDevDefaults)
    {
        logger.LogInformation("Auth:SeedAdmin not configured and dev defaults disabled; skipping platform admin seed.");
        return;
    }

    var users = services.GetRequiredService<IUserAccountRepository>();
    var hasher = services.GetRequiredService<IPasswordHasher>();

    var username = configuredUsername ?? "platform-admin";
    var password = configuredPassword ?? "ChangeMe_123!";
    if (!hasConfiguredCreds)
    {
        logger.LogCritical("Seeding platform admin with deterministic dev fallback credentials. CHANGE Auth:SeedAdmin:Username/Password BEFORE PRODUCTION USE.");
    }

    var existing = await users.GetByUsernameAsync(username);
    if (existing is not null)
    {
        return;
    }

    await users.AddAsync(new UserAccount
    {
        Id = Guid.NewGuid(),
        TenantId = Guid.Empty,
        Username = username,
        PasswordHash = hasher.Hash(password),
        Role = UserRole.Admin,
        IsActive = true,
        RequestedAdmin = false,
        IsPlatformAdmin = true,
        CreatedAt = DateTimeOffset.UtcNow
    });

    logger.LogWarning("Seeded platform admin user '{Username}'. Change Auth:SeedAdmin credentials in configuration.", username);
}

public partial class Program;
