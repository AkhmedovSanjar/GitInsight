using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Context;

public sealed class GitInsightDbContext(DbContextOptions<GitInsightDbContext> options, ITenantContext tenantContext) : DbContext(options)
{
    private readonly ITenantContext _tenantContext = tenantContext;

    // Read the tenant lazily on every query / save. The DbContext is resolved from the DI
    // scope BEFORE callers like SyncBackgroundService and webhook processors set the
    // tenant on ITenantContext — capturing the value at construction would freeze it at
    // Guid.Empty and silently bypass tenant scoping. EF Core re-evaluates the property
    // per query, so query filters parameterize the current value.
    public Guid CurrentTenantId => _tenantContext.TenantId;

    public void AssertTenantMatches(Guid requestedTenantId)
    {
        var currentTenantId = _tenantContext.TenantId;
        if (currentTenantId != Guid.Empty && requestedTenantId != currentTenantId)
        {
            throw new UnauthorizedAccessException(
                $"Tenant mismatch: caller asked for tenant {requestedTenantId} but is authenticated as {currentTenantId}.");
        }
    }

    public DbSet<Tenant> Tenants => Set<Tenant>();
    public DbSet<GitHubConnection> GitHubConnections => Set<GitHubConnection>();
    public DbSet<Repository> Repositories => Set<Repository>();
    public DbSet<Issue> Issues => Set<Issue>();
    public DbSet<PullRequest> PullRequests => Set<PullRequest>();
    public DbSet<CheckRun> CheckRuns => Set<CheckRun>();
    public DbSet<Label> Labels => Set<Label>();
    public DbSet<CommitActivity> CommitActivities => Set<CommitActivity>();
    public DbSet<Milestone> Milestones => Set<Milestone>();
    public DbSet<GitHubProject> GitHubProjects => Set<GitHubProject>();
    public DbSet<SubDashboard> SubDashboards => Set<SubDashboard>();
    public DbSet<Dashboard> Dashboards => Set<Dashboard>();
    public DbSet<DashboardFolder> DashboardFolders => Set<DashboardFolder>();
    public DbSet<SyncJob> SyncJobs => Set<SyncJob>();
    public DbSet<AuditLogEntry> AuditLogs => Set<AuditLogEntry>();
    public DbSet<UserAccount> UserAccounts => Set<UserAccount>();
    public DbSet<Cycle> Cycles => Set<Cycle>();
    public DbSet<Team> Teams => Set<Team>();
    public DbSet<TeamMembership> TeamMemberships => Set<TeamMembership>();
    public DbSet<IssueClassificationSettings> IssueClassificationSettings => Set<IssueClassificationSettings>();
    public DbSet<OrganizationScopeSettings> OrganizationScopeSettings => Set<OrganizationScopeSettings>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(GitInsightDbContext).Assembly);

        // Tenant deliberately has no query filter — platform admins (TenantId=Empty)
        // need to enumerate tenants. Repositories that access Tenants must guard on
        // platform-admin role themselves.
        modelBuilder.Entity<GitHubConnection>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<Repository>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<Issue>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<PullRequest>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<CheckRun>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<Label>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<CommitActivity>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<Milestone>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<GitHubProject>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<SubDashboard>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<Dashboard>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<DashboardFolder>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<SyncJob>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<AuditLogEntry>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<Cycle>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<Team>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<TeamMembership>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<IssueClassificationSettings>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<OrganizationScopeSettings>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
        modelBuilder.Entity<UserAccount>().HasQueryFilter(x => CurrentTenantId == Guid.Empty || x.TenantId == CurrentTenantId);
    }

    public override async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var currentTenantId = _tenantContext.TenantId;
        foreach (var entry in ChangeTracker.Entries<ITenantScopedEntity>().Where(e => e.State == EntityState.Added))
        {
            if (entry.Entity.TenantId == Guid.Empty && currentTenantId != Guid.Empty)
            {
                entry.Entity.TenantId = currentTenantId;
            }
        }

        return await base.SaveChangesAsync(cancellationToken);
    }
}
