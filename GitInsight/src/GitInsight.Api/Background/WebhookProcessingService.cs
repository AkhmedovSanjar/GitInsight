namespace GitInsight.Api.Background;

public sealed class WebhookProcessingService(
    IWebhookEventQueue queue,
    IServiceScopeFactory scopeFactory,
    ILogger<WebhookProcessingService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            var envelope = await queue.DequeueAsync(stoppingToken);

            using var scope = scopeFactory.CreateScope();
            var processors = scope.ServiceProvider.GetServices<IWebhookEventProcessor>().ToList();
            var processor = processors.FirstOrDefault(x => x.CanProcess(envelope.EventName));

            if (processor is null)
            {
                logger.LogInformation(
                    "No webhook processor registered for event {EventName}, delivery {DeliveryId}",
                    envelope.EventName,
                    envelope.DeliveryId);
                continue;
            }

            try
            {
                await processor.ProcessAsync(envelope, stoppingToken);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Webhook processing failed for event {EventName}, delivery {DeliveryId}", envelope.EventName, envelope.DeliveryId);
            }
        }
    }
}
