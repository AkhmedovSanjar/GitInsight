using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Infrastructure.GitHub;

public sealed class GitHubRestClient(HttpClient httpClient) : IGitHubApiClient
{
    public Task<GitHubUser> GetAuthenticatedUserAsync(string token, CancellationToken cancellationToken = default)
        => SendAsync<UserResponse, GitHubUser>("/user", token, x => new GitHubUser(x.Id, x.Login), cancellationToken);

    public Task<IReadOnlyList<GitHubRepository>> ListRepositoriesAsync(string token, int page, int perPage, CancellationToken cancellationToken = default)
        => SendListAsync<RepositoryResponse, GitHubRepository>($"/user/repos?page={page}&per_page={perPage}", token, x => new GitHubRepository(x.Id, x.Name, x.Full_Name, x.Private), cancellationToken);

    public Task<IReadOnlyList<GitHubIssue>> ListIssuesAsync(string token, string owner, string repo, DateTimeOffset? since, int page, int perPage, CancellationToken cancellationToken = default)
    {
        var sinceQuery = since is null ? string.Empty : $"&since={Uri.EscapeDataString(since.Value.UtcDateTime.ToString("O"))}";
        return SendListAsync<IssueResponse, GitHubIssue>(
            $"/repos/{owner}/{repo}/issues?state=all&page={page}&per_page={perPage}{sinceQuery}",
            token,
            x => new GitHubIssue(
                x.Id,
                x.Number,
                x.Title,
                x.Body,
                x.State,
                x.User.Login,
                x.Pull_Request is not null,
                (x.Assignees ?? []).Select(a => a.Login).Where(login => !string.IsNullOrWhiteSpace(login)).Distinct(StringComparer.OrdinalIgnoreCase).ToList(),
                x.Created_At,
                x.Updated_At,
                x.Closed_At,
                (x.Labels ?? []).Select(label => new GitHubIssueLabel(label.Id, label.Name, label.Color, label.Description)).ToList()),
            cancellationToken);
    }

    public async Task<IReadOnlyList<GitHubProjectV2>> ListProjectsV2Async(string token, string owner, CancellationToken cancellationToken = default)
    {
        var query = "query($owner:String!){ user(login:$owner){ projectsV2(first:50){ nodes{ id title shortDescription items(first:1){ nodes{ fieldValues(first:10){ nodes{ ... on ProjectV2ItemFieldSingleSelectValue { name } } } } } } } } organization(login:$owner){ projectsV2(first:50){ nodes{ id title shortDescription items(first:1){ nodes{ fieldValues(first:10){ nodes{ ... on ProjectV2ItemFieldSingleSelectValue { name } } } } } } } } }";
        var requestPayload = new
        {
            query,
            variables = new { owner }
        };

        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.github.com/graphql");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        request.Headers.Accept.ParseAdd("application/vnd.github+json");
        request.Headers.Add("X-GitHub-Api-Version", "2022-11-28");
        request.Content = JsonContent.Create(requestPayload);

        using var response = await httpClient.SendAsync(request, cancellationToken);
        response.EnsureSuccessStatusCode();

        using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
        var result = new List<GitHubProjectV2>();

        ExtractProjects(doc.RootElement, "user", result);
        ExtractProjects(doc.RootElement, "organization", result);

        return result;
    }

    private static void ExtractProjects(JsonElement root, string ownerKind, List<GitHubProjectV2> result)
    {
        if (!root.TryGetProperty("data", out var data) ||
            !data.TryGetProperty(ownerKind, out var ownerNode) ||
            ownerNode.ValueKind == JsonValueKind.Null ||
            !ownerNode.TryGetProperty("projectsV2", out var projectsNode) ||
            !projectsNode.TryGetProperty("nodes", out var nodes) ||
            nodes.ValueKind != JsonValueKind.Array)
        {
            return;
        }

        foreach (var node in nodes.EnumerateArray())
        {
            var id = node.TryGetProperty("id", out var idProp) ? idProp.GetString() : null;
            var title = node.TryGetProperty("title", out var titleProp) ? titleProp.GetString() : null;
            var description = node.TryGetProperty("shortDescription", out var descProp) ? descProp.GetString() : null;

            if (string.IsNullOrWhiteSpace(id) || string.IsNullOrWhiteSpace(title))
            {
                continue;
            }

            result.Add(new GitHubProjectV2(id, title, description, "active"));
        }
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
    private sealed record IssueResponse(
        long Id,
        int Number,
        string Title,
        string? Body,
        string State,
        UserResponse User,
        List<AssigneeResponse>? Assignees,
        List<LabelResponse>? Labels,
        JsonElement? Pull_Request,
        DateTimeOffset Created_At,
        DateTimeOffset Updated_At,
        DateTimeOffset? Closed_At);
    private sealed record AssigneeResponse(string Login);
    private sealed record LabelResponse(long Id, string Name, string Color, string? Description);
}
