using System.Net;
using System.Net.Http;
using System.Text;
using FluentAssertions;
using GitInsight.Infrastructure.GitHub;

namespace GitInsight.Infrastructure.Tests;

public sealed class GitHubRestClientTests
{
    [Fact]
    public async Task ListIssuesAsync_MapsNativeGitHubIssueType()
    {
        const string payload = """
            [
              {
                "id": 101,
                "number": 42,
                "title": "Checkout failure",
                "body": "Details",
                "state": "open",
                "type": "Bug",
                "user": { "login": "octocat" },
                "assignees": [],
                "labels": [
                  { "id": 201, "name": "task", "color": "cccccc", "description": null }
                ],
                "pull_request": null,
                "created_at": "2026-04-01T12:00:00Z",
                "updated_at": "2026-04-02T12:00:00Z",
                "closed_at": null,
                "milestone": null
              }
            ]
            """;

        using var httpClient = new HttpClient(new StubHandler(payload))
        {
            BaseAddress = new Uri("https://api.github.com")
        };

        var client = new GitHubRestClient(httpClient);

        var issues = await client.ListIssuesAsync("token", "benevia", "core", null, 1, 100);

        issues.Should().ContainSingle();
        issues[0].GitHubIssueType.Should().Be("Bug");
    }

    private sealed class StubHandler(string payload) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(payload, Encoding.UTF8, "application/json")
            });
    }
}
