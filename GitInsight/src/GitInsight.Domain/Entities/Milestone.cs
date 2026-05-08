using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Domain.Entities;

public sealed class Milestone : ITenantScopedEntity
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public Guid RepositoryId { get; set; }
    public long GitHubId { get; set; }
    public string Title { get; set; } = string.Empty;
    public MilestoneState State { get; set; }
    public DateTimeOffset? DueOn { get; set; }

    public Repository? Repository { get; set; }
    public ICollection<Issue> Issues { get; set; } = new List<Issue>();
}
