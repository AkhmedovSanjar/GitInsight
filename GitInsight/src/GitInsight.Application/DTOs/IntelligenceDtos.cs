namespace GitInsight.Application.DTOs;

public sealed record PriorityScoreDto(Guid IssueId, string Title, double Score);
public sealed record AnomalyAlertDto(string Type, string Message, DateTimeOffset DetectedAt);
public sealed record CompletionPredictionDto(Guid MilestoneId, DateTimeOffset EstimatedCompletionDate, double Confidence);
public sealed record LabelSuggestionDto(string Label, double Confidence);
