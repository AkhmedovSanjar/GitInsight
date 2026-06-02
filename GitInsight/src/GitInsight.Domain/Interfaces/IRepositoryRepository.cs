namespace GitInsight.Domain.Interfaces;

public interface IRepositoryRepository
{
    Task<Repository?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Repository>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task UpsertRangeAsync(IEnumerable<Repository> repositories, CancellationToken cancellationToken = default);
    Task UpdateLastSyncAtAsync(Guid repositoryId, DateTimeOffset lastSyncAt, CancellationToken cancellationToken = default);
}
