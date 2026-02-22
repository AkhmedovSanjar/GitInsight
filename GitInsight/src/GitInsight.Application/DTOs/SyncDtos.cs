namespace GitInsight.Application.DTOs;

public sealed record SyncTriggerRequest(Guid ConnectionId);
public sealed record SyncJobDto(Guid Id, string Status, DateTimeOffset? StartedAt, DateTimeOffset? CompletedAt, int ItemsSynced, string? ErrorMessage);
