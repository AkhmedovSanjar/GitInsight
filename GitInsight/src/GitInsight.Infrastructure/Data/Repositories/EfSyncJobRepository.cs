using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfSyncJobRepository(GitInsightDbContext db) : ISyncJobRepository
{
    public Task<SyncJob?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => db.SyncJobs.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

    public async Task<IReadOnlyList<SyncJob>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        db.AssertTenantMatches(tenantId);
        return await db.SyncJobs.Where(x => x.TenantId == tenantId).OrderByDescending(x => x.StartedAt).ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<SyncJob>> ListByStatusAsync(Guid tenantId, SyncStatus status, CancellationToken cancellationToken = default)
        => await db.SyncJobs.Where(x => x.TenantId == tenantId && x.Status == status).ToListAsync(cancellationToken);

    public async Task AddAsync(SyncJob job, CancellationToken cancellationToken = default)
    {
        db.SyncJobs.Add(job);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateAsync(SyncJob job, CancellationToken cancellationToken = default)
    {
        db.SyncJobs.Update(job);
        await db.SaveChangesAsync(cancellationToken);
    }
}
