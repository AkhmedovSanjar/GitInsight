using GitInsight.Application.DTOs;

namespace GitInsight.Application.Interfaces;

public interface ICycleInsightsService
{
    Task<CycleInsightsDto?> GetInsightsAsync(Guid tenantId, CycleInsightsQuery query, CancellationToken cancellationToken = default);
}

public sealed record CycleInsightsQuery(
    Guid? CycleId,
    int CompareCount,
    string? FlowKind,
    DateTimeOffset? FlowFrom,
    DateTimeOffset? FlowTo,
    Guid[]? RepositoryIds,
    Guid[]? TeamIds);
