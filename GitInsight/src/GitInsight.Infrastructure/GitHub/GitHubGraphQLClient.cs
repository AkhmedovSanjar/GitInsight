using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace GitInsight.Infrastructure.GitHub;

public sealed class GitHubGraphQLClient(HttpClient httpClient)
{
    public Task<string> GetProjectsV2Async(string token, string owner, CancellationToken cancellationToken = default)
        => PostAsync(token, "query { viewer { login } }", cancellationToken);

    private async Task<string> PostAsync(string token, string query, CancellationToken cancellationToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, string.Empty)
        {
            Content = JsonContent.Create(new { query })
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        request.Headers.Accept.ParseAdd("application/vnd.github+json");

        using var response = await httpClient.SendAsync(request, cancellationToken);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadAsStringAsync(cancellationToken);
    }
}
