using GitInsight.Application.DTOs;

namespace GitInsight.Application.Interfaces;

public interface ISyncService
{
    Task<SyncJobDto> TriggerAsync(Guid tenantId, Guid connectionId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<SyncJobDto>> ListJobsAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task CancelJobAsync(Guid jobId, CancellationToken cancellationToken = default);
}
