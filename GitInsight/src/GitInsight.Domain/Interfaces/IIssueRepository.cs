namespace GitInsight.Domain.Interfaces;

public interface IIssueRepository
{
    Task<Issue?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Issue>> ListByRepositoryAsync(Guid repositoryId, int skip, int take, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Issue>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default);
    Task<IReadOnlyDictionary<Guid, int>> CountByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default);
    Task UpsertRangeAsync(IEnumerable<Issue> issues, CancellationToken cancellationToken = default);
}
