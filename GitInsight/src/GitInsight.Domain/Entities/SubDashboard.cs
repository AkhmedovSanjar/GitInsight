using GitInsight.Domain.Interfaces;

namespace GitInsight.Domain.Entities;

public sealed class SubDashboard : ITenantScopedEntity
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public string Name { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public bool IsSystemDefault { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    public ICollection<Dashboard> Dashboards { get; set; } = new List<Dashboard>();
}
