using GitInsight.Domain.Entities;

namespace GitInsight.Domain.Interfaces;

public interface IIssueClassificationSettingsRepository
{
    Task<IssueClassificationSettings> GetOrCreateAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task UpdateAsync(IssueClassificationSettings settings, CancellationToken cancellationToken = default);
}
