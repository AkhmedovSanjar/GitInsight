using GitInsight.Domain.Entities;

namespace GitInsight.Domain.Interfaces;

public interface ICheckRunRepository
{
    Task<IReadOnlyList<CheckRun>> ListByPullRequestIdsAsync(IReadOnlyCollection<Guid> pullRequestIds, CancellationToken cancellationToken = default);
    // Scoped to (PullRequestId, HeadSha) so a force-push that changes HeadSha keeps the prior
    // history intact, while a re-run on the same SHA wipes the stale rows before fresh upsert.
    Task DeleteByPullRequestAndHeadShaAsync(Guid pullRequestId, string headSha, CancellationToken cancellationToken = default);
    Task UpsertRangeAsync(IEnumerable<CheckRun> checkRuns, CancellationToken cancellationToken = default);

    /// <summary>
    /// Aggregates failing check-runs into "flaky check" rows: one entry per
    /// (repository, check name) whose count of distinct failing PRs is at least
    /// <paramref name="minFailingPrs"/>. The threshold counts distinct PRs, not raw
    /// failures — a check that fails 10 times on a single PR is still only one PR.
    /// </summary>
    Task<IReadOnlyList<FlakyCheckAggregate>> ListFlakyChecksByRepositoryIdsAsync(
        IReadOnlyCollection<Guid> repositoryIds, int minFailingPrs, CancellationToken cancellationToken = default);
}

public sealed record FlakyCheckAggregate(
    Guid RepositoryId,
    string CheckName,
    int FailingPrCount,
    int TotalFailureCount,
    IReadOnlyList<FlakyCheckPrOccurrence> Prs);

public sealed record FlakyCheckPrOccurrence(
    Guid PullRequestId,
    int PullRequestNumber,
    string PullRequestTitle,
    int FailureCount,
    DateTimeOffset LastFailureAt);
