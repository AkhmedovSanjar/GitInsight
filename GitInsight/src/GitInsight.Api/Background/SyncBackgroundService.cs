using GitInsight.Api.Hubs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Enums;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Api.Background;

public sealed class SyncBackgroundService(
    IServiceScopeFactory scopeFactory,
    INotificationService notifications,
    ILogger<SyncBackgroundService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<GitInsightDbContext>();
                var executor = scope.ServiceProvider.GetRequiredService<ISyncExecutionService>();

                // Pending jobs have StartedAt = null, so the previous
                // OrderBy(x => x.StartedAt) was effectively non-deterministic
                // and could starve a tenant. UUIDv4 ordering isn't strictly
                // FIFO but is at least stable. A CreatedAt column would be
                // better — deferred to a future schema change.
                var pending = await db.SyncJobs
                    .AsNoTracking()
                    .Where(x => x.Status == SyncStatus.Pending)
                    .OrderBy(x => x.Id)
                    .Take(5)
                    .Select(x => new { x.Id, x.TenantId })
                    .ToListAsync(stoppingToken);

                foreach (var job in pending)
                {
                    try
                    {
                        await notifications.SendToTenantAsync(job.TenantId, "sync:started",
                            new { jobId = job.Id }, stoppingToken);

                        await executor.ExecuteJobAsync(job.TenantId, job.Id, stoppingToken);

                        await notifications.SendToTenantAsync(job.TenantId, "sync:completed",
                            new { jobId = job.Id }, stoppingToken);
                    }
                    catch (Exception ex)
                    {
                        logger.LogError(ex, "Failed to execute sync job {SyncJobId} for tenant {TenantId}", job.Id, job.TenantId);

                        await notifications.SendToTenantAsync(job.TenantId, "sync:failed",
                            new { jobId = job.Id, error = ex.Message }, stoppingToken);
                    }
                }
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Sync background loop failed.");
            }

            await Task.Delay(TimeSpan.FromSeconds(10), stoppingToken);
        }
    }
}
