using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Services;

public sealed class SyncService(ISyncJobRepository jobs) : ISyncService
{
    public async Task<SyncJobDto> TriggerAsync(Guid tenantId, Guid connectionId, CancellationToken cancellationToken = default)
    {
        var active = (await jobs.ListByTenantAsync(tenantId, cancellationToken))
            .Where(x => x.ConnectionId == connectionId && (x.Status == SyncStatus.Pending || x.Status == SyncStatus.Running))
            .OrderByDescending(x => x.StartedAt ?? DateTimeOffset.MinValue)
            .FirstOrDefault();

        if (active is not null)
        {
            return new SyncJobDto(active.Id, active.Status.ToString(), active.StartedAt, active.CompletedAt, active.ItemsSynced, active.ErrorMessage);
        }

        var job = new SyncJob
        {
            Id = Guid.NewGuid(),
            TenantId = tenantId,
            ConnectionId = connectionId,
            Status = SyncStatus.Pending
        };

        await jobs.AddAsync(job, cancellationToken);
        return new SyncJobDto(job.Id, job.Status.ToString(), job.StartedAt, job.CompletedAt, job.ItemsSynced, job.ErrorMessage);
    }

    public async Task<IReadOnlyList<SyncJobDto>> ListJobsAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        var items = await jobs.ListByTenantAsync(tenantId, cancellationToken);
        return items.Select(x => new SyncJobDto(x.Id, x.Status.ToString(), x.StartedAt, x.CompletedAt, x.ItemsSynced, x.ErrorMessage)).ToList();
    }

    public async Task CancelJobAsync(Guid jobId, CancellationToken cancellationToken = default)
    {
        var job = await jobs.GetByIdAsync(jobId, cancellationToken)
            ?? throw new InvalidOperationException("Sync job not found.");

        if (job.Status is SyncStatus.Completed or SyncStatus.Failed)
        {
            return;
        }

        job.Status = SyncStatus.Cancelled;
        job.CompletedAt = DateTimeOffset.UtcNow;
        await jobs.UpdateAsync(job, cancellationToken);
    }
}
