using GitInsight.Domain.Interfaces;

namespace GitInsight.Domain.Entities;

public sealed class Repository : ITenantScopedEntity
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public long GitHubId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool IsPrivate { get; set; }
    public string DefaultBranch { get; set; } = "main";
    public int StarCount { get; set; }
    public int ForkCount { get; set; }
    public string? Language { get; set; }
    public DateTimeOffset? LastSyncAt { get; set; }

    public ICollection<Issue> Issues { get; set; } = new List<Issue>();
    public ICollection<Label> Labels { get; set; } = new List<Label>();
    public ICollection<Milestone> Milestones { get; set; } = new List<Milestone>();
    public ICollection<CommitActivity> CommitActivities { get; set; } = new List<CommitActivity>();
}
