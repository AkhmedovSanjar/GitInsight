using System.Text.Json;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Api.Background;

public sealed class ProjectsV2ItemWebhookEventProcessor(
    ITenantContext tenantContext,
    IGitHubProjectRepository projects,
    IRepositoryRepository repositories,
    ILogger<ProjectsV2ItemWebhookEventProcessor> logger) : IWebhookEventProcessor
{
    public bool CanProcess(string eventName)
        => string.Equals(eventName, "projects_v2_item", StringComparison.OrdinalIgnoreCase);

    public async Task ProcessAsync(GitHubWebhookEnvelope envelope, CancellationToken cancellationToken = default)
    {
        tenantContext.SetTenant(envelope.TenantId);

        using var doc = JsonDocument.Parse(envelope.Payload);
        var root = doc.RootElement;

        var action = root.TryGetProperty("action", out var actionNode) ? actionNode.GetString() ?? string.Empty : string.Empty;

        if (!root.TryGetProperty("projects_v2_item", out var itemNode))
        {
            return;
        }

        var projectNodeId = itemNode.TryGetProperty("project_node_id", out var projectNodeIdNode)
            ? projectNodeIdNode.GetString()
            : null;

        if (string.IsNullOrWhiteSpace(projectNodeId))
        {
            return;
        }

        var title = itemNode.TryGetProperty("project_title", out var projectTitleNode)
            ? projectTitleNode.GetString() ?? "Project"
            : "Project";

        var status = action switch
        {
            "created" => "active",
            "edited" => "active",
            "deleted" => "deleted",
            _ => "active"
        };

        // Best-effort repository link: the projects_v2_item payload may carry
        // a top-level "repository" object when the event is repo-scoped.
        // Org/user projects without a repo context leave RepositoryId null.
        Guid? repositoryId = null;
        if (root.TryGetProperty("repository", out var repoNode)
            && repoNode.TryGetProperty("full_name", out var fullNameNode)
            && fullNameNode.GetString() is { Length: > 0 } fullName)
        {
            var tenantRepos = await repositories.ListByTenantAsync(envelope.TenantId, cancellationToken);
            repositoryId = tenantRepos
                .FirstOrDefault(r => string.Equals(r.FullName, fullName, StringComparison.OrdinalIgnoreCase))?.Id;
        }

        await projects.UpsertRangeAsync([
            new GitHubProject
            {
                Id = Guid.NewGuid(),
                TenantId = envelope.TenantId,
                RepositoryId = repositoryId,
                GitHubNodeId = projectNodeId,
                Title = title,
                Status = status
            }
        ], cancellationToken);

        logger.LogInformation("Processed projects_v2_item webhook action {Action} for project node {ProjectNodeId}", action, projectNodeId);
    }
}
