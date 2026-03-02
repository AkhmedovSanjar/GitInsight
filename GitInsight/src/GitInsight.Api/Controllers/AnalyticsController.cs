using GitInsight.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/analytics")]
public sealed class AnalyticsController(IAnalyticsService analyticsService, IAnalyticsExportService exportService) : ControllerBase
{
    [HttpGet("velocity")]
    public async Task<IActionResult> Velocity([FromQuery] Guid repositoryId, [FromQuery] DateTime from, [FromQuery] DateTime to, CancellationToken cancellationToken)
        => Ok(await analyticsService.GetVelocityAsync(repositoryId, from, to, cancellationToken));

    [HttpGet("commits-progress")]
    public async Task<IActionResult> CommitsProgress([FromQuery] Guid repositoryId, [FromQuery] DateTime from, [FromQuery] DateTime to, CancellationToken cancellationToken)
        => Ok(await analyticsService.GetCommitProgressAsync(repositoryId, from, to, cancellationToken));

    [HttpGet("lines-added-progress")]
    public async Task<IActionResult> LinesAddedProgress([FromQuery] Guid repositoryId, [FromQuery] DateTime from, [FromQuery] DateTime to, CancellationToken cancellationToken)
        => Ok(await analyticsService.GetLinesAddedProgressAsync(repositoryId, from, to, cancellationToken));

    [HttpGet("bug-density")]
    public async Task<IActionResult> BugDensity([FromQuery] Guid repositoryId, CancellationToken cancellationToken)
        => Ok(await analyticsService.GetBugDensityAsync(repositoryId, cancellationToken));

    [HttpGet("cycle-time")]
    public async Task<IActionResult> CycleTime([FromQuery] Guid repositoryId, [FromQuery] DateTime from, [FromQuery] DateTime to, CancellationToken cancellationToken)
        => Ok(await analyticsService.GetCycleTimeAsync(repositoryId, from, to, cancellationToken));

    [HttpGet("workload")]
    public async Task<IActionResult> Workload([FromQuery] Guid repositoryId, CancellationToken cancellationToken)
        => Ok(await analyticsService.GetWorkloadAsync(repositoryId, cancellationToken));

    [HttpGet("health")]
    public async Task<IActionResult> Health([FromQuery] Guid repositoryId, CancellationToken cancellationToken)
        => Ok(await analyticsService.GetHealthScoreAsync(repositoryId, cancellationToken));

    [HttpGet("dashboard/{dashboardId:guid}")]
    public async Task<IActionResult> Dashboard(Guid dashboardId, [FromQuery] DateTime from, [FromQuery] DateTime to, CancellationToken cancellationToken)
        => Ok(await analyticsService.GetDashboardMetricsAsync(dashboardId, from, to, cancellationToken));

    [HttpGet("export/{format}")]
    public async Task<IActionResult> Export(string format, [FromQuery] Guid repositoryId, [FromQuery] DateTime from, [FromQuery] DateTime to, CancellationToken cancellationToken)
    {
        var exported = await exportService.ExportRepositoryMetricsAsync(repositoryId, from, to, format, cancellationToken);
        return File(exported.Content, exported.ContentType, exported.FileName);
    }
}


