using GitInsight.Application.DTOs;

namespace GitInsight.Application.Interfaces;

public interface IDashboardService
{
    Task<DashboardDto> CreateDashboardAsync(Guid tenantId, CreateDashboardRequest request, CancellationToken cancellationToken = default);
    Task<DashboardDto?> UpdateDashboardAsync(Guid dashboardId, UpdateDashboardRequest request, CancellationToken cancellationToken = default);
    Task<DashboardDto?> GetDashboardAsync(Guid dashboardId, CancellationToken cancellationToken = default);
    Task<DashboardDynamicMetricsDto?> GetDashboardMetricsAsync(Guid dashboardId, DateTime? from = null, DateTime? to = null, CancellationToken cancellationToken = default);
    Task<DashboardIssuesDto?> GetDashboardIssuesAsync(Guid dashboardId, string mode = "configured", Guid? labelId = null, int skip = 0, int take = 100, DateTime? from = null, DateTime? to = null, string? issueMetricKey = null, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<DashboardSummaryDto>> ListDashboardsAsync(Guid tenantId, Guid? subDashboardId = null, CancellationToken cancellationToken = default);
    Task DeleteDashboardAsync(Guid dashboardId, CancellationToken cancellationToken = default);
}
