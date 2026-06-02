namespace GitInsight.Domain.Interfaces;

public interface IGitHubApiClient
{
    Task<GitHubUser> GetAuthenticatedUserAsync(string token, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<GitHubRepository>> ListRepositoriesAsync(string token, int page, int perPage, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<GitHubOrganization>> ListUserOrganizationsAsync(string token, int page, int perPage, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<GitHubRepository>> ListOrganizationRepositoriesAsync(string token, string org, int page, int perPage, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<GitHubIssue>> ListIssuesAsync(string token, string owner, string repo, DateTimeOffset? since, int page, int perPage, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<GitHubProjectV2>> ListProjectsV2Async(string token, string owner, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<GitHubCommitActivity>> ListCommitActivityAsync(string token, string owner, string repo, DateTimeOffset? since, CancellationToken cancellationToken = default);
}

public sealed record GitHubUser(long Id, string Login);
public sealed record GitHubRepository(long Id, string Name, string FullName, bool IsPrivate);
public sealed record GitHubIssue(
    long Id,
    int Number,
    string Title,
    string? Body,
    string State,
    string? GitHubIssueType,
    string AuthorLogin,
    bool IsPullRequest,
    IReadOnlyList<string> AssigneeLogins,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    DateTimeOffset? ClosedAt,
    IReadOnlyList<GitHubIssueLabel> Labels,
    long? MilestoneGitHubId,
    GitHubIssueMilestone? Milestone);
public sealed record GitHubIssueLabel(long Id, string Name, string Color, string? Description);
public sealed record GitHubIssueMilestone(long Id, string Title, string State, DateTimeOffset? DueOn);
public sealed record GitHubProjectV2(string NodeId, string Title, string? Description, string Status);
public sealed record GitHubOrganization(string Login);
public sealed record GitHubCommitActivity(string Sha, DateTimeOffset CommittedAt, int Additions, int Deletions, string AuthorLogin);
