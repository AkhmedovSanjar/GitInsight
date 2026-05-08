using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfTeamRepository(GitInsightDbContext db) : ITeamRepository
{
    public Task<Team?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => db.Teams.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

    public async Task<IReadOnlyList<Team>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        db.AssertTenantMatches(tenantId);
        return await db.Teams
            .Where(x => x.TenantId == tenantId)
            .OrderBy(x => x.SortOrder)
            .ThenBy(x => x.CreatedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<int> GetNextSortOrderAsync(Guid tenantId, CancellationToken cancellationToken = default)
        => (await db.Teams
            .Where(x => x.TenantId == tenantId)
            .Select(x => (int?)x.SortOrder)
            .MaxAsync(cancellationToken) ?? 0) + 1;

    public async Task AddAsync(Team team, CancellationToken cancellationToken = default)
    {
        db.Teams.Add(team);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateAsync(Team team, CancellationToken cancellationToken = default)
    {
        db.Teams.Update(team);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var item = await db.Teams.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (item is null)
        {
            return;
        }

        db.Teams.Remove(item);
        await db.SaveChangesAsync(cancellationToken);
    }
}
