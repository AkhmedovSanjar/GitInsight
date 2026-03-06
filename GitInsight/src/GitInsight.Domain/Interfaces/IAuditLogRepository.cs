namespace GitInsight.Domain.Interfaces;

public interface IAuditLogRepository
{
    Task AppendAsync(AuditLogEntry entry, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AuditLogEntry>> ListByTenantAsync(Guid tenantId, int skip = 0, int take = 50, CancellationToken cancellationToken = default);
}
