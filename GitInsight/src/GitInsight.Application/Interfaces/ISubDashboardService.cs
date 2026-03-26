using GitInsight.Application.DTOs;

namespace GitInsight.Application.Interfaces;

public interface ISubDashboardService
{
    Task<IReadOnlyList<SubDashboardDto>> ListAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task<SubDashboardDto> CreateAsync(Guid tenantId, CreateSubDashboardRequest request, CancellationToken cancellationToken = default);
    Task<SubDashboardDto?> UpdateAsync(Guid tenantId, Guid subDashboardId, UpdateSubDashboardRequest request, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid tenantId, Guid subDashboardId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<SubDashboardDto>> ReorderAsync(Guid tenantId, ReorderSubDashboardsRequest request, CancellationToken cancellationToken = default);
}
