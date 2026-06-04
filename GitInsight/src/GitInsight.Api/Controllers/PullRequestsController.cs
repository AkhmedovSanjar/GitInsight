using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
public sealed class PullRequestsController(IPullRequestService pullRequestService) : ControllerBase
{
    [HttpGet("api/repositories/{repoId:guid}/pullrequests")]
    public async Task<ActionResult<IReadOnlyList<PullRequestDto>>> ListByRepository(
        Guid repoId,
        [FromQuery] bool failingOnly = false,
        [FromQuery] int skip = 0,
        [FromQuery] int take = 200,
        CancellationToken cancellationToken = default)
    {
        var items = await pullRequestService.ListByRepositoryAsync(repoId, failingOnly, skip, take, cancellationToken);
        return Ok(items);
    }

    [HttpGet("api/pullrequests/{id:guid}")]
    public async Task<ActionResult<PullRequestDetailDto>> Get(Guid id, CancellationToken cancellationToken)
    {
        var pr = await pullRequestService.GetByIdAsync(id, cancellationToken);
        if (pr is null)
        {
            return NotFound();
        }

        return Ok(pr);
    }

    [HttpGet("api/repositories/{repoId:guid}/flaky-checks")]
    public async Task<ActionResult<IReadOnlyList<FlakyCheckDto>>> ListFlakyChecks(
        Guid repoId,
        [FromQuery] int minFailingPrs = 3,
        CancellationToken cancellationToken = default)
    {
        // Guard so a misuse like minFailingPrs=0 doesn't return every failing check ever recorded.
        var threshold = Math.Max(2, minFailingPrs);
        var items = await pullRequestService.ListFlakyChecksAsync(repoId, threshold, cancellationToken);
        return Ok(items);
    }
}
