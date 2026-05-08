using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;
using GitInsight.Domain.ValueObjects;

namespace GitInsight.Domain.Entities;

public sealed class DashboardFolder : ITenantScopedEntity
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public Guid DashboardId { get; set; }
    public Guid? ParentFolderId { get; set; }
    public string Name { get; set; } = string.Empty;
    public FolderType FolderType { get; set; }
    public int SortOrder { get; set; }
    public FolderFilterRule? FilterRule { get; set; }

    public Dashboard? Dashboard { get; set; }
    public DashboardFolder? ParentFolder { get; set; }
    public ICollection<DashboardFolder> Children { get; set; } = new List<DashboardFolder>();
    public ICollection<Issue> Issues { get; set; } = new List<Issue>();
}
