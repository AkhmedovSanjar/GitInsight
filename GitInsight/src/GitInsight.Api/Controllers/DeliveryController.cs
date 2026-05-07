using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/delivery")]
public sealed class DeliveryController(IDeliveryMetricsService metrics, ITenantContext tenantContext) : ControllerBase
{
    [HttpGet("metrics")]
    public async Task<ActionResult<DeliveryMetricsDto>> GetMetrics(
        [FromQuery] string period = "current_cycle",
        [FromQuery] Guid? cycleId = null,
        [FromQuery] DateTimeOffset? from = null,
        [FromQuery] DateTimeOffset? to = null,
        [FromQuery(Name = "repos")] Guid[]? repos = null,
        [FromQuery(Name = "teams")] Guid[]? teams = null,
        CancellationToken cancellationToken = default)
    {
        var query = new DeliveryMetricsQuery(period, cycleId, from, to, repos, teams);
        var result = await metrics.GetMetricsAsync(tenantContext.TenantId, query, cancellationToken);
        return Ok(result);
    }
}
