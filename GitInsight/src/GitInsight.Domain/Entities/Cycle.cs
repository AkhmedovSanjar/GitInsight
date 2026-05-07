using GitInsight.Domain.Interfaces;

namespace GitInsight.Domain.Entities;

public sealed class Cycle : ITenantScopedEntity
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string CycleKey { get; set; } = string.Empty;
    public DateTime FeatureStartUtc { get; set; }
    public DateTime FeatureEndUtc { get; set; }
    public DateTime CooldownEndUtc { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    public ICollection<TeamMembership> Memberships { get; set; } = new List<TeamMembership>();
}
