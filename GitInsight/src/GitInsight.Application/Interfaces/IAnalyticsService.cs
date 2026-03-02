using GitInsight.Application.DTOs;

namespace GitInsight.Application.Interfaces;

public interface IAnalyticsService
{
    Task<IReadOnlyList<VelocityDataPoint>> GetVelocityAsync(Guid repositoryId, DateTime from, DateTime to, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<CommitProgressDataPoint>> GetCommitProgressAsync(Guid repositoryId, DateTime from, DateTime to, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<CommitProgressDataPoint>> GetLinesAddedProgressAsync(Guid repositoryId, DateTime from, DateTime to, CancellationToken cancellationToken = default);
    Task<BugDensityDto> GetBugDensityAsync(Guid repositoryId, CancellationToken cancellationToken = default);
    Task<CycleTimeDto> GetCycleTimeAsync(Guid repositoryId, DateTime from, DateTime to, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<WorkloadDto>> GetWorkloadAsync(Guid repositoryId, CancellationToken cancellationToken = default);
    Task<HealthScoreDto> GetHealthScoreAsync(Guid repositoryId, CancellationToken cancellationToken = default);
    Task<DashboardMetricsDto> GetDashboardMetricsAsync(Guid dashboardId, DateTime from, DateTime to, CancellationToken cancellationToken = default);
}
