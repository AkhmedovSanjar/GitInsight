using GitInsight.Application.Interfaces;
using GitInsight.Domain.Enums;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Api.Background;

public sealed class SyncBackgroundService(
    IServiceScopeFactory scopeFactory,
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

                var pending = await db.SyncJobs
                    .AsNoTracking()
                    .Where(x => x.Status == SyncStatus.Pending)
                    .OrderBy(x => x.StartedAt)
                    .Take(5)
                    .Select(x => new { x.Id, x.TenantId })
                    .ToListAsync(stoppingToken);

                foreach (var job in pending)
                {
                    try
                    {
                        await executor.ExecuteJobAsync(job.TenantId, job.Id, stoppingToken);
                    }
                    catch (Exception ex)
                    {
                        logger.LogError(ex, "Failed to execute sync job {SyncJobId} for tenant {TenantId}", job.Id, job.TenantId);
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
