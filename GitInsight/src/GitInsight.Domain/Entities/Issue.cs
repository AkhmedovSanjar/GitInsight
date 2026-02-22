using GitInsight.Domain.Enums;

namespace GitInsight.Domain.Entities;

public sealed class Issue
{
    public Guid Id { get; set; }
    public Guid RepositoryId { get; set; }
    public long GitHubId { get; set; }
    public int Number { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Body { get; set; }
    public IssueState State { get; set; }
    public bool IsPullRequest { get; set; }
    public string AuthorLogin { get; set; } = string.Empty;
    public string[] AssigneeLogins { get; set; } = [];
    public Guid? MilestoneId { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? ClosedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }

    public Repository? Repository { get; set; }
    public Milestone? Milestone { get; set; }
    public ICollection<Label> Labels { get; set; } = new List<Label>();
}
