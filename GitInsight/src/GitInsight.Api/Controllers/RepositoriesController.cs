using GitInsight.Application.DTOs;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/repositories")]
public sealed class RepositoriesController(IRepositoryRepository repositories, IIssueRepository issues, ITenantContext tenantContext) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<RepositoryDto>>> List(CancellationToken cancellationToken)
    {
        var items = await repositories.ListByTenantAsync(tenantContext.TenantId, cancellationToken);
        var result = items.Select(x => new RepositoryDto(x.Id, x.GitHubId, x.Name, x.FullName, x.IsPrivate, x.StarCount, x.ForkCount, x.Language)).ToList();
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<RepositoryDto>> Get(Guid id, CancellationToken cancellationToken)
    {
        var entity = await repositories.GetByIdAsync(id, cancellationToken);
        if (entity is null)
        {
            return NotFound();
        }

        return Ok(new RepositoryDto(entity.Id, entity.GitHubId, entity.Name, entity.FullName, entity.IsPrivate, entity.StarCount, entity.ForkCount, entity.Language));
    }

    [HttpPost("{id:guid}/sync")]
    public IActionResult TriggerSync(Guid id)
        => Accepted(new { RepositoryId = id, Status = "Queued" });

    [HttpGet("{repoId:guid}/issues")]
    public async Task<ActionResult<IReadOnlyList<IssueDto>>> ListIssues(Guid repoId, [FromQuery] int skip = 0, [FromQuery] int take = 100, CancellationToken cancellationToken = default)
    {
        var entities = await issues.ListByRepositoryAsync(repoId, skip, take, cancellationToken);
        return Ok(entities.Select(x => new IssueDto(x.Id, x.Number, x.Title, x.State.ToString(), x.IsPullRequest, x.AuthorLogin, x.UpdatedAt)).ToList());
    }
}


