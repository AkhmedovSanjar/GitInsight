using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfGitHubProjectRepository(GitInsightDbContext db) : IGitHubProjectRepository
{
    public async Task<IReadOnlyList<GitHubProject>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        db.AssertTenantMatches(tenantId);
        return await db.GitHubProjects
            .Where(x => x.TenantId == tenantId)
            .OrderBy(x => x.Title)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<GitHubProject>> ListByIdsAsync(Guid tenantId, IReadOnlyCollection<Guid> projectIds, CancellationToken cancellationToken = default)
    {
        if (projectIds.Count == 0)
        {
            return [];
        }

        return await db.GitHubProjects
            .Where(x => x.TenantId == tenantId && projectIds.Contains(x.Id))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyDictionary<Guid, int>> CountByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
    {
        if (repositoryIds.Count == 0)
        {
            return new Dictionary<Guid, int>();
        }

        var rows = await db.GitHubProjects
            .Where(x => x.RepositoryId.HasValue && repositoryIds.Contains(x.RepositoryId.Value))
            .GroupBy(x => x.RepositoryId!.Value)
            .Select(x => new { x.Key, Count = x.Count() })
            .ToListAsync(cancellationToken);

        return rows.ToDictionary(x => x.Key, x => x.Count);
    }

    public async Task UpsertRangeAsync(IEnumerable<GitHubProject> projects, CancellationToken cancellationToken = default)
    {
        foreach (var project in projects)
        {
            var existing = await db.GitHubProjects.FirstOrDefaultAsync(
                x => x.TenantId == project.TenantId && x.GitHubNodeId == project.GitHubNodeId,
                cancellationToken);

            if (existing is null)
            {
                db.GitHubProjects.Add(project);
            }
            else
            {
                existing.Title = project.Title;
                existing.Description = project.Description;
                existing.Status = project.Status;
                existing.RepositoryId = project.RepositoryId;
            }
        }

        await db.SaveChangesAsync(cancellationToken);
    }
}
