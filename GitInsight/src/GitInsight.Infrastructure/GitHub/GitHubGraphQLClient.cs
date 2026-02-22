using System.Net.Http.Json;

namespace GitInsight.Infrastructure.GitHub;

public sealed class GitHubGraphQLClient(HttpClient httpClient)
{
    public Task<string> GetProjectsV2Async(string owner, CancellationToken cancellationToken = default)
        => PostAsync("query { viewer { login } }", cancellationToken);

    private async Task<string> PostAsync(string query, CancellationToken cancellationToken)
    {
        using var response = await httpClient.PostAsJsonAsync(string.Empty, new { query }, cancellationToken);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadAsStringAsync(cancellationToken);
    }
}
