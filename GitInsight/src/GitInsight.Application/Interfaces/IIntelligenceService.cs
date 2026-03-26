using GitInsight.Application.DTOs;

namespace GitInsight.Application.Interfaces;

public interface IIntelligenceService
{
    Task<IReadOnlyList<PriorityScoreDto>> GetPriorityScoresAsync(Guid repositoryId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AnomalyAlertDto>> DetectAnomaliesAsync(Guid tenantId, DateTime from, DateTime to, IReadOnlyCollection<Guid>? repositoryIds = null, CancellationToken cancellationToken = default);
    Task<CompletionPredictionDto> PredictCompletionAsync(Guid milestoneId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<LabelSuggestionDto>> SuggestLabelsAsync(string issueTitle, string issueBody, CancellationToken cancellationToken = default);
}
