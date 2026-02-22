using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Infrastructure.Security;

public sealed class AuditService(IAuditLogRepository logs, ITenantContext tenantContext)
{
    public Task WriteAsync(string action, string entityType, Guid entityId, string performedBy, string? details, CancellationToken cancellationToken = default)
        => logs.AppendAsync(
            new AuditLogEntry
            {
                Id = Guid.NewGuid(),
                TenantId = tenantContext.TenantId,
                Action = action,
                EntityType = entityType,
                EntityId = entityId,
                PerformedBy = performedBy,
                Timestamp = DateTimeOffset.UtcNow,
                Details = details
            },
            cancellationToken);
}
