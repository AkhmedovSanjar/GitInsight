using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfIssueRepository(GitInsightDbContext db) : IIssueRepository
{
    public Task<Issue?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => db.Issues.Include(x => x.Labels).FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

    public async Task<IReadOnlyList<Issue>> ListByRepositoryAsync(Guid repositoryId, int skip, int take, CancellationToken cancellationToken = default)
        => await db.Issues
            .Include(x => x.Labels)
            .Include(x => x.Milestone)
            .Where(x => x.RepositoryId == repositoryId)
            .OrderByDescending(x => x.UpdatedAt)
            .Skip(skip)
            .Take(take)
            .ToListAsync(cancellationToken);

    public async Task UpsertRangeAsync(IEnumerable<Issue> issues, CancellationToken cancellationToken = default)
    {
        foreach (var issue in issues)
        {
            var existing = await db.Issues.FirstOrDefaultAsync(x => x.RepositoryId == issue.RepositoryId && x.GitHubId == issue.GitHubId, cancellationToken);
            if (existing is null)
            {
                db.Issues.Add(issue);
            }
            else
            {
                existing.Title = issue.Title;
                existing.Body = issue.Body;
                existing.State = issue.State;
                existing.AssigneeLogins = issue.AssigneeLogins;
                existing.UpdatedAt = issue.UpdatedAt;
                existing.ClosedAt = issue.ClosedAt;
            }
        }

        await db.SaveChangesAsync(cancellationToken);
    }
}
