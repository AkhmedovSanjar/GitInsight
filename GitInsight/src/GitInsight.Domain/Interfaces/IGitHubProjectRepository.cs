namespace GitInsight.Domain.Interfaces;

public interface IGitHubProjectRepository
{
    Task<IReadOnlyList<GitHubProject>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<GitHubProject>> ListByIdsAsync(Guid tenantId, IReadOnlyCollection<Guid> projectIds, CancellationToken cancellationToken = default);
    Task<IReadOnlyDictionary<Guid, int>> CountByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default);
    Task UpsertRangeAsync(IEnumerable<GitHubProject> projects, CancellationToken cancellationToken = default);
}
