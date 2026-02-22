using System.Threading.Channels;

namespace GitInsight.Api.Background;

public sealed record GitHubWebhookEnvelope(Guid TenantId, string EventName, string DeliveryId, string Payload, DateTimeOffset ReceivedAt);

public interface IWebhookEventQueue
{
    ValueTask EnqueueAsync(GitHubWebhookEnvelope envelope, CancellationToken cancellationToken = default);
    ValueTask<GitHubWebhookEnvelope> DequeueAsync(CancellationToken cancellationToken = default);
}

public sealed class InMemoryWebhookEventQueue : IWebhookEventQueue
{
    private readonly Channel<GitHubWebhookEnvelope> _channel = Channel.CreateUnbounded<GitHubWebhookEnvelope>();

    public ValueTask EnqueueAsync(GitHubWebhookEnvelope envelope, CancellationToken cancellationToken = default)
        => _channel.Writer.WriteAsync(envelope, cancellationToken);

    public ValueTask<GitHubWebhookEnvelope> DequeueAsync(CancellationToken cancellationToken = default)
        => _channel.Reader.ReadAsync(cancellationToken);
}
