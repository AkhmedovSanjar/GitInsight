using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfOrganizationScopeSettingsRepository(GitInsightDbContext db) : IOrganizationScopeSettingsRepository
{
    public async Task<OrganizationScopeSettings> GetOrCreateAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        var existing = await db.OrganizationScopeSettings
            .FirstOrDefaultAsync(x => x.TenantId == tenantId, cancellationToken);
        if (existing is not null)
        {
            return existing;
        }

        var fresh = new OrganizationScopeSettings
        {
            Id = Guid.NewGuid(),
            TenantId = tenantId,
            SelectedOrganizations = [],
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };

        db.OrganizationScopeSettings.Add(fresh);
        await db.SaveChangesAsync(cancellationToken);
        return fresh;
    }

    public async Task UpdateAsync(OrganizationScopeSettings settings, CancellationToken cancellationToken = default)
    {
        settings.UpdatedAt = DateTimeOffset.UtcNow;
        db.OrganizationScopeSettings.Update(settings);
        await db.SaveChangesAsync(cancellationToken);
    }
}
