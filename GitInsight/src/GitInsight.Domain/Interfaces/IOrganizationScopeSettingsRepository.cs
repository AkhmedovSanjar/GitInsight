using GitInsight.Domain.Entities;

namespace GitInsight.Domain.Interfaces;

public interface IOrganizationScopeSettingsRepository
{
    Task<OrganizationScopeSettings> GetOrCreateAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task UpdateAsync(OrganizationScopeSettings settings, CancellationToken cancellationToken = default);
}
