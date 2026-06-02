using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfMilestoneRepository(GitInsightDbContext db) : IMilestoneRepository
{
    public async Task UpsertAsync(Milestone milestone, CancellationToken cancellationToken = default)
    {
        var existing = await db.Milestones.FirstOrDefaultAsync(
            x => x.RepositoryId == milestone.RepositoryId && x.GitHubId == milestone.GitHubId,
            cancellationToken);

        if (existing is null)
        {
            db.Milestones.Add(milestone);
        }
        else
        {
            existing.Title = milestone.Title;
            existing.State = milestone.State;
            existing.DueOn = milestone.DueOn;
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task UpsertRangeAsync(IEnumerable<Milestone> milestones, CancellationToken cancellationToken = default)
    {
        var incoming = milestones.ToList();
        if (incoming.Count == 0)
        {
            return;
        }

        // Batch-load existing rows for the affected (RepositoryId, GitHubId) pairs in one query
        // to avoid the N+1 pattern that bites EfIssueRepository and EfCommitActivityRepository.
        var repoIds = incoming.Select(m => m.RepositoryId).Distinct().ToList();
        var ghIds = incoming.Select(m => m.GitHubId).Distinct().ToList();
        var existingList = await db.Milestones
            .Where(m => repoIds.Contains(m.RepositoryId) && ghIds.Contains(m.GitHubId))
            .ToListAsync(cancellationToken);
        var existingByKey = existingList.ToDictionary(m => (m.RepositoryId, m.GitHubId));

        foreach (var milestone in incoming)
        {
            if (existingByKey.TryGetValue((milestone.RepositoryId, milestone.GitHubId), out var existing))
            {
                existing.Title = milestone.Title;
                existing.State = milestone.State;
                existing.DueOn = milestone.DueOn;
            }
            else
            {
                db.Milestones.Add(milestone);
            }
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteByGitHubIdAsync(Guid repositoryId, long gitHubId, CancellationToken cancellationToken = default)
    {
        var existing = await db.Milestones.FirstOrDefaultAsync(x => x.RepositoryId == repositoryId && x.GitHubId == gitHubId, cancellationToken);
        if (existing is null)
        {
            return;
        }

        db.Milestones.Remove(existing);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Milestone>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
    {
        if (repositoryIds.Count == 0)
        {
            return [];
        }

        return await db.Milestones
            .Where(x => repositoryIds.Contains(x.RepositoryId))
            .ToListAsync(cancellationToken);
    }
}
