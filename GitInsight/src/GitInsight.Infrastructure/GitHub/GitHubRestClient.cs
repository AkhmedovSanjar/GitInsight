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
        => SendListAsync<RepositoryResponse, GitHubRepository>($"/user/repos?type=all&page={page}&per_page={perPage}", token, x => new GitHubRepository(x.Id, x.Name, x.Full_Name, x.Private), cancellationToken);

    public Task<IReadOnlyList<GitHubOrganization>> ListUserOrganizationsAsync(string token, int page, int perPage, CancellationToken cancellationToken = default)
        => SendListAsync<OrganizationResponse, GitHubOrganization>($"/user/orgs?page={page}&per_page={perPage}", token, x => new GitHubOrganization(x.Login), cancellationToken);

    public Task<IReadOnlyList<GitHubRepository>> ListOrganizationRepositoriesAsync(string token, string org, int page, int perPage, CancellationToken cancellationToken = default)
        => SendListAsync<RepositoryResponse, GitHubRepository>($"/orgs/{Uri.EscapeDataString(org)}/repos?type=all&page={page}&per_page={perPage}", token, x => new GitHubRepository(x.Id, x.Name, x.Full_Name, x.Private), cancellationToken);

    public Task<IReadOnlyList<GitHubIssue>> ListIssuesAsync(string token, string owner, string repo, DateTimeOffset? since, int page, int perPage, CancellationToken cancellationToken = default)
    {
        var sinceQuery = since is null ? string.Empty : $"&since={Uri.EscapeDataString(since.Value.UtcDateTime.ToString("O"))}";
        // sort=updated&direction=asc gives stable pagination under concurrent edits: an issue
        // updated mid-fetch shifts to a LATER page (which we will still fetch), not an earlier
        // one we already passed. With the default sort the same issue can shift forward and
        // disappear before we set the next watermark to max(updated_at).
        return SendListAsync<IssueResponse, GitHubIssue>(
            $"/repos/{owner}/{repo}/issues?state=all&sort=updated&direction=asc&page={page}&per_page={perPage}{sinceQuery}",
            token,
            x => new GitHubIssue(
                x.Id,
                x.Number,
                x.Title,
                x.Body,
                x.State,
                x.Type is { } typeEl
                    ? typeEl.ValueKind == JsonValueKind.String
                        ? typeEl.GetString()
                        : typeEl.ValueKind == JsonValueKind.Object && typeEl.TryGetProperty("name", out var typeNameEl)
                            ? typeNameEl.GetString()
                            : null
                    : null,
                x.User.Login,
                x.Pull_Request is not null,
                (x.Assignees ?? []).Select(a => a.Login).Where(login => !string.IsNullOrWhiteSpace(login)).Distinct(StringComparer.OrdinalIgnoreCase).ToList(),
                x.Created_At,
                x.Updated_At,
                x.Closed_At,
                (x.Labels ?? []).Select(label => new GitHubIssueLabel(label.Id, label.Name, label.Color, label.Description)).ToList(),
                x.Milestone?.Id,
                x.Milestone is { } ms
                    ? new GitHubIssueMilestone(ms.Id, ms.Title ?? string.Empty, ms.State ?? "open", ms.Due_On)
                    : null),
            cancellationToken);
    }

    public Task<IReadOnlyList<GitHubPullRequest>> ListPullRequestsAsync(string token, string owner, string repo, DateTimeOffset? since, int page, int perPage, CancellationToken cancellationToken = default)
    {
        // GitHub's /pulls endpoint has no `since` filter (issues do, pulls don't). We sort by
        // updated desc and let the caller stop paging once it sees rows older than the
        // watermark. Same direction choice as ListIssuesAsync gives stable pagination:
        // a PR updated mid-fetch shifts to the FIRST page, not past one we already passed.
        return SendListAsync<PullRequestResponse, GitHubPullRequest>(
            $"/repos/{owner}/{repo}/pulls?state=all&sort=updated&direction=desc&page={page}&per_page={perPage}",
            token,
            x => new GitHubPullRequest(
                x.Id,
                x.Number,
                x.Title,
                x.State,
                x.Draft,
                x.User?.Login ?? "unknown",
                x.Head?.Sha ?? string.Empty,
                x.Head?.Ref ?? string.Empty,
                x.Base?.Ref ?? string.Empty,
                x.Created_At,
                x.Updated_At,
                x.Closed_At,
                x.Merged_At),
            cancellationToken);
    }

    public Task<IReadOnlyList<GitHubCheckRun>> ListCheckRunsForRefAsync(string token, string owner, string repo, string @ref, int page, int perPage, CancellationToken cancellationToken = default)
    {
        // The check-runs endpoint wraps the array in { total_count, check_runs: [...] } —
        // it isn't a bare array like /pulls, so we go through SendAsync with a custom envelope.
        var path = $"/repos/{owner}/{repo}/commits/{Uri.EscapeDataString(@ref)}/check-runs?page={page}&per_page={perPage}";
        return SendAsync<CheckRunListResponse, IReadOnlyList<GitHubCheckRun>>(
            path,
            token,
            envelope => (envelope.Check_Runs ?? [])
                .Select(x => new GitHubCheckRun(
                    x.Id,
                    x.Name ?? string.Empty,
                    x.Status ?? "queued",
                    x.Conclusion,
                    x.Head_Sha ?? string.Empty,
                    x.Started_At,
                    x.Completed_At,
                    x.Details_Url))
                .ToList(),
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

    public async Task<IReadOnlyList<GitHubCommitActivity>> ListCommitActivityAsync(string token, string owner, string repo, DateTimeOffset? since, CancellationToken cancellationToken = default)
    {
        var query = """
            query($owner:String!, $name:String!, $since:GitTimestamp, $after:String) {
              repository(owner:$owner, name:$name) {
                defaultBranchRef {
                  target {
                    ... on Commit {
                      history(first:100, since:$since, after:$after) {
                        pageInfo { hasNextPage endCursor }
                        nodes {
                          oid
                          committedDate
                          additions
                          deletions
                          author {
                            user { login }
                            name
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
            """;

        var results = new List<GitHubCommitActivity>();
        string? cursor = null;

        while (true)
        {
            var requestPayload = new
            {
                query,
                variables = new
                {
                    owner,
                    name = repo,
                    since = since?.UtcDateTime.ToString("O"),
                    after = cursor
                }
            };

            using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.github.com/graphql");
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            request.Headers.Accept.ParseAdd("application/vnd.github+json");
            request.Headers.Add("X-GitHub-Api-Version", "2022-11-28");
            request.Content = JsonContent.Create(requestPayload);

            using var response = await httpClient.SendAsync(request, cancellationToken);
            response.EnsureSuccessStatusCode();

            using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
            var historyNode = GetHistoryNode(doc.RootElement);
            if (!historyNode.HasValue)
            {
                break;
            }

            var history = historyNode.Value;
            if (!history.TryGetProperty("nodes", out var nodes) || nodes.ValueKind != JsonValueKind.Array)
            {
                break;
            }

            foreach (var node in nodes.EnumerateArray())
            {
                var sha = node.TryGetProperty("oid", out var shaNode) ? shaNode.GetString() : null;
                var committed = node.TryGetProperty("committedDate", out var committedNode) ? committedNode.GetString() : null;
                if (string.IsNullOrWhiteSpace(sha) || string.IsNullOrWhiteSpace(committed) || !DateTimeOffset.TryParse(committed, out var committedAt))
                {
                    continue;
                }

                var additions = node.TryGetProperty("additions", out var additionsNode) ? additionsNode.GetInt32() : 0;
                var deletions = node.TryGetProperty("deletions", out var deletionsNode) ? deletionsNode.GetInt32() : 0;
                var authorLogin = ResolveAuthor(node);

                results.Add(new GitHubCommitActivity(sha, committedAt, additions, deletions, authorLogin));
            }

            if (!history.TryGetProperty("pageInfo", out var pageInfo) ||
                !pageInfo.TryGetProperty("hasNextPage", out var hasNextPageNode) ||
                !hasNextPageNode.GetBoolean())
            {
                break;
            }

            cursor = pageInfo.TryGetProperty("endCursor", out var endCursorNode) ? endCursorNode.GetString() : null;
            if (string.IsNullOrWhiteSpace(cursor))
            {
                break;
            }
        }

        return results;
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

    private static JsonElement? GetHistoryNode(JsonElement root)
    {
        if (!root.TryGetProperty("data", out var data) ||
            !data.TryGetProperty("repository", out var repository) ||
            repository.ValueKind == JsonValueKind.Null ||
            !repository.TryGetProperty("defaultBranchRef", out var defaultBranchRef) ||
            defaultBranchRef.ValueKind == JsonValueKind.Null ||
            !defaultBranchRef.TryGetProperty("target", out var target) ||
            target.ValueKind == JsonValueKind.Null ||
            !target.TryGetProperty("history", out var history))
        {
            return null;
        }

        return history;
    }

    private static string ResolveAuthor(JsonElement node)
    {
        if (node.TryGetProperty("author", out var authorNode))
        {
            if (authorNode.TryGetProperty("user", out var userNode) &&
                userNode.ValueKind != JsonValueKind.Null &&
                userNode.TryGetProperty("login", out var loginNode))
            {
                var login = loginNode.GetString();
                if (!string.IsNullOrWhiteSpace(login))
                {
                    return login;
                }
            }

            if (authorNode.TryGetProperty("name", out var nameNode))
            {
                var name = nameNode.GetString();
                if (!string.IsNullOrWhiteSpace(name))
                {
                    return name;
                }
            }
        }

        return "unknown";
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
    private sealed record OrganizationResponse(string Login);
    private sealed record RepositoryResponse(long Id, string Name, string Full_Name, bool Private);
    private sealed record IssueResponse(
        long Id,
        int Number,
        string Title,
        string? Body,
        string State,
        JsonElement? Type,
        UserResponse User,
        List<AssigneeResponse>? Assignees,
        List<LabelResponse>? Labels,
        JsonElement? Pull_Request,
        DateTimeOffset Created_At,
        DateTimeOffset Updated_At,
        DateTimeOffset? Closed_At,
        MilestoneResponse? Milestone);
    private sealed record AssigneeResponse(string Login);
    private sealed record LabelResponse(long Id, string Name, string Color, string? Description);
    private sealed record MilestoneResponse(long Id, string? Title, string? State, DateTimeOffset? Due_On);
    private sealed record PullRequestResponse(
        long Id,
        int Number,
        string Title,
        string State,
        bool Draft,
        UserResponse? User,
        PullRequestRefResponse? Head,
        PullRequestRefResponse? Base,
        DateTimeOffset Created_At,
        DateTimeOffset Updated_At,
        DateTimeOffset? Closed_At,
        DateTimeOffset? Merged_At);
    private sealed record PullRequestRefResponse(string? Sha, string? Ref);
    private sealed record CheckRunListResponse(int Total_Count, List<CheckRunResponse>? Check_Runs);
    private sealed record CheckRunResponse(
        long Id,
        string? Name,
        string? Status,
        string? Conclusion,
        string? Head_Sha,
        DateTimeOffset? Started_At,
        DateTimeOffset? Completed_At,
        string? Details_Url);
}
