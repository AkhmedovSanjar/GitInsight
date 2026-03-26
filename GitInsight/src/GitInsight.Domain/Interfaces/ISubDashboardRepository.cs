namespace GitInsight.Domain.Interfaces;

public interface ISubDashboardRepository
{
    Task<SubDashboard?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<SubDashboard?> GetSystemDefaultAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<SubDashboard>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task<int> GetNextSortOrderAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task AddAsync(SubDashboard subDashboard, CancellationToken cancellationToken = default);
    Task UpdateAsync(SubDashboard subDashboard, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid subDashboardId, CancellationToken cancellationToken = default);
}
