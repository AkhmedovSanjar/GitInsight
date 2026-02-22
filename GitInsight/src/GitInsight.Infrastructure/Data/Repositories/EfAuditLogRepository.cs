using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfAuditLogRepository(GitInsightDbContext db) : IAuditLogRepository
{
    public async Task AppendAsync(AuditLogEntry entry, CancellationToken cancellationToken = default)
    {
        db.AuditLogs.Add(entry);
        await db.SaveChangesAsync(cancellationToken);
    }
}
