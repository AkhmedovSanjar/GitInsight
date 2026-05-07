using System.Text.Json;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Api.Background;

public sealed class IssuesWebhookEventProcessor(
    ITenantContext tenantContext,
    IRepositoryRepository repositories,
    IIssueRepository issues,
    ILogger<IssuesWebhookEventProcessor> logger) : IWebhookEventProcessor
{
    public bool CanProcess(string eventName)
        => string.Equals(eventName, "issues", StringComparison.OrdinalIgnoreCase)
           || string.Equals(eventName, "pull_request", StringComparison.OrdinalIgnoreCase);

    public async Task ProcessAsync(GitHubWebhookEnvelope envelope, CancellationToken cancellationToken = default)
    {
        tenantContext.SetTenant(envelope.TenantId);

        using var doc = JsonDocument.Parse(envelope.Payload);
        var root = doc.RootElement;

        if (!root.TryGetProperty("repository", out var repositoryNode) ||
            !repositoryNode.TryGetProperty("full_name", out var fullNameNode))
        {
            return;
        }

        var fullName = fullNameNode.GetString();
        if (string.IsNullOrWhiteSpace(fullName))
        {
            return;
        }

        var tenantRepos = await repositories.ListByTenantAsync(envelope.TenantId, cancellationToken);
        var repository = tenantRepos.FirstOrDefault(x => string.Equals(x.FullName, fullName, StringComparison.OrdinalIgnoreCase));
        if (repository is null)
        {
            return;
        }

        var issueNodeName = string.Equals(envelope.EventName, "pull_request", StringComparison.OrdinalIgnoreCase)
            ? "pull_request"
            : "issue";

        if (!root.TryGetProperty(issueNodeName, out var issueNode))
        {
            return;
        }

        var id = issueNode.TryGetProperty("id", out var idNode) ? idNode.GetInt64() : 0;
        var number = issueNode.TryGetProperty("number", out var numberNode) ? numberNode.GetInt32() : 0;
        var title = issueNode.TryGetProperty("title", out var titleNode) ? titleNode.GetString() ?? string.Empty : string.Empty;
        var state = issueNode.TryGetProperty("state", out var stateNode) ? stateNode.GetString() ?? "open" : "open";
        var updatedAt = issueNode.TryGetProperty("updated_at", out var updatedNode) && updatedNode.TryGetDateTimeOffset(out var parsedUpdated)
            ? parsedUpdated
            : DateTimeOffset.UtcNow;

        var createdAt = issueNode.TryGetProperty("created_at", out var createdNode) && createdNode.TryGetDateTimeOffset(out var parsedCreated)
            ? parsedCreated
            : updatedAt;

        var authorLogin = string.Empty;
        if (issueNode.TryGetProperty("user", out var userNode) && userNode.TryGetProperty("login", out var loginNode))
        {
            authorLogin = loginNode.GetString() ?? string.Empty;
        }

        var body = issueNode.TryGetProperty("body", out var bodyNode) && bodyNode.ValueKind == JsonValueKind.String
            ? bodyNode.GetString()
            : null;

        DateTimeOffset? closedAt = null;
        if (issueNode.TryGetProperty("closed_at", out var closedNode)
            && closedNode.ValueKind == JsonValueKind.String
            && closedNode.TryGetDateTimeOffset(out var parsedClosed))
        {
            closedAt = parsedClosed;
        }

        var assignees = Array.Empty<string>();
        if (issueNode.TryGetProperty("assignees", out var assigneesNode) && assigneesNode.ValueKind == JsonValueKind.Array)
        {
            assignees = assigneesNode.EnumerateArray()
                .Select(a => a.TryGetProperty("login", out var l) ? l.GetString() ?? string.Empty : string.Empty)
                .Where(login => !string.IsNullOrWhiteSpace(login))
                .ToArray();
        }

        var mapped = new Issue
        {
            Id = Guid.NewGuid(),
            RepositoryId = repository.Id,
            GitHubId = id,
            Number = number,
            Title = title,
            Body = body,
            ClosedAt = closedAt,
            AssigneeLogins = assignees,
            State = string.Equals(state, "open", StringComparison.OrdinalIgnoreCase) ? IssueState.Open : IssueState.Closed,
            IsPullRequest = string.Equals(envelope.EventName, "pull_request", StringComparison.OrdinalIgnoreCase),
            AuthorLogin = authorLogin,
            UpdatedAt = updatedAt,
            CreatedAt = createdAt
        };

        await issues.UpsertRangeAsync([mapped], cancellationToken);

        logger.LogInformation(
            "Processed webhook {EventName} for repository {RepositoryFullName} issue #{IssueNumber}",
            envelope.EventName,
            fullName,
            mapped.Number);
    }
}
