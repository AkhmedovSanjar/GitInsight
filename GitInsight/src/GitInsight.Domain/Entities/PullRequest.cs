using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Domain.Entities;

public sealed class PullRequest : ITenantScopedEntity
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public Guid RepositoryId { get; set; }
    public long GitHubId { get; set; }
    public int Number { get; set; }
    public string Title { get; set; } = string.Empty;
    public PullRequestState State { get; set; }
    public bool IsDraft { get; set; }
    public string AuthorLogin { get; set; } = string.Empty;
    public string HeadSha { get; set; } = string.Empty;
    public string HeadRef { get; set; } = string.Empty;
    public string BaseRef { get; set; } = string.Empty;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? ClosedAt { get; set; }
    public DateTimeOffset? MergedAt { get; set; }

    public Repository? Repository { get; set; }
    public ICollection<CheckRun> CheckRuns { get; set; } = new List<CheckRun>();
}
