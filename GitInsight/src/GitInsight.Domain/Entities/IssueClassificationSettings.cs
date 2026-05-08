using GitInsight.Domain.Interfaces;

namespace GitInsight.Domain.Entities;

public sealed class IssueClassificationSettings : ITenantScopedEntity
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public string[] BugLabels { get; set; } = ["bug", "type:bug"];
    public string[] TaskLabels { get; set; } = ["task", "type:task"];
    public string[] FeatureLabels { get; set; } = ["feature", "type:feature"];
    public bool BugFallbackEnabled { get; set; } = true;
    public string[] BugFallbackKeywords { get; set; } = ["regression", "customer-reported", "error-log"];
    public string PriorityP0Label { get; set; } = "p0";
    public string PriorityP1Label { get; set; } = "p1";
    public string PriorityP2Label { get; set; } = "p2";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
