using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/subdashboards")]
public sealed class SubDashboardsController(ISubDashboardService subDashboards, ITenantContext tenantContext) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<SubDashboardDto>>> List(CancellationToken cancellationToken)
    {
        var items = await subDashboards.ListAsync(tenantContext.TenantId, cancellationToken);
        return Ok(items);
    }

    [HttpPost]
    public async Task<ActionResult<SubDashboardDto>> Create([FromBody] CreateSubDashboardRequest request, CancellationToken cancellationToken)
    {
        var item = await subDashboards.CreateAsync(tenantContext.TenantId, request, cancellationToken);
        return CreatedAtAction(nameof(List), new { id = item.Id }, item);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<SubDashboardDto>> Update(Guid id, [FromBody] UpdateSubDashboardRequest request, CancellationToken cancellationToken)
    {
        var item = await subDashboards.UpdateAsync(tenantContext.TenantId, id, request, cancellationToken);
        return item is null ? NotFound() : Ok(item);
    }

    [HttpPut("reorder")]
    public async Task<ActionResult<IReadOnlyList<SubDashboardDto>>> Reorder([FromBody] ReorderSubDashboardsRequest request, CancellationToken cancellationToken)
    {
        var items = await subDashboards.ReorderAsync(tenantContext.TenantId, request, cancellationToken);
        return Ok(items);
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        try
        {
            await subDashboards.DeleteAsync(tenantContext.TenantId, id, cancellationToken);
            return NoContent();
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }
}
