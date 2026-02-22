namespace GitInsight.Api.Background;

public sealed class WebhookProcessingService(
    IWebhookEventQueue queue,
    ILogger<WebhookProcessingService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            var envelope = await queue.DequeueAsync(stoppingToken);
            logger.LogInformation(
                "Processing GitHub webhook {EventName} delivery {DeliveryId} received at {ReceivedAt}",
                envelope.EventName,
                envelope.DeliveryId,
                envelope.ReceivedAt);

            await Task.CompletedTask;
        }
    }
}
