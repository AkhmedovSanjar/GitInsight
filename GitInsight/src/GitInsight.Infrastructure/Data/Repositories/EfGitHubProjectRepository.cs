using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfGitHubProjectRepository(GitInsightDbContext db) : IGitHubProjectRepository
{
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
