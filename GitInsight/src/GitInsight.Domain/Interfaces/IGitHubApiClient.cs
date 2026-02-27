namespace GitInsight.Domain.Interfaces;

public interface IGitHubApiClient
{
    Task<GitHubUser> GetAuthenticatedUserAsync(string token, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<GitHubRepository>> ListRepositoriesAsync(string token, int page, int perPage, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<GitHubIssue>> ListIssuesAsync(string token, string owner, string repo, DateTimeOffset? since, int page, int perPage, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<GitHubProjectV2>> ListProjectsV2Async(string token, string owner, CancellationToken cancellationToken = default);
}

public sealed record GitHubUser(long Id, string Login);
public sealed record GitHubRepository(long Id, string Name, string FullName, bool IsPrivate);
public sealed record GitHubIssue(long Id, int Number, string Title, string State, string AuthorLogin, DateTimeOffset UpdatedAt);
public sealed record GitHubProjectV2(string NodeId, string Title, string? Description, string Status);
