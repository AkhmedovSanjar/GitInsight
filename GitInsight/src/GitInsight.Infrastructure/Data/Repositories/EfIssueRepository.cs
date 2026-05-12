using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfIssueRepository(GitInsightDbContext db) : IIssueRepository
{
    public Task<Issue?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => db.Issues.Include(x => x.Labels).Include(x => x.Repository).FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

    public async Task<IReadOnlyList<Issue>> ListByRepositoryAsync(Guid repositoryId, int skip, int take, CancellationToken cancellationToken = default)
        => await db.Issues
            .Include(x => x.Labels)
            .Include(x => x.Milestone)
            .Include(x => x.Repository)
            .Where(x => x.RepositoryId == repositoryId)
            .OrderByDescending(x => x.UpdatedAt)
            .Skip(skip)
            .Take(take)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<Issue>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
    {
        if (repositoryIds.Count == 0)
        {
            return [];
        }

        return await db.Issues
            .Include(x => x.Labels)
            .Include(x => x.Repository)
            .Where(x => repositoryIds.Contains(x.RepositoryId))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyDictionary<Guid, int>> CountByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
    {
        if (repositoryIds.Count == 0)
        {
            return new Dictionary<Guid, int>();
        }

        var counts = await db.Issues
            .Where(x => repositoryIds.Contains(x.RepositoryId))
            .GroupBy(x => x.RepositoryId)
            .Select(x => new { x.Key, Count = x.Count() })
            .ToListAsync(cancellationToken);

        return counts.ToDictionary(x => x.Key, x => x.Count);
    }

    public async Task UpsertRangeAsync(IEnumerable<Issue> issues, CancellationToken cancellationToken = default)
    {
        foreach (var issue in issues)
        {
            var existing = await db.Issues
                .Include(x => x.Labels)
                .FirstOrDefaultAsync(x => x.RepositoryId == issue.RepositoryId && x.GitHubId == issue.GitHubId, cancellationToken);
            if (existing is null)
            {
                db.Issues.Add(issue);
            }
            else
            {
                existing.Title = issue.Title;
                existing.Body = issue.Body;
                existing.GitHubIssueType = issue.GitHubIssueType;
                existing.State = issue.State;
                existing.IsPullRequest = issue.IsPullRequest;
                existing.AuthorLogin = issue.AuthorLogin;
                existing.AssigneeLogins = issue.AssigneeLogins;
                existing.CreatedAt = issue.CreatedAt;
                existing.UpdatedAt = issue.UpdatedAt;
                existing.ClosedAt = issue.ClosedAt;
                existing.MilestoneId = issue.MilestoneId;
                existing.Labels.Clear();
                foreach (var label in issue.Labels)
                {
                    existing.Labels.Add(label);
                }
            }
        }

        await db.SaveChangesAsync(cancellationToken);
    }
}
