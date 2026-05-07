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

    public async Task UpsertRangeAsync(IEnumerable<Label> labels, CancellationToken cancellationToken = default)
    {
        foreach (var label in labels)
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

    public async Task<IReadOnlyList<Label>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
    {
        if (repositoryIds.Count == 0)
        {
            return [];
        }

        return await db.Labels
            .Where(x => repositoryIds.Contains(x.RepositoryId))
            .OrderBy(x => x.Name)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Label>> ListByTenantAsync(Guid tenantId, string? search = null, CancellationToken cancellationToken = default)
    {
        db.AssertTenantMatches(tenantId);
        // Filter explicitly on TenantId. The global query filter would also enforce
        // this via the active TenantContext, but the parameter signals intent and
        // catches misuse where the caller meant a different tenant.
        var query = db.Labels.Where(x => x.TenantId == tenantId);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(x => EF.Functions.ILike(x.Name, $"%{term}%"));
        }

        return await query
            .OrderBy(x => x.Name)
            .ToListAsync(cancellationToken);
    }
}
