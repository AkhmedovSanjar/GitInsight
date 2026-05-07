using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/cycles")]
public sealed class CyclesController(ICycleService cycles, ITenantContext tenantContext) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<CycleDto>>> List(CancellationToken cancellationToken)
    {
        var items = await cycles.ListAsync(tenantContext.TenantId, cancellationToken);
        return Ok(items);
    }

    [HttpGet("current")]
    public async Task<ActionResult<CycleDto>> Current(CancellationToken cancellationToken)
    {
        var current = await cycles.GetCurrentAsync(tenantContext.TenantId, cancellationToken);
        return current is null ? NotFound() : Ok(current);
    }

    [HttpPost]
    public async Task<ActionResult<CycleDto>> Create([FromBody] CreateCycleRequest request, CancellationToken cancellationToken)
    {
        var item = await cycles.CreateAsync(tenantContext.TenantId, request, cancellationToken);
        return CreatedAtAction(nameof(List), new { id = item.Id }, item);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<CycleDto>> Update(Guid id, [FromBody] UpdateCycleRequest request, CancellationToken cancellationToken)
    {
        var item = await cycles.UpdateAsync(tenantContext.TenantId, id, request, cancellationToken);
        return item is null ? NotFound() : Ok(item);
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await cycles.DeleteAsync(tenantContext.TenantId, id, cancellationToken);
        return NoContent();
    }
}
