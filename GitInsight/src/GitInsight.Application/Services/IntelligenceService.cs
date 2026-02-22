using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;

namespace GitInsight.Application.Services;

public sealed class IntelligenceService : IIntelligenceService
{
    public Task<IReadOnlyList<PriorityScoreDto>> GetPriorityScoresAsync(Guid repositoryId, CancellationToken cancellationToken = default)
        => Task.FromResult<IReadOnlyList<PriorityScoreDto>>([]);

    public Task<IReadOnlyList<AnomalyAlertDto>> DetectAnomaliesAsync(Guid tenantId, DateTime from, DateTime to, CancellationToken cancellationToken = default)
        => Task.FromResult<IReadOnlyList<AnomalyAlertDto>>([]);

    public Task<CompletionPredictionDto> PredictCompletionAsync(Guid milestoneId, CancellationToken cancellationToken = default)
        => Task.FromResult(new CompletionPredictionDto(milestoneId, DateTimeOffset.UtcNow.AddDays(14), 0.2));

    public Task<IReadOnlyList<LabelSuggestionDto>> SuggestLabelsAsync(string issueTitle, string issueBody, CancellationToken cancellationToken = default)
        => Task.FromResult<IReadOnlyList<LabelSuggestionDto>>([]);
}
