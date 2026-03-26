using GitInsight.Application.Interfaces;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/activity")]
public sealed class ActivityController(
    IAuditLogRepository auditLog,
    ITenantContext tenantContext) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List([FromQuery] int skip = 0, [FromQuery] int take = 50, CancellationToken cancellationToken = default)
    {
        var entries = await auditLog.ListByTenantAsync(tenantContext.TenantId, skip, take, cancellationToken);
        return Ok(entries.Select(e => new
        {
            e.Id,
            e.Action,
            e.EntityType,
            EntityId = e.EntityId.ToString(),
            e.PerformedBy,
            e.Timestamp,
            e.Details
        }));
    }
}

[ApiController]
[Authorize]
[Route("api/intelligence")]
public sealed class IntelligenceController(
    IIntelligenceService intelligenceService,
    ITenantContext tenantContext) : ControllerBase
{
    [HttpGet("priorities/{repoId:guid}")]
    public async Task<IActionResult> Priorities(Guid repoId, CancellationToken cancellationToken)
        => Ok(await intelligenceService.GetPriorityScoresAsync(repoId, cancellationToken));

    [HttpGet("anomalies")]
    public async Task<IActionResult> Anomalies([FromQuery] DateTime from, [FromQuery] DateTime to, [FromQuery] string? repositoryIds = null, CancellationToken cancellationToken = default)
    {
        var parsedRepositoryIds = (repositoryIds ?? string.Empty)
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(value => Guid.TryParse(value, out var id) ? id : Guid.Empty)
            .Where(id => id != Guid.Empty)
            .ToArray();

        return Ok(await intelligenceService.DetectAnomaliesAsync(
            tenantContext.TenantId,
            from,
            to,
            parsedRepositoryIds,
            cancellationToken));
    }

    [HttpGet("predict/{milestoneId:guid}")]
    public async Task<IActionResult> Predict(Guid milestoneId, CancellationToken cancellationToken)
        => Ok(await intelligenceService.PredictCompletionAsync(milestoneId, cancellationToken));

    [HttpPost("suggest-labels")]
    public async Task<IActionResult> SuggestLabels([FromBody] SuggestLabelsRequest request, CancellationToken cancellationToken)
        => Ok(await intelligenceService.SuggestLabelsAsync(request.Title, request.Body, cancellationToken));

    public sealed record SuggestLabelsRequest(string Title, string Body);
}
