using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Domain.Entities;

public sealed class SyncJob : ITenantScopedEntity
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public Guid ConnectionId { get; set; }
    public SyncStatus Status { get; set; } = SyncStatus.Pending;
    public DateTimeOffset? StartedAt { get; set; }
    public DateTimeOffset? CompletedAt { get; set; }
    public int ItemsSynced { get; set; }
    public string? ErrorMessage { get; set; }
}
