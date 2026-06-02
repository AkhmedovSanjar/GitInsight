using GitInsight.Domain.Entities;

namespace GitInsight.Domain.Interfaces;

public interface IPullRequestRepository
{
    Task<PullRequest?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<PullRequest>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<PullRequest>> ListByRepositoryIdsWithChecksAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default);
    Task UpsertRangeAsync(IEnumerable<PullRequest> pullRequests, CancellationToken cancellationToken = default);
}
