using GitInsight.Application.DTOs;

namespace GitInsight.Application.Interfaces;

public interface IOrganizationScopeService
{
    Task<IReadOnlyList<string>> ListAvailableAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task<OrganizationScopeDto> GetAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task<OrganizationScopeDto> UpdateAsync(Guid tenantId, UpdateOrganizationScopeRequest request, CancellationToken cancellationToken = default);
}
