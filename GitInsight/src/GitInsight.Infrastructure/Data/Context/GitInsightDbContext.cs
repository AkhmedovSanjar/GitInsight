using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Context;

public sealed class GitInsightDbContext(DbContextOptions<GitInsightDbContext> options, ITenantContext tenantContext) : DbContext(options)
{
    private readonly Guid _tenantId = tenantContext.TenantId;

    public DbSet<Tenant> Tenants => Set<Tenant>();
    public DbSet<GitHubConnection> GitHubConnections => Set<GitHubConnection>();
    public DbSet<Repository> Repositories => Set<Repository>();
    public DbSet<Issue> Issues => Set<Issue>();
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
        modelBuilder.Entity<GitHubConnection>().HasQueryFilter(x => _tenantId == Guid.Empty || x.TenantId == _tenantId);
        modelBuilder.Entity<Repository>().HasQueryFilter(x => _tenantId == Guid.Empty || x.TenantId == _tenantId);
        modelBuilder.Entity<Issue>().HasQueryFilter(x => _tenantId == Guid.Empty || x.TenantId == _tenantId);
        modelBuilder.Entity<Label>().HasQueryFilter(x => _tenantId == Guid.Empty || x.TenantId == _tenantId);
        modelBuilder.Entity<CommitActivity>().HasQueryFilter(x => _tenantId == Guid.Empty || x.TenantId == _tenantId);
        modelBuilder.Entity<Milestone>().HasQueryFilter(x => _tenantId == Guid.Empty || x.TenantId == _tenantId);
        modelBuilder.Entity<GitHubProject>().HasQueryFilter(x => _tenantId == Guid.Empty || x.TenantId == _tenantId);
        modelBuilder.Entity<SubDashboard>().HasQueryFilter(x => _tenantId == Guid.Empty || x.TenantId == _tenantId);
        modelBuilder.Entity<Dashboard>().HasQueryFilter(x => _tenantId == Guid.Empty || x.TenantId == _tenantId);
        modelBuilder.Entity<DashboardFolder>().HasQueryFilter(x => _tenantId == Guid.Empty || x.TenantId == _tenantId);
        modelBuilder.Entity<SyncJob>().HasQueryFilter(x => _tenantId == Guid.Empty || x.TenantId == _tenantId);
        modelBuilder.Entity<AuditLogEntry>().HasQueryFilter(x => _tenantId == Guid.Empty || x.TenantId == _tenantId);
        modelBuilder.Entity<Cycle>().HasQueryFilter(x => _tenantId == Guid.Empty || x.TenantId == _tenantId);
        modelBuilder.Entity<Team>().HasQueryFilter(x => _tenantId == Guid.Empty || x.TenantId == _tenantId);
        modelBuilder.Entity<TeamMembership>().HasQueryFilter(x => _tenantId == Guid.Empty || x.TenantId == _tenantId);
        modelBuilder.Entity<IssueClassificationSettings>().HasQueryFilter(x => _tenantId == Guid.Empty || x.TenantId == _tenantId);
        modelBuilder.Entity<OrganizationScopeSettings>().HasQueryFilter(x => _tenantId == Guid.Empty || x.TenantId == _tenantId);
        modelBuilder.Entity<UserAccount>().HasQueryFilter(x => _tenantId == Guid.Empty || x.TenantId == _tenantId);
    }

    public override async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        foreach (var entry in ChangeTracker.Entries<ITenantScopedEntity>().Where(e => e.State == EntityState.Added))
        {
            if (entry.Entity.TenantId == Guid.Empty && _tenantId != Guid.Empty)
            {
                entry.Entity.TenantId = _tenantId;
            }
        }

        return await base.SaveChangesAsync(cancellationToken);
    }
}
