using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfCommitActivityRepository(GitInsightDbContext db) : ICommitActivityRepository
{
    public async Task<IReadOnlyList<CommitActivity>> ListByRepositoryAsync(Guid repositoryId, DateTime from, DateTime to, CancellationToken cancellationToken = default)
    {
        var fromUtc = EnsureUtc(from);
        var toUtc = EnsureUtc(to);

        return await db.CommitActivities
            .Where(x => x.RepositoryId == repositoryId)
            .Where(x => x.CommittedAt.UtcDateTime >= fromUtc && x.CommittedAt.UtcDateTime <= toUtc)
            .OrderBy(x => x.CommittedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<CommitActivity>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, DateTime from, DateTime to, CancellationToken cancellationToken = default)
    {
        if (repositoryIds.Count == 0)
        {
            return [];
        }

        var fromUtc = EnsureUtc(from);
        var toUtc = EnsureUtc(to);

        return await db.CommitActivities
            .Where(x => repositoryIds.Contains(x.RepositoryId))
            .Where(x => x.CommittedAt.UtcDateTime >= fromUtc && x.CommittedAt.UtcDateTime <= toUtc)
            .OrderBy(x => x.CommittedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task UpsertRangeAsync(IEnumerable<CommitActivity> commits, CancellationToken cancellationToken = default)
    {
        foreach (var commit in commits)
        {
            var existing = await db.CommitActivities.FirstOrDefaultAsync(
                x => x.RepositoryId == commit.RepositoryId && x.Sha == commit.Sha,
                cancellationToken);

            if (existing is null)
            {
                db.CommitActivities.Add(commit);
            }
            else
            {
                existing.AuthorLogin = commit.AuthorLogin;
                existing.CommittedAt = commit.CommittedAt;
                existing.Additions = commit.Additions;
                existing.Deletions = commit.Deletions;
            }
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private static DateTime EnsureUtc(DateTime value)
        => value.Kind switch
        {
            DateTimeKind.Utc => value,
            DateTimeKind.Local => value.ToUniversalTime(),
            _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
        };
}
