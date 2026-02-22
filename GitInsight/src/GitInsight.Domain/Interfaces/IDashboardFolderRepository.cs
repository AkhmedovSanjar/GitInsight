namespace GitInsight.Domain.Interfaces;

public interface IDashboardFolderRepository
{
    Task<DashboardFolder?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<DashboardFolder>> ListByDashboardAsync(Guid dashboardId, CancellationToken cancellationToken = default);
    Task AddAsync(DashboardFolder folder, CancellationToken cancellationToken = default);
    Task UpdateAsync(DashboardFolder folder, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid folderId, CancellationToken cancellationToken = default);
}
