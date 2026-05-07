using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/dashboards")]
public sealed class DashboardsController(IDashboardService dashboards, ITenantContext tenantContext) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<DashboardDto>> Create([FromBody] CreateDashboardRequest request, CancellationToken cancellationToken)
    {
        var dto = await dashboards.CreateDashboardAsync(tenantContext.TenantId, request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = dto.Id }, dto);
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<DashboardSummaryDto>>> List([FromQuery] Guid? subDashboardId, CancellationToken cancellationToken)
    {
        var items = await dashboards.ListDashboardsAsync(tenantContext.TenantId, subDashboardId, cancellationToken);
        return Ok(items);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<DashboardDto>> GetById(Guid id, CancellationToken cancellationToken)
    {
        var dto = await dashboards.GetDashboardAsync(id, cancellationToken);
        return dto is null ? NotFound() : Ok(dto);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<DashboardDto>> Update(Guid id, [FromBody] UpdateDashboardRequest request, CancellationToken cancellationToken)
    {
        var dto = await dashboards.UpdateDashboardAsync(id, request, cancellationToken);
        return dto is null ? NotFound() : Ok(dto);
    }

    [HttpGet("{id:guid}/metrics")]
    public async Task<ActionResult<DashboardDynamicMetricsDto>> GetMetrics(Guid id, [FromQuery] DateTime? from, [FromQuery] DateTime? to, CancellationToken cancellationToken)
    {
        var dto = await dashboards.GetDashboardMetricsAsync(id, from, to, cancellationToken);
        return dto is null ? NotFound() : Ok(dto);
    }

    [HttpGet("{id:guid}/issues")]
    public async Task<ActionResult<DashboardIssuesDto>> GetIssues(
        Guid id,
        [FromQuery] string mode = "configured",
        [FromQuery] Guid? labelId = null,
        [FromQuery] int skip = 0,
        [FromQuery] int take = 100,
        [FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null,
        [FromQuery] string? issueMetricKey = null,
        CancellationToken cancellationToken = default)
    {
        var dto = await dashboards.GetDashboardIssuesAsync(id, mode, labelId, skip, take, from, to, issueMetricKey, cancellationToken);
        return dto is null ? NotFound() : Ok(dto);
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await dashboards.DeleteDashboardAsync(id, cancellationToken);
        return NoContent();
    }
}


