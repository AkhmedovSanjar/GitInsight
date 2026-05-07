namespace GitInsight.Application.DTOs;

public sealed record RepositoryDto(
    Guid Id,
    long GitHubId,
    string Name,
    string FullName,
    bool IsPrivate,
    int StarCount,
    int ForkCount,
    string? Language,
    int IssuesCount,
    int ProjectsCount,
    DateTimeOffset? LastSyncAt);

public sealed record IssueDto(
    Guid Id,
    int Number,
    string Title,
    string State,
    bool IsPullRequest,
    string AuthorLogin,
    DateTimeOffset UpdatedAt,
    IReadOnlyList<string> Labels,
    string IssueType,
    string? Url);
public sealed record ProjectDto(Guid Id, string GitHubNodeId, string Title, string? Description, string Status, Guid? RepositoryId, string? RepositoryFullName, int IssuesCount);
