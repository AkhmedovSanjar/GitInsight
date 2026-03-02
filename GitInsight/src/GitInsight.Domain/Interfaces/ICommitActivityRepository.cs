namespace GitInsight.Domain.Interfaces;

public interface ICommitActivityRepository
{
    Task<IReadOnlyList<CommitActivity>> ListByRepositoryAsync(Guid repositoryId, DateTime from, DateTime to, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<CommitActivity>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, DateTime from, DateTime to, CancellationToken cancellationToken = default);
    Task UpsertRangeAsync(IEnumerable<CommitActivity> commits, CancellationToken cancellationToken = default);
}
