using GitInsight.Domain.Entities;

namespace GitInsight.Domain.Interfaces;

public interface ICycleRepository
{
    Task<Cycle?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Cycle>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task<Cycle?> GetCurrentAsync(Guid tenantId, DateTime asOfUtc, CancellationToken cancellationToken = default);
    Task<Cycle?> GetEnclosingAsync(Guid tenantId, DateTime asOfUtc, CancellationToken cancellationToken = default);
    Task AddAsync(Cycle cycle, CancellationToken cancellationToken = default);
    Task UpdateAsync(Cycle cycle, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);
}
