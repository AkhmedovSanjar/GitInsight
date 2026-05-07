using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfCycleRepository(GitInsightDbContext db) : ICycleRepository
{
    public Task<Cycle?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => db.Cycles.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

    public async Task<IReadOnlyList<Cycle>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        db.AssertTenantMatches(tenantId);
        return await db.Cycles
            .Where(x => x.TenantId == tenantId)
            .OrderByDescending(x => x.FeatureStartUtc)
            .ToListAsync(cancellationToken);
    }

    public Task<Cycle?> GetCurrentAsync(Guid tenantId, DateTime asOfUtc, CancellationToken cancellationToken = default)
    {
        var asOf = DateTime.SpecifyKind(asOfUtc, DateTimeKind.Unspecified);
        return db.Cycles
            .Where(x => x.TenantId == tenantId
                && x.FeatureStartUtc <= asOf
                && asOf <= x.CooldownEndUtc)
            .OrderByDescending(x => x.FeatureStartUtc)
            .FirstOrDefaultAsync(cancellationToken);
    }

    public Task<Cycle?> GetEnclosingAsync(Guid tenantId, DateTime asOfUtc, CancellationToken cancellationToken = default)
    {
        var asOf = DateTime.SpecifyKind(asOfUtc, DateTimeKind.Unspecified);
        return db.Cycles
            .Where(x => x.TenantId == tenantId
                && x.FeatureStartUtc <= asOf
                && asOf <= x.CooldownEndUtc)
            .OrderByDescending(x => x.FeatureStartUtc)
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task AddAsync(Cycle cycle, CancellationToken cancellationToken = default)
    {
        db.Cycles.Add(cycle);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateAsync(Cycle cycle, CancellationToken cancellationToken = default)
    {
        db.Cycles.Update(cycle);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var item = await db.Cycles.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (item is null)
        {
            return;
        }

        db.Cycles.Remove(item);
        await db.SaveChangesAsync(cancellationToken);
    }
}
