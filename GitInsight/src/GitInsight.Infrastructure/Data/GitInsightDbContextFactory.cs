using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace GitInsight.Infrastructure.Data;

public sealed class GitInsightDbContextFactory : IDesignTimeDbContextFactory<GitInsightDbContext>
{
    public GitInsightDbContext CreateDbContext(string[] args)
    {
        var optionsBuilder = new DbContextOptionsBuilder<GitInsightDbContext>();
        var connectionString =
            "Host=localhost;Port=5432;Database=gitinsight;Username=postgres;Password=postgres";

        optionsBuilder.UseNpgsql(connectionString);
        return new GitInsightDbContext(optionsBuilder.Options, new DesignTimeTenantContext());
    }

    private sealed class DesignTimeTenantContext : ITenantContext
    {
        public Guid TenantId => Guid.Empty;
        public string? TenantSlug => null;
        public void SetTenant(Guid tenantId, string? tenantSlug = null)
        {
        }
    }
}
