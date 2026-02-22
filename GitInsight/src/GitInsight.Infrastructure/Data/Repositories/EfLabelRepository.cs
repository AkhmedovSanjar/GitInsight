using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfLabelRepository(GitInsightDbContext db) : ILabelRepository
{
    public async Task UpsertAsync(Label label, CancellationToken cancellationToken = default)
    {
        var existing = await db.Labels.FirstOrDefaultAsync(
            x => x.RepositoryId == label.RepositoryId && x.GitHubId == label.GitHubId,
            cancellationToken);

        if (existing is null)
        {
            db.Labels.Add(label);
        }
        else
        {
            existing.Name = label.Name;
            existing.Color = label.Color;
            existing.Description = label.Description;
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteByGitHubIdAsync(Guid repositoryId, long gitHubId, CancellationToken cancellationToken = default)
    {
        var existing = await db.Labels.FirstOrDefaultAsync(x => x.RepositoryId == repositoryId && x.GitHubId == gitHubId, cancellationToken);
        if (existing is null)
        {
            return;
        }

        db.Labels.Remove(existing);
        await db.SaveChangesAsync(cancellationToken);
    }
}
