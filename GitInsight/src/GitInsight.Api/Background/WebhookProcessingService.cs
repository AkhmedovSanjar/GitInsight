using Microsoft.Extensions.Caching.Memory;

namespace GitInsight.Api.Background;

public sealed class WebhookProcessingService(
    IWebhookEventQueue queue,
    IServiceScopeFactory scopeFactory,
    IMemoryCache deliveryDedupe,
    ILogger<WebhookProcessingService> logger) : BackgroundService
{
    // GitHub retries deliver the same X-GitHub-Delivery id; we dedupe in-process
    // so a retry doesn't run the upserts twice. 24h is well past GitHub's retry
    // window and bounded by IMemoryCache size.
    private static readonly TimeSpan DedupeWindow = TimeSpan.FromHours(24);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            var envelope = await queue.DequeueAsync(stoppingToken);

            var dedupeKey = $"webhook:{envelope.TenantId}:{envelope.DeliveryId}";
            if (deliveryDedupe.TryGetValue(dedupeKey, out _))
            {
                logger.LogInformation(
                    "Skipping duplicate webhook delivery {DeliveryId} for tenant {TenantId} (event {EventName}).",
                    envelope.DeliveryId,
                    envelope.TenantId,
                    envelope.EventName);
                continue;
            }
            deliveryDedupe.Set(dedupeKey, true, DedupeWindow);

            using var scope = scopeFactory.CreateScope();
            var processors = scope.ServiceProvider.GetServices<IWebhookEventProcessor>().ToList();
            var processor = processors.FirstOrDefault(x => x.CanProcess(envelope.EventName));

            if (processor is null)
            {
                // Warning rather than Information: unknown events are normal
                // during rollout but operators need to see them so a feature
                // that silently never wired up its processor (BUG 2.10) is
                // visible in dashboards. Persistent DLQ is out of scope while
                // the queue itself is in-memory.
                logger.LogWarning(
                    "No webhook processor registered for event {EventName}, delivery {DeliveryId}. Event dropped.",
                    envelope.EventName,
                    envelope.DeliveryId);
                continue;
            }

            try
            {
                // Per-event timeout so a hung processor (e.g. unbounded GitHub
                // call before retry policies kick in) can't block shutdown or
                // back up the queue indefinitely.
                using var timeout = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken);
                timeout.CancelAfter(TimeSpan.FromSeconds(60));
                await processor.ProcessAsync(envelope, timeout.Token);
            }
            catch (OperationCanceledException) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogError("Webhook processing exceeded 60s timeout for event {EventName}, delivery {DeliveryId}", envelope.EventName, envelope.DeliveryId);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Webhook processing failed for event {EventName}, delivery {DeliveryId}", envelope.EventName, envelope.DeliveryId);
            }
        }
    }
}
