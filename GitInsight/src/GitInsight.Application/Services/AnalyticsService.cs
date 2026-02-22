using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;

namespace GitInsight.Application.Services;

public sealed class AnalyticsService : IAnalyticsService
{
    public Task<IReadOnlyList<VelocityDataPoint>> GetVelocityAsync(Guid repositoryId, DateTime from, DateTime to, CancellationToken cancellationToken = default)
        => Task.FromResult<IReadOnlyList<VelocityDataPoint>>([]);

    public Task<BugDensityDto> GetBugDensityAsync(Guid repositoryId, CancellationToken cancellationToken = default)
        => Task.FromResult(new BugDensityDto("unknown", 0, 0, 0));

    public Task<CycleTimeDto> GetCycleTimeAsync(Guid repositoryId, DateTime from, DateTime to, CancellationToken cancellationToken = default)
        => Task.FromResult(new CycleTimeDto("unknown", 0, 0, 0));

    public Task<IReadOnlyList<WorkloadDto>> GetWorkloadAsync(Guid repositoryId, CancellationToken cancellationToken = default)
        => Task.FromResult<IReadOnlyList<WorkloadDto>>([]);

    public Task<HealthScoreDto> GetHealthScoreAsync(Guid repositoryId, CancellationToken cancellationToken = default)
        => Task.FromResult(new HealthScoreDto(0, new Dictionary<string, double>()));
}
