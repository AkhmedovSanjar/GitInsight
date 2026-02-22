namespace GitInsight.Domain.Interfaces;

public interface IAuditLogRepository
{
    Task AppendAsync(AuditLogEntry entry, CancellationToken cancellationToken = default);
}
