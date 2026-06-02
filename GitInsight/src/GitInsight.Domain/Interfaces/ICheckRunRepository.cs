using GitInsight.Domain.Entities;

namespace GitInsight.Domain.Interfaces;

public interface ICheckRunRepository
{
    Task<IReadOnlyList<CheckRun>> ListByPullRequestIdsAsync(IReadOnlyCollection<Guid> pullRequestIds, CancellationToken cancellationToken = default);
    // Scoped to (PullRequestId, HeadSha) so a force-push that changes HeadSha keeps the prior
    // history intact, while a re-run on the same SHA wipes the stale rows before fresh upsert.
    Task DeleteByPullRequestAndHeadShaAsync(Guid pullRequestId, string headSha, CancellationToken cancellationToken = default);
    Task UpsertRangeAsync(IEnumerable<CheckRun> checkRuns, CancellationToken cancellationToken = default);
}
