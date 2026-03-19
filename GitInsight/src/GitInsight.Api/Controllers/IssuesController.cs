using GitInsight.Application.DTOs;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/issues")]
public sealed class IssuesController(IIssueRepository issues) : ControllerBase
{
    [HttpGet("{id:guid}")]
    public async Task<ActionResult<IssueDto>> Get(Guid id, CancellationToken cancellationToken)
    {
        var issue = await issues.GetByIdAsync(id, cancellationToken);
        if (issue is null)
        {
            return NotFound();
        }

        return Ok(new IssueDto(
            issue.Id,
            issue.Number,
            issue.Title,
            issue.State.ToString(),
            issue.IsPullRequest,
            issue.AuthorLogin,
            issue.UpdatedAt,
            issue.Labels.Select(x => x.Name).OrderBy(x => x).ToList(),
            BuildGitHubWorkItemUrl(issue.Repository?.FullName, issue.Number, issue.IsPullRequest)));
    }

    private static string? BuildGitHubWorkItemUrl(string? fullName, int number, bool isPullRequest)
        => string.IsNullOrWhiteSpace(fullName)
            ? null
            : $"https://github.com/{fullName}/{(isPullRequest ? "pull" : "issues")}/{number}";
}


