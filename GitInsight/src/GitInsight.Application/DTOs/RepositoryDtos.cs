namespace GitInsight.Application.DTOs;

public sealed record RepositoryDto(Guid Id, long GitHubId, string Name, string FullName, bool IsPrivate, int StarCount, int ForkCount, string? Language);
public sealed record IssueDto(Guid Id, int Number, string Title, string State, bool IsPullRequest, string AuthorLogin, DateTimeOffset UpdatedAt);
