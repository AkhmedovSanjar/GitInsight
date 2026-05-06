using GitInsight.Application.DTOs;

namespace GitInsight.Application.Interfaces;

public sealed record DeliveryMetricsQuery(
    string PeriodKind,
    Guid? CycleId,
    DateTimeOffset? From,
    DateTimeOffset? To,
    Guid[]? RepositoryIds,
    Guid[]? TeamIds);

public interface IDeliveryMetricsService
{
    Task<DeliveryMetricsDto> GetMetricsAsync(Guid tenantId, DeliveryMetricsQuery query, CancellationToken cancellationToken = default);
}
