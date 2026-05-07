using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/teams")]
public sealed class TeamsController(ITeamService teams, ITenantContext tenantContext) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<TeamDto>>> List(CancellationToken cancellationToken)
    {
        var items = await teams.ListAsync(tenantContext.TenantId, cancellationToken);
        return Ok(items);
    }

    [HttpPost]
    public async Task<ActionResult<TeamDto>> Create([FromBody] CreateTeamRequest request, CancellationToken cancellationToken)
    {
        var item = await teams.CreateAsync(tenantContext.TenantId, request, cancellationToken);
        return CreatedAtAction(nameof(List), new { id = item.Id }, item);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<TeamDto>> Update(Guid id, [FromBody] UpdateTeamRequest request, CancellationToken cancellationToken)
    {
        var item = await teams.UpdateAsync(tenantContext.TenantId, id, request, cancellationToken);
        return item is null ? NotFound() : Ok(item);
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await teams.DeleteAsync(tenantContext.TenantId, id, cancellationToken);
        return NoContent();
    }

    [HttpGet("{id:guid}/memberships")]
    public async Task<ActionResult<IReadOnlyList<TeamMembershipDto>>> ListMemberships(Guid id, [FromQuery] Guid cycleId, CancellationToken cancellationToken)
    {
        var items = await teams.ListMembershipsAsync(tenantContext.TenantId, id, cycleId, cancellationToken);
        return Ok(items);
    }

    [HttpPut("{id:guid}/memberships")]
    public async Task<ActionResult<IReadOnlyList<TeamMembershipDto>>> ReplaceMemberships(
        Guid id,
        [FromQuery] Guid cycleId,
        [FromBody] ReplaceTeamMembershipsRequest request,
        CancellationToken cancellationToken)
    {
        var items = await teams.ReplaceMembershipsAsync(tenantContext.TenantId, id, cycleId, request, cancellationToken);
        return Ok(items);
    }
}
