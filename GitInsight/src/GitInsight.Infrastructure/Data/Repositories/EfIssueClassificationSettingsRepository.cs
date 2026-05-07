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
            if (UpgradeLegacyDefaults(existing))
            {
                existing.UpdatedAt = DateTimeOffset.UtcNow;
                await db.SaveChangesAsync(cancellationToken);
            }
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

    private static bool UpgradeLegacyDefaults(IssueClassificationSettings settings)
    {
        var changed = false;
        if (MatchesExactly(settings.BugLabels, ["type:bug"]))
        {
            settings.BugLabels = ["bug", "type:bug"];
            changed = true;
        }

        if (MatchesExactly(settings.TaskLabels, ["type:task"]))
        {
            settings.TaskLabels = ["task", "type:task"];
            changed = true;
        }

        if (MatchesExactly(settings.FeatureLabels, ["type:feature"]))
        {
            settings.FeatureLabels = ["feature", "type:feature"];
            changed = true;
        }

        return changed;
    }

    private static bool MatchesExactly(string[] current, string[] expected)
        => current.Length == expected.Length &&
           current.Select(x => x.Trim()).Order(StringComparer.OrdinalIgnoreCase)
               .SequenceEqual(expected.Order(StringComparer.OrdinalIgnoreCase), StringComparer.OrdinalIgnoreCase);
}
