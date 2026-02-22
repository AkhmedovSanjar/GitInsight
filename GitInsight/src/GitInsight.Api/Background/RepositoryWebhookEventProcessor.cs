using System.Text.Json;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Api.Background;

public sealed class RepositoryWebhookEventProcessor(
    ITenantContext tenantContext,
    IRepositoryRepository repositories,
    ILogger<RepositoryWebhookEventProcessor> logger) : IWebhookEventProcessor
{
    public bool CanProcess(string eventName)
        => string.Equals(eventName, "repository", StringComparison.OrdinalIgnoreCase);

    public async Task ProcessAsync(GitHubWebhookEnvelope envelope, CancellationToken cancellationToken = default)
    {
        tenantContext.SetTenant(envelope.TenantId);

        using var doc = JsonDocument.Parse(envelope.Payload);
        var root = doc.RootElement;

        if (!root.TryGetProperty("repository", out var repositoryNode))
        {
            return;
        }

        var githubId = repositoryNode.TryGetProperty("id", out var idNode) ? idNode.GetInt64() : 0;
        var name = repositoryNode.TryGetProperty("name", out var nameNode) ? nameNode.GetString() ?? string.Empty : string.Empty;
        var fullName = repositoryNode.TryGetProperty("full_name", out var fullNameNode) ? fullNameNode.GetString() ?? string.Empty : string.Empty;
        var isPrivate = repositoryNode.TryGetProperty("private", out var privateNode) && privateNode.GetBoolean();

        if (githubId == 0 || string.IsNullOrWhiteSpace(fullName))
        {
            return;
        }

        var mapped = new Repository
        {
            Id = Guid.NewGuid(),
            TenantId = envelope.TenantId,
            GitHubId = githubId,
            Name = name,
            FullName = fullName,
            IsPrivate = isPrivate,
            LastSyncAt = DateTimeOffset.UtcNow
        };

        await repositories.UpsertRangeAsync([mapped], cancellationToken);

        logger.LogInformation("Processed repository webhook for {RepositoryFullName}", fullName);
    }
}
