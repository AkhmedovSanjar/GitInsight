using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/cycle-insights")]
public sealed class CycleInsightsController(ICycleInsightsService insights, ITenantContext tenantContext) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<CycleInsightsDto>> Get(
        [FromQuery] Guid? cycleId = null,
        [FromQuery] int compareCount = 6,
        [FromQuery] string? flow = "cycle",
        [FromQuery] DateTimeOffset? flowFrom = null,
        [FromQuery] DateTimeOffset? flowTo = null,
        [FromQuery(Name = "repos")] Guid[]? repos = null,
        [FromQuery(Name = "teams")] Guid[]? teams = null,
        CancellationToken cancellationToken = default)
    {
        var query = new CycleInsightsQuery(cycleId, compareCount, flow, flowFrom, flowTo, repos, teams);
        var result = await insights.GetInsightsAsync(tenantContext.TenantId, query, cancellationToken);
        if (result is null) return NotFound(new { message = "No cycles configured. Create a cycle first." });
        return Ok(result);
    }
}
