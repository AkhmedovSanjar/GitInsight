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

namespace GitInsight.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddGitInsightInfrastructure(this IServiceCollection services, string connectionString, string encryptionKey, string gitHubApiBaseUrl)
    {
        services.AddScoped<ITenantContext, TenantContext>();
        services.AddDbContext<GitInsightDbContext>(options => options.UseNpgsql(connectionString));
        services.AddMemoryCache();

        services.AddScoped<ITenantRepository, EfTenantRepository>();
        services.AddScoped<IGitHubConnectionRepository, EfGitHubConnectionRepository>();
        services.AddScoped<IRepositoryRepository, EfRepositoryRepository>();
        services.AddScoped<IIssueRepository, EfIssueRepository>();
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
        });

        services.AddHttpClient<GitHubGraphQLClient>(client =>
        {
            client.BaseAddress = new Uri("https://api.github.com/graphql");
            client.Timeout = TimeSpan.FromSeconds(30);
            client.DefaultRequestHeaders.UserAgent.ParseAdd("GitInsight/1.0");
        });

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

        return services;
    }
}
