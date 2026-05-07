using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfDashboardRepository(GitInsightDbContext db) : IDashboardRepository
{
    public async Task<Dashboard?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => await db.Dashboards.Include(x => x.Folders).FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

    public async Task<IReadOnlyList<Dashboard>> ListByTenantAsync(Guid tenantId, Guid? subDashboardId = null, CancellationToken cancellationToken = default)
    {
        db.AssertTenantMatches(tenantId);
        return await db.Dashboards
            .Where(x => x.TenantId == tenantId && (!subDashboardId.HasValue || x.SubDashboardId == subDashboardId.Value))
            .OrderByDescending(x => x.UpdatedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task AddAsync(Dashboard dashboard, CancellationToken cancellationToken = default)
    {
        db.Dashboards.Add(dashboard);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateAsync(Dashboard dashboard, CancellationToken cancellationToken = default)
    {
        db.Dashboards.Update(dashboard);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(Guid dashboardId, CancellationToken cancellationToken = default)
    {
        var dashboard = await db.Dashboards.FirstOrDefaultAsync(x => x.Id == dashboardId, cancellationToken);
        if (dashboard is null)
        {
            return;
        }

        db.Dashboards.Remove(dashboard);
        await db.SaveChangesAsync(cancellationToken);
    }
}
