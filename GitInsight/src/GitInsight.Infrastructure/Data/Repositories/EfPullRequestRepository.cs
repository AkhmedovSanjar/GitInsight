using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfPullRequestRepository(GitInsightDbContext db) : IPullRequestRepository
{
    public Task<PullRequest?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => db.PullRequests
            .Include(x => x.Repository)
            .Include(x => x.CheckRuns)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

    public async Task<IReadOnlyList<PullRequest>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
    {
        if (repositoryIds.Count == 0)
        {
            return [];
        }

        return await db.PullRequests
            .Include(x => x.Repository)
            .Where(x => repositoryIds.Contains(x.RepositoryId))
            .OrderByDescending(x => x.UpdatedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<PullRequest>> ListByRepositoryIdsWithChecksAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
    {
        if (repositoryIds.Count == 0)
        {
            return [];
        }

        return await db.PullRequests
            .Include(x => x.Repository)
            .Include(x => x.CheckRuns)
            .Where(x => repositoryIds.Contains(x.RepositoryId))
            .OrderByDescending(x => x.UpdatedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task UpsertRangeAsync(IEnumerable<PullRequest> pullRequests, CancellationToken cancellationToken = default)
    {
        foreach (var pr in pullRequests)
        {
            var existing = await db.PullRequests
                .FirstOrDefaultAsync(x => x.RepositoryId == pr.RepositoryId && x.GitHubId == pr.GitHubId, cancellationToken);
            if (existing is null)
            {
                db.PullRequests.Add(pr);
            }
            else
            {
                existing.Number = pr.Number;
                existing.Title = pr.Title;
                existing.State = pr.State;
                existing.IsDraft = pr.IsDraft;
                existing.AuthorLogin = pr.AuthorLogin;
                existing.HeadSha = pr.HeadSha;
                existing.HeadRef = pr.HeadRef;
                existing.BaseRef = pr.BaseRef;
                existing.CreatedAt = pr.CreatedAt;
                existing.UpdatedAt = pr.UpdatedAt;
                existing.ClosedAt = pr.ClosedAt;
                existing.MergedAt = pr.MergedAt;
            }
        }

        await db.SaveChangesAsync(cancellationToken);
    }
}
