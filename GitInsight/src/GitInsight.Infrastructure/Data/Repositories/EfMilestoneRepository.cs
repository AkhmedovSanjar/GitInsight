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
