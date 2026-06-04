using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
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

    public async Task<IReadOnlyList<FlakyCheckAggregate>> ListFlakyChecksByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, int minFailingPrs, CancellationToken cancellationToken = default)
    {
        if (repositoryIds.Count == 0 || minFailingPrs <= 0)
        {
            return [];
        }

        // Pull just the failing rows we need (the (PullRequestId, Conclusion) index makes this cheap),
        // join to PullRequest for repo/PR metadata, then aggregate in memory. Doing the grouping in
        // EF/SQL is awkward because we also need the per-PR breakdown — two round trips wouldn't help.
        var failingRows = await db.CheckRuns
            .Join(db.PullRequests,
                c => c.PullRequestId,
                pr => pr.Id,
                (c, pr) => new { Check = c, Pr = pr })
            .Where(x => x.Check.Conclusion == CheckConclusion.Failure && repositoryIds.Contains(x.Pr.RepositoryId))
            .Select(x => new
            {
                x.Pr.RepositoryId,
                CheckName = x.Check.Name,
                x.Pr.Id,
                PrNumber = x.Pr.Number,
                PrTitle = x.Pr.Title,
                CompletedAt = x.Check.CompletedAt
            })
            .ToListAsync(cancellationToken);

        return failingRows
            .GroupBy(x => new { x.RepositoryId, x.CheckName })
            .Select(g =>
            {
                var perPr = g
                    .GroupBy(x => new { x.Id, x.PrNumber, x.PrTitle })
                    .Select(pg => new FlakyCheckPrOccurrence(
                        pg.Key.Id,
                        pg.Key.PrNumber,
                        pg.Key.PrTitle,
                        pg.Count(),
                        pg.Max(x => x.CompletedAt) ?? DateTimeOffset.MinValue))
                    .OrderByDescending(x => x.LastFailureAt)
                    .ToList();

                return new FlakyCheckAggregate(
                    g.Key.RepositoryId,
                    g.Key.CheckName,
                    perPr.Count,
                    g.Count(),
                    perPr);
            })
            .Where(x => x.FailingPrCount >= minFailingPrs)
            .OrderByDescending(x => x.FailingPrCount)
            .ThenByDescending(x => x.TotalFailureCount)
            .ToList();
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
