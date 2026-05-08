using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfRepositoryRepository(GitInsightDbContext db, IOrganizationScopeSettingsRepository orgScope) : IRepositoryRepository
{
    public Task<Repository?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => db.Repositories.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

    public async Task<IReadOnlyList<Repository>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        db.AssertTenantMatches(tenantId);
        var scope = await orgScope.GetOrCreateAsync(tenantId, cancellationToken);
        var query = db.Repositories.Where(x => x.TenantId == tenantId);
        if (scope.SelectedOrganizations is { Length: > 0 } orgs)
        {
            // FullName format is "owner/repo"; we keep only repos whose owner is in the selected list (case-insensitive).
            var prefixes = orgs.Select(o => o.ToLowerInvariant() + "/").ToArray();
            query = query.Where(x => prefixes.Any(p => x.FullName.ToLower().StartsWith(p)));
        }
        return await query.OrderBy(x => x.FullName).ToListAsync(cancellationToken);
    }

    public async Task UpsertRangeAsync(IEnumerable<Repository> repositories, CancellationToken cancellationToken = default)
    {
        foreach (var repository in repositories)
        {
            var existing = await db.Repositories.FirstOrDefaultAsync(
                x => x.TenantId == repository.TenantId && x.GitHubId == repository.GitHubId,
                cancellationToken);

            if (existing is null)
            {
                db.Repositories.Add(repository);
            }
            else
            {
                existing.Name = repository.Name;
                existing.FullName = repository.FullName;
                existing.Description = repository.Description;
                existing.StarCount = repository.StarCount;
                existing.ForkCount = repository.ForkCount;
                existing.LastSyncAt = DateTimeOffset.UtcNow;
            }
        }

        await db.SaveChangesAsync(cancellationToken);
    }
}
