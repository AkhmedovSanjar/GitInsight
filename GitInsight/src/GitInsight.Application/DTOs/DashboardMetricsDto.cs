namespace GitInsight.Application.DTOs;

public sealed record DashboardMetricsDto(
    Guid DashboardId,
    IReadOnlyList<VelocityDataPoint> Velocity,
    BugDensityDto BugDensity,
    CycleTimeDto CycleTime,
    IReadOnlyList<WorkloadDto> Workload,
    HealthScoreDto Health);
