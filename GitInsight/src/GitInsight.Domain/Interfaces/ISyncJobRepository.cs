using GitInsight.Domain.Enums;

namespace GitInsight.Domain.Interfaces;

public interface ISyncJobRepository
{
    Task<SyncJob?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<SyncJob>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<SyncJob>> ListByStatusAsync(Guid tenantId, SyncStatus status, CancellationToken cancellationToken = default);
    Task AddAsync(SyncJob job, CancellationToken cancellationToken = default);
    Task UpdateAsync(SyncJob job, CancellationToken cancellationToken = default);
}
