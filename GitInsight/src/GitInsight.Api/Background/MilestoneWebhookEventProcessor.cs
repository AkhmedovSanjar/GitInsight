using System.Text.Json;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Api.Background;

public sealed class MilestoneWebhookEventProcessor(
    ITenantContext tenantContext,
    IRepositoryRepository repositories,
    IMilestoneRepository milestones,
    ILogger<MilestoneWebhookEventProcessor> logger) : IWebhookEventProcessor
{
    public bool CanProcess(string eventName)
        => string.Equals(eventName, "milestone", StringComparison.OrdinalIgnoreCase);

    public async Task ProcessAsync(GitHubWebhookEnvelope envelope, CancellationToken cancellationToken = default)
    {
        tenantContext.SetTenant(envelope.TenantId);

        using var doc = JsonDocument.Parse(envelope.Payload);
        var root = doc.RootElement;

        if (!root.TryGetProperty("repository", out var repositoryNode) ||
            !repositoryNode.TryGetProperty("full_name", out var fullNameNode) ||
            !root.TryGetProperty("milestone", out var milestoneNode))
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

        var gitHubId = milestoneNode.TryGetProperty("id", out var idNode) ? idNode.GetInt64() : 0;
        if (gitHubId == 0)
        {
            return;
        }

        if (string.Equals(action, "deleted", StringComparison.OrdinalIgnoreCase))
        {
            await milestones.DeleteByGitHubIdAsync(repository.Id, gitHubId, cancellationToken);
            return;
        }

        var title = milestoneNode.TryGetProperty("title", out var titleNode) ? titleNode.GetString() ?? string.Empty : string.Empty;
        var stateRaw = milestoneNode.TryGetProperty("state", out var stateNode) ? stateNode.GetString() ?? "open" : "open";
        DateTimeOffset? due = null;
        if (milestoneNode.TryGetProperty("due_on", out var dueNode) && dueNode.TryGetDateTimeOffset(out var parsedDue))
        {
            due = parsedDue;
        }

        await milestones.UpsertAsync(new Milestone
        {
            Id = Guid.NewGuid(),
            TenantId = envelope.TenantId,
            RepositoryId = repository.Id,
            GitHubId = gitHubId,
            Title = title,
            State = string.Equals(stateRaw, "open", StringComparison.OrdinalIgnoreCase) ? MilestoneState.Open : MilestoneState.Closed,
            DueOn = due
        }, cancellationToken);

        logger.LogInformation("Processed milestone webhook action {Action} for {Repository}", action, fullName);
    }
}
