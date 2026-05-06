using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Services;

public sealed class ClassificationSettingsService(IIssueClassificationSettingsRepository settings) : IClassificationSettingsService
{
    public async Task<IssueClassificationSettingsDto> GetAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        var record = await settings.GetOrCreateAsync(tenantId, cancellationToken);
        return ToDto(record);
    }

    public async Task<IssueClassificationSettingsDto> UpdateAsync(Guid tenantId, UpdateIssueClassificationSettingsRequest request, CancellationToken cancellationToken = default)
    {
        var record = await settings.GetOrCreateAsync(tenantId, cancellationToken);
        record.BugLabels = Sanitize(request.BugLabels);
        record.TaskLabels = Sanitize(request.TaskLabels);
        record.FeatureLabels = Sanitize(request.FeatureLabels);
        record.BugFallbackEnabled = request.BugFallbackEnabled;
        record.BugFallbackKeywords = Sanitize(request.BugFallbackKeywords);
        record.PriorityP0Label = SanitizeOne(request.PriorityP0Label, "p0");
        record.PriorityP1Label = SanitizeOne(request.PriorityP1Label, "p1");
        record.PriorityP2Label = SanitizeOne(request.PriorityP2Label, "p2");
        await settings.UpdateAsync(record, cancellationToken);
        return ToDto(record);
    }

    private static IssueClassificationSettingsDto ToDto(Domain.Entities.IssueClassificationSettings record)
        => new(
            record.BugLabels,
            record.TaskLabels,
            record.FeatureLabels,
            record.BugFallbackEnabled,
            record.BugFallbackKeywords,
            record.PriorityP0Label,
            record.PriorityP1Label,
            record.PriorityP2Label,
            record.UpdatedAt);

    private static string[] Sanitize(string[]? values)
        => (values ?? [])
            .Select(x => (x ?? string.Empty).Trim().ToLowerInvariant())
            .Where(x => x.Length > 0)
            .Distinct()
            .ToArray();

    private static string SanitizeOne(string? value, string fallback)
    {
        var trimmed = (value ?? string.Empty).Trim().ToLowerInvariant();
        return trimmed.Length == 0 ? fallback : trimmed;
    }
}
