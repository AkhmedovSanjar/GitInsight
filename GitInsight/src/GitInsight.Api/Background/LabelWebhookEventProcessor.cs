using System.Text.Json;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Api.Background;

public sealed class LabelWebhookEventProcessor(
    ITenantContext tenantContext,
    IRepositoryRepository repositories,
    ILabelRepository labels,
    ILogger<LabelWebhookEventProcessor> logger) : IWebhookEventProcessor
{
    public bool CanProcess(string eventName)
        => string.Equals(eventName, "label", StringComparison.OrdinalIgnoreCase);

    public async Task ProcessAsync(GitHubWebhookEnvelope envelope, CancellationToken cancellationToken = default)
    {
        tenantContext.SetTenant(envelope.TenantId);

        using var doc = JsonDocument.Parse(envelope.Payload);
        var root = doc.RootElement;

        if (!root.TryGetProperty("repository", out var repositoryNode) ||
            !repositoryNode.TryGetProperty("full_name", out var fullNameNode) ||
            !root.TryGetProperty("label", out var labelNode))
        {
            return;
        }

        var fullName = fullNameNode.GetString();
        if (string.IsNullOrWhiteSpace(fullName))
        {
            return;
        }

        var action = root.TryGetProperty("action", out var actionNode) ? actionNode.GetString() : string.Empty;
        var tenantRepos = await repositories.ListByTenantAsync(envelope.TenantId, cancellationToken);
        var repository = tenantRepos.FirstOrDefault(x => string.Equals(x.FullName, fullName, StringComparison.OrdinalIgnoreCase));
        if (repository is null)
        {
            return;
        }

        var gitHubId = labelNode.TryGetProperty("id", out var idNode) ? idNode.GetInt64() : 0;
        if (gitHubId == 0)
        {
            return;
        }

        if (string.Equals(action, "deleted", StringComparison.OrdinalIgnoreCase))
        {
            await labels.DeleteByGitHubIdAsync(repository.Id, gitHubId, cancellationToken);
            return;
        }

        var name = labelNode.TryGetProperty("name", out var nameNode) ? nameNode.GetString() ?? string.Empty : string.Empty;
        var color = labelNode.TryGetProperty("color", out var colorNode) ? colorNode.GetString() ?? "000000" : "000000";
        var description = labelNode.TryGetProperty("description", out var descNode) ? descNode.GetString() : null;

        await labels.UpsertAsync(new Label
        {
            Id = Guid.NewGuid(),
            TenantId = envelope.TenantId,
            RepositoryId = repository.Id,
            GitHubId = gitHubId,
            Name = name,
            Color = color,
            Description = description
        }, cancellationToken);

        logger.LogInformation("Processed label webhook action {Action} for {Repository}", action, fullName);
    }
}
