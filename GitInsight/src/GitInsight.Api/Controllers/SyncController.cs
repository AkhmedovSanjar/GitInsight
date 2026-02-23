using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/sync")]
public sealed class SyncController(ISyncService syncService, ITenantContext tenantContext) : ControllerBase
{
    [HttpPost("trigger")]
    public async Task<ActionResult<SyncJobDto>> Trigger([FromBody] SyncTriggerRequest request, CancellationToken cancellationToken)
    {
        var result = await syncService.TriggerAsync(tenantContext.TenantId, request.ConnectionId, cancellationToken);
        return Accepted(result);
    }

    [HttpGet("jobs")]
    public async Task<ActionResult<IReadOnlyList<SyncJobDto>>> List(CancellationToken cancellationToken)
        => Ok(await syncService.ListJobsAsync(tenantContext.TenantId, cancellationToken));

    [HttpPost("jobs/{id:guid}/cancel")]
    public async Task<IActionResult> Cancel(Guid id, CancellationToken cancellationToken)
    {
        await syncService.CancelJobAsync(id, cancellationToken);
        return NoContent();
    }
}


