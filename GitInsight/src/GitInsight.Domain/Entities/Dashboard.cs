using GitInsight.Domain.Interfaces;

namespace GitInsight.Domain.Entities;

public sealed class Dashboard : ITenantScopedEntity
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public Guid SubDashboardId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string DashboardType { get; set; } = "Overview";
    public string ChartType { get; set; } = "Bar";
    public string IssueType { get; set; } = "All";
    public string LabelFilterMode { get; set; } = "AllIssues";
    public string[] LabelIds { get; set; } = [];
    public bool ShowContributors { get; set; }
    public string[] RepositoryIds { get; set; } = [];
    public string[] ProjectIds { get; set; } = [];
    public string IssueMetricKey { get; set; } = "BugTotal";
    public string IssueMetricDisplayMode { get; set; } = "DailyChart";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    public ICollection<DashboardFolder> Folders { get; set; } = new List<DashboardFolder>();
    public SubDashboard? SubDashboard { get; set; }
}
