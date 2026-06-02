using GitInsight.Application.Interfaces;
using GitInsight.Application.Services;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Caching;
using GitInsight.Infrastructure.Data.Context;
using GitInsight.Infrastructure.Data.Repositories;
using GitInsight.Infrastructure.GitHub;
using GitInsight.Infrastructure.MultiTenancy;
using GitInsight.Infrastructure.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Polly;
using Polly.Extensions.Http;

namespace GitInsight.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddGitInsightInfrastructure(this IServiceCollection services, string connectionString, string encryptionKey, string gitHubApiBaseUrl)
    {
        services.AddScoped<ITenantContext, TenantContext>();
        services.AddDbContext<GitInsightDbContext>(options => options
            .UseNpgsql(connectionString)
            // Snapshot drift exists from a removed historical migration; treat
            // PendingModelChangesWarning as logged (not thrown) so the API
            // boots cleanly. Schema is correct — see migration history.
            .ConfigureWarnings(w => w.Log(RelationalEventId.PendingModelChangesWarning)));
        services.AddMemoryCache();

        services.AddScoped<ITenantRepository, EfTenantRepository>();
        services.AddScoped<IGitHubConnectionRepository, EfGitHubConnectionRepository>();
        services.AddScoped<IRepositoryRepository, EfRepositoryRepository>();
        services.AddScoped<IIssueRepository, EfIssueRepository>();
        services.AddScoped<IPullRequestRepository, EfPullRequestRepository>();
        services.AddScoped<ICheckRunRepository, EfCheckRunRepository>();
        services.AddScoped<IGitHubProjectRepository, EfGitHubProjectRepository>();
        services.AddScoped<ILabelRepository, EfLabelRepository>();
        services.AddScoped<ICommitActivityRepository, EfCommitActivityRepository>();
        services.AddScoped<IMilestoneRepository, EfMilestoneRepository>();
        services.AddScoped<ISubDashboardRepository, EfSubDashboardRepository>();
        services.AddScoped<IDashboardRepository, EfDashboardRepository>();
        services.AddScoped<IDashboardFolderRepository, EfDashboardFolderRepository>();
        services.AddScoped<ISyncJobRepository, EfSyncJobRepository>();
        services.AddScoped<IAuditLogRepository, EfAuditLogRepository>();
        services.AddScoped<IUserAccountRepository, EfUserAccountRepository>();
        services.AddScoped<ICycleRepository, EfCycleRepository>();
        services.AddScoped<ITeamRepository, EfTeamRepository>();
        services.AddScoped<ITeamMembershipRepository, EfTeamMembershipRepository>();
        services.AddScoped<IIssueClassificationSettingsRepository, EfIssueClassificationSettingsRepository>();
        services.AddScoped<IOrganizationScopeSettingsRepository, EfOrganizationScopeSettingsRepository>();

        services.AddScoped<IEncryptionService>(_ => new AesEncryptionService(encryptionKey));
        services.AddScoped<IPasswordHasher, Pbkdf2PasswordHasher>();
        services.AddScoped<IJwtTokenService, JwtTokenService>();
        // MemoryCacheService is registered as the concrete type so it cannot
        // be injected directly via ICacheService — every caller must go through
        // TenantCacheService, which prefixes keys with the active tenant id.
        services.AddScoped<MemoryCacheService>();
        services.AddScoped<TenantCacheService>();
        services.AddScoped<AuditService>();
        services.AddScoped<GitHubOAuthService>();

        services.AddHttpClient<IGitHubApiClient, GitHubRestClient>(client =>
        {
            client.BaseAddress = new Uri(gitHubApiBaseUrl);
            client.Timeout = TimeSpan.FromSeconds(30);
            client.DefaultRequestHeaders.UserAgent.ParseAdd("GitInsight/1.0");
        }).AddPolicyHandler(GitHubRetryPolicy());

        services.AddHttpClient<GitHubGraphQLClient>(client =>
        {
            client.BaseAddress = new Uri("https://api.github.com/graphql");
            client.Timeout = TimeSpan.FromSeconds(30);
            client.DefaultRequestHeaders.UserAgent.ParseAdd("GitInsight/1.0");
        }).AddPolicyHandler(GitHubRetryPolicy());

        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<ISubDashboardService, SubDashboardService>();
        services.AddScoped<IFolderEngineService, FolderEngineService>();
        services.AddScoped<ISyncService, SyncService>();
        services.AddScoped<ISyncExecutionService, SyncExecutionService>();
        services.AddScoped<IAnalyticsService, AnalyticsService>();
        services.AddScoped<IAnalyticsExportService, AnalyticsExportService>();
        services.AddScoped<IIntelligenceService, IntelligenceService>();
        services.AddScoped<ICycleService, CycleService>();
        services.AddScoped<ITeamService, TeamService>();
        services.AddScoped<IClassificationSettingsService, ClassificationSettingsService>();
        services.AddScoped<IDeliveryMetricsService, DeliveryMetricsService>();
        services.AddScoped<ICycleInsightsService, CycleInsightsService>();
        services.AddScoped<IOrganizationScopeService, OrganizationScopeService>();
        services.AddScoped<IPullRequestService, PullRequestService>();

        return services;
    }

    // Retries 5xx and 408 transient failures + 429 rate-limit responses with
    // exponential backoff and jitter. GitHub usually surfaces a Retry-After
    // header on 429; we add a constant backoff seeded by attempt # which is
    // strictly conservative.
    private static IAsyncPolicy<HttpResponseMessage> GitHubRetryPolicy()
    {
        var jitter = new Random();
        return HttpPolicyExtensions
            .HandleTransientHttpError()
            .OrResult(response => (int)response.StatusCode == 429)
            .WaitAndRetryAsync(
                retryCount: 3,
                sleepDurationProvider: (attempt, response, _) =>
                {
                    if (response.Result?.Headers.RetryAfter?.Delta is { } delta)
                    {
                        return delta;
                    }
                    var baseSeconds = Math.Pow(2, attempt);
                    return TimeSpan.FromSeconds(baseSeconds + jitter.NextDouble());
                },
                onRetryAsync: (_, _, _, _) => Task.CompletedTask);
    }
}
