using GitInsight.Application.DTOs;

namespace GitInsight.Application.Interfaces;

public interface IClassificationSettingsService
{
    Task<IssueClassificationSettingsDto> GetAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task<IssueClassificationSettingsDto> UpdateAsync(Guid tenantId, UpdateIssueClassificationSettingsRequest request, CancellationToken cancellationToken = default);
}
