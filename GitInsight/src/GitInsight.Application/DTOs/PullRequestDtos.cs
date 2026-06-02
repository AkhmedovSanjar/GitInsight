namespace GitInsight.Application.DTOs;

public sealed record PullRequestDto(
    Guid Id,
    int Number,
    string Title,
    Guid RepositoryId,
    string RepoFullName,
    string AuthorLogin,
    string State,
    bool IsDraft,
    string HeadSha,
    string HeadRef,
    string BaseRef,
    string? Url,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    DateTimeOffset? MergedAt,
    int FailingChecksCount,
    bool HasFailingChecks);

public sealed record CheckRunDto(
    Guid Id,
    string Name,
    string Status,
    string Conclusion,
    DateTimeOffset? StartedAt,
    DateTimeOffset? CompletedAt,
    string? DetailsUrl);

public sealed record PullRequestDetailDto(
    PullRequestDto PullRequest,
    IReadOnlyList<CheckRunDto> Checks);
