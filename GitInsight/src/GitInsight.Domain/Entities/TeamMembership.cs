using GitInsight.Domain.Interfaces;

namespace GitInsight.Domain.Entities;

public sealed class TeamMembership : ITenantScopedEntity
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public Guid TeamId { get; set; }
    public Guid CycleId { get; set; }
    public string GitHubLogin { get; set; } = string.Empty;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    public Team? Team { get; set; }
    public Cycle? Cycle { get; set; }
}
