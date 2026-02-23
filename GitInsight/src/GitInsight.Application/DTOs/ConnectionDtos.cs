namespace GitInsight.Application.DTOs;

public sealed record CreateConnectionRequest(string AuthType, string Token, long? GitHubUserId, string? GitHubLogin, string[]? Scopes);
public sealed record ConnectionDto(Guid Id, Guid TenantId, string AuthType, string GitHubLogin, string[] Scopes, DateTimeOffset CreatedAt, DateTimeOffset? LastSyncAt);
