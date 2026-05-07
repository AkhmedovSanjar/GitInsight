using GitInsight.Domain.Entities;

namespace GitInsight.Domain.Interfaces;

public interface ITeamRepository
{
    Task<Team?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Team>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task<int> GetNextSortOrderAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task AddAsync(Team team, CancellationToken cancellationToken = default);
    Task UpdateAsync(Team team, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);
}
