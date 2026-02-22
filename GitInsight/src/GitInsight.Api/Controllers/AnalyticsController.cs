using GitInsight.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Route("api/analytics")]
public sealed class AnalyticsController(IAnalyticsService analyticsService) : ControllerBase
{
    [HttpGet("velocity")]
    public async Task<IActionResult> Velocity([FromQuery] Guid repositoryId, [FromQuery] DateTime from, [FromQuery] DateTime to, CancellationToken cancellationToken)
        => Ok(await analyticsService.GetVelocityAsync(repositoryId, from, to, cancellationToken));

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
}
