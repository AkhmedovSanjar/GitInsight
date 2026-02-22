namespace GitInsight.Api.Background;

public interface IWebhookEventProcessor
{
    bool CanProcess(string eventName);
    Task ProcessAsync(GitHubWebhookEnvelope envelope, CancellationToken cancellationToken = default);
}
