using GitInsight.Domain.Interfaces;

namespace GitInsight.Domain.Entities;

public sealed class Dashboard : ITenantScopedEntity
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    public ICollection<DashboardFolder> Folders { get; set; } = new List<DashboardFolder>();
}
