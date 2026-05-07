using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Infrastructure.Security;

public sealed class AuditService(
    IAuditLogRepository logs,
    ITenantContext tenantContext,
    IEncryptionService encryption)
{
    public Task WriteAsync(string action, string entityType, Guid entityId, string performedBy, string? details, CancellationToken cancellationToken = default)
    {
        // Audit details may carry token fragments, config values, or PII —
        // encrypt at rest so a DB compromise doesn't leak a transcript of
        // sensitive operations.
        var encryptedDetails = string.IsNullOrEmpty(details) ? null : encryption.Encrypt(details);

        return logs.AppendAsync(
            new AuditLogEntry
            {
                Id = Guid.NewGuid(),
                TenantId = tenantContext.TenantId,
                Action = action,
                EntityType = entityType,
                EntityId = entityId,
                PerformedBy = performedBy,
                Timestamp = DateTimeOffset.UtcNow,
                Details = encryptedDetails
            },
            cancellationToken);
    }
}
