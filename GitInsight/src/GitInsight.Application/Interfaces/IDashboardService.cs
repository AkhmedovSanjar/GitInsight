using GitInsight.Application.DTOs;

namespace GitInsight.Application.Interfaces;

public interface IDashboardService
{
    Task<DashboardDto> CreateDashboardAsync(Guid tenantId, CreateDashboardRequest request, CancellationToken cancellationToken = default);
    Task<DashboardDto?> UpdateDashboardAsync(Guid dashboardId, UpdateDashboardRequest request, CancellationToken cancellationToken = default);
    Task<DashboardDto?> GetDashboardAsync(Guid dashboardId, CancellationToken cancellationToken = default);
    Task<DashboardDynamicMetricsDto?> GetDashboardMetricsAsync(Guid dashboardId, DateTime? from = null, DateTime? to = null, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<DashboardSummaryDto>> ListDashboardsAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task DeleteDashboardAsync(Guid dashboardId, CancellationToken cancellationToken = default);
}
