using GitInsight.Domain.Interfaces;
using System.Net.Http.Json;

namespace GitInsight.Infrastructure.GitHub;

public sealed class GitHubRestClient(HttpClient httpClient) : IGitHubApiClient
{
    public async Task<GitHubUser> GetAuthenticatedUserAsync(CancellationToken cancellationToken = default)
    {
        var payload = await httpClient.GetFromJsonAsync<UserResponse>("/user", cancellationToken)
            ?? throw new InvalidOperationException("Unable to read authenticated user from GitHub response.");

        return new GitHubUser(payload.Id, payload.Login);
    }

    public async Task<IReadOnlyList<GitHubRepository>> ListRepositoriesAsync(int page, int perPage, CancellationToken cancellationToken = default)
    {
        var payload = await httpClient.GetFromJsonAsync<List<RepositoryResponse>>($"/user/repos?page={page}&per_page={perPage}", cancellationToken)
            ?? [];

        return payload.Select(x => new GitHubRepository(x.Id, x.Name, x.Full_Name, x.Private)).ToList();
    }

    public async Task<IReadOnlyList<GitHubIssue>> ListIssuesAsync(string owner, string repo, DateTimeOffset? since, CancellationToken cancellationToken = default)
    {
        var sinceQuery = since is null ? string.Empty : $"&since={Uri.EscapeDataString(since.Value.UtcDateTime.ToString("O"))}";
        var payload = await httpClient.GetFromJsonAsync<List<IssueResponse>>($"/repos/{owner}/{repo}/issues?state=all{sinceQuery}", cancellationToken)
            ?? [];

        return payload.Select(x => new GitHubIssue(x.Id, x.Number, x.Title, x.State, x.User.Login, x.Updated_At)).ToList();
    }

    private sealed record UserResponse(long Id, string Login);
    private sealed record RepositoryResponse(long Id, string Name, string Full_Name, bool Private);
    private sealed record IssueResponse(long Id, int Number, string Title, string State, UserResponse User, DateTimeOffset Updated_At);
}
