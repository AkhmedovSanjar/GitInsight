using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Domain.Entities;

public sealed class CheckRun : ITenantScopedEntity
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public Guid PullRequestId { get; set; }
    public long GitHubId { get; set; }
    public string Name { get; set; } = string.Empty;
    public CheckStatus Status { get; set; }
    public CheckConclusion Conclusion { get; set; }
    public string HeadSha { get; set; } = string.Empty;
    public DateTimeOffset? StartedAt { get; set; }
    public DateTimeOffset? CompletedAt { get; set; }
    public string? DetailsUrl { get; set; }

    public PullRequest? PullRequest { get; set; }
}
