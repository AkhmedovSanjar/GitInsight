using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfCheckRunRepository(GitInsightDbContext db) : ICheckRunRepository
{
    public async Task<IReadOnlyList<CheckRun>> ListByPullRequestIdsAsync(IReadOnlyCollection<Guid> pullRequestIds, CancellationToken cancellationToken = default)
    {
        if (pullRequestIds.Count == 0)
        {
            return [];
        }

        return await db.CheckRuns
            .Where(x => pullRequestIds.Contains(x.PullRequestId))
            .ToListAsync(cancellationToken);
    }

    public async Task DeleteByPullRequestAndHeadShaAsync(Guid pullRequestId, string headSha, CancellationToken cancellationToken = default)
    {
        await db.CheckRuns
            .Where(x => x.PullRequestId == pullRequestId && x.HeadSha == headSha)
            .ExecuteDeleteAsync(cancellationToken);
    }

    public async Task UpsertRangeAsync(IEnumerable<CheckRun> checkRuns, CancellationToken cancellationToken = default)
    {
        foreach (var run in checkRuns)
        {
            var existing = await db.CheckRuns
                .FirstOrDefaultAsync(x => x.PullRequestId == run.PullRequestId && x.GitHubId == run.GitHubId, cancellationToken);
            if (existing is null)
            {
                db.CheckRuns.Add(run);
            }
            else
            {
                existing.Name = run.Name;
                existing.Status = run.Status;
                existing.Conclusion = run.Conclusion;
                existing.HeadSha = run.HeadSha;
                existing.StartedAt = run.StartedAt;
                existing.CompletedAt = run.CompletedAt;
                existing.DetailsUrl = run.DetailsUrl;
            }
        }

        await db.SaveChangesAsync(cancellationToken);
    }
}
