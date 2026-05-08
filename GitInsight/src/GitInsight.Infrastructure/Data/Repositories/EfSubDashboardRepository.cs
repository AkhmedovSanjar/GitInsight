using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfSubDashboardRepository(GitInsightDbContext db) : ISubDashboardRepository
{
    public Task<SubDashboard?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => db.SubDashboards.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

    public Task<SubDashboard?> GetSystemDefaultAsync(Guid tenantId, CancellationToken cancellationToken = default)
        => db.SubDashboards.FirstOrDefaultAsync(x => x.TenantId == tenantId && x.IsSystemDefault, cancellationToken);

    public async Task<IReadOnlyList<SubDashboard>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        db.AssertTenantMatches(tenantId);
        return await db.SubDashboards
            .Where(x => x.TenantId == tenantId)
            .OrderBy(x => x.SortOrder)
            .ThenBy(x => x.CreatedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<int> GetNextSortOrderAsync(Guid tenantId, CancellationToken cancellationToken = default)
        => (await db.SubDashboards
            .Where(x => x.TenantId == tenantId)
            .Select(x => (int?)x.SortOrder)
            .MaxAsync(cancellationToken) ?? 0) + 1;

    public async Task AddAsync(SubDashboard subDashboard, CancellationToken cancellationToken = default)
    {
        db.SubDashboards.Add(subDashboard);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateAsync(SubDashboard subDashboard, CancellationToken cancellationToken = default)
    {
        db.SubDashboards.Update(subDashboard);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(Guid subDashboardId, CancellationToken cancellationToken = default)
    {
        var item = await db.SubDashboards.FirstOrDefaultAsync(x => x.Id == subDashboardId, cancellationToken);
        if (item is null)
        {
            return;
        }

        db.SubDashboards.Remove(item);
        await db.SaveChangesAsync(cancellationToken);
    }
}
