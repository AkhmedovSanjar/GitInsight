using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/search")]
public sealed class SearchController(
    IRepositoryRepository repositories,
    IIssueRepository issues,
    IDashboardRepository dashboards,
    IGitHubProjectRepository projects,
    ITenantContext tenantContext) : ControllerBase
{
    public sealed record SearchResultItem(string Type, string Id, string Title, string? Subtitle, string? Url, string? SubDashboardId);

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<SearchResultItem>>> Search(
        [FromQuery] string q,
        [FromQuery] int limit = 20,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(q) || q.Length < 2)
            return Ok(Array.Empty<SearchResultItem>());

        var tenantId = tenantContext.TenantId;
        var term = q.Trim().ToLowerInvariant();
        var results = new List<SearchResultItem>();

        // Search repositories
        var repos = await repositories.ListByTenantAsync(tenantId, cancellationToken);
        foreach (var repo in repos.Where(r => r.FullName.Contains(term, StringComparison.OrdinalIgnoreCase)
                                             || r.Name.Contains(term, StringComparison.OrdinalIgnoreCase)).Take(5))
        {
            results.Add(new SearchResultItem("repository", repo.Id.ToString(), repo.FullName,
                $"{repo.Language ?? "Unknown"} · {repo.StarCount} stars",
                $"https://github.com/{repo.FullName}",
                null));
        }

        // Search dashboards
        var dashes = await dashboards.ListByTenantAsync(tenantId, cancellationToken: cancellationToken);
        foreach (var d in dashes.Where(d => d.Name.Contains(term, StringComparison.OrdinalIgnoreCase)
                                           || (d.Description ?? "").Contains(term, StringComparison.OrdinalIgnoreCase)).Take(5))
        {
            results.Add(new SearchResultItem("dashboard", d.Id.ToString(), d.Name,
                d.Description, null, d.SubDashboardId.ToString()));
        }

        // Search issues across all repos
        var repoIds = repos.Select(r => r.Id).ToArray();
        if (repoIds.Length > 0)
        {
            var allIssues = await issues.ListByRepositoryIdsAsync(repoIds, cancellationToken);
            foreach (var issue in allIssues.Where(i => i.Title.Contains(term, StringComparison.OrdinalIgnoreCase)
                                                      || i.AuthorLogin.Contains(term, StringComparison.OrdinalIgnoreCase)).Take(8))
            {
                var repoName = repos.FirstOrDefault(r => r.Id == issue.RepositoryId)?.FullName;
                results.Add(new SearchResultItem("issue", issue.Id.ToString(), $"#{issue.Number} {issue.Title}",
                    $"{repoName} · {issue.AuthorLogin}",
                    repoName != null ? $"https://github.com/{repoName}/issues/{issue.Number}" : null,
                    null));
            }
        }

        // Search projects
        var projs = await projects.ListByTenantAsync(tenantId, cancellationToken);
        foreach (var p in projs.Where(p => p.Title.Contains(term, StringComparison.OrdinalIgnoreCase)).Take(3))
        {
            results.Add(new SearchResultItem("project", p.Id.ToString(), p.Title,
                p.Description, null, null));
        }

        return Ok(results.Take(limit).ToList());
    }
}
