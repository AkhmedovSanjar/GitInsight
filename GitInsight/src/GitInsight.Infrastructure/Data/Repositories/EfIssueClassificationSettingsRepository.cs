using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfIssueClassificationSettingsRepository(GitInsightDbContext db) : IIssueClassificationSettingsRepository
{
    public async Task<IssueClassificationSettings> GetOrCreateAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        var existing = await db.IssueClassificationSettings
            .FirstOrDefaultAsync(x => x.TenantId == tenantId, cancellationToken);
        if (existing is not null)
        {
            return existing;
        }

        var created = new IssueClassificationSettings
        {
            Id = Guid.NewGuid(),
            TenantId = tenantId,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };
        db.IssueClassificationSettings.Add(created);
        await db.SaveChangesAsync(cancellationToken);
        return created;
    }

    public async Task UpdateAsync(IssueClassificationSettings settings, CancellationToken cancellationToken = default)
    {
        settings.UpdatedAt = DateTimeOffset.UtcNow;
        db.IssueClassificationSettings.Update(settings);
        await db.SaveChangesAsync(cancellationToken);
    }
}
