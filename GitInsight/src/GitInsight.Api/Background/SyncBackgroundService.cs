namespace GitInsight.Api.Background;

public sealed class SyncBackgroundService(ILogger<SyncBackgroundService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            logger.LogDebug("Sync background loop tick.");
            await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);
        }
    }
}
