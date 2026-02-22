using System.Net.Http.Headers;
using System.Net.Http.Json;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Infrastructure.GitHub;

public sealed class GitHubRestClient(HttpClient httpClient) : IGitHubApiClient
{
    public Task<GitHubUser> GetAuthenticatedUserAsync(string token, CancellationToken cancellationToken = default)
        => SendAsync<UserResponse, GitHubUser>("/user", token, x => new GitHubUser(x.Id, x.Login), cancellationToken);

    public Task<IReadOnlyList<GitHubRepository>> ListRepositoriesAsync(string token, int page, int perPage, CancellationToken cancellationToken = default)
        => SendListAsync<RepositoryResponse, GitHubRepository>($"/user/repos?page={page}&per_page={perPage}", token, x => new GitHubRepository(x.Id, x.Name, x.Full_Name, x.Private), cancellationToken);

    public Task<IReadOnlyList<GitHubIssue>> ListIssuesAsync(string token, string owner, string repo, DateTimeOffset? since, CancellationToken cancellationToken = default)
    {
        var sinceQuery = since is null ? string.Empty : $"&since={Uri.EscapeDataString(since.Value.UtcDateTime.ToString("O"))}";
        return SendListAsync<IssueResponse, GitHubIssue>($"/repos/{owner}/{repo}/issues?state=all{sinceQuery}", token, x => new GitHubIssue(x.Id, x.Number, x.Title, x.State, x.User.Login, x.Updated_At), cancellationToken);
    }

    private async Task<TOut> SendAsync<TIn, TOut>(string path, string token, Func<TIn, TOut> map, CancellationToken cancellationToken)
    {
        using var request = CreateRequest(path, token);
        using var response = await httpClient.SendAsync(request, cancellationToken);
        response.EnsureSuccessStatusCode();
        var payload = await response.Content.ReadFromJsonAsync<TIn>(cancellationToken: cancellationToken)
            ?? throw new InvalidOperationException("Unexpected empty response from GitHub API.");
        return map(payload);
    }

    private async Task<IReadOnlyList<TOut>> SendListAsync<TIn, TOut>(string path, string token, Func<TIn, TOut> map, CancellationToken cancellationToken)
    {
        using var request = CreateRequest(path, token);
        using var response = await httpClient.SendAsync(request, cancellationToken);
        response.EnsureSuccessStatusCode();
        var payload = await response.Content.ReadFromJsonAsync<List<TIn>>(cancellationToken: cancellationToken) ?? [];
        return payload.Select(map).ToList();
    }

    private static HttpRequestMessage CreateRequest(string path, string token)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, path);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        request.Headers.Accept.ParseAdd("application/vnd.github+json");
        request.Headers.Add("X-GitHub-Api-Version", "2022-11-28");
        return request;
    }

    private sealed record UserResponse(long Id, string Login);
    private sealed record RepositoryResponse(long Id, string Name, string Full_Name, bool Private);
    private sealed record IssueResponse(long Id, int Number, string Title, string State, UserResponse User, DateTimeOffset Updated_At);
}
