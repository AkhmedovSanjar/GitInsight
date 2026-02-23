using GitInsight.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/intelligence")]
public sealed class IntelligenceController(IIntelligenceService intelligenceService) : ControllerBase
{
    [HttpGet("priorities/{repoId:guid}")]
    public async Task<IActionResult> Priorities(Guid repoId, CancellationToken cancellationToken)
        => Ok(await intelligenceService.GetPriorityScoresAsync(repoId, cancellationToken));

    [HttpGet("anomalies")]
    public async Task<IActionResult> Anomalies([FromQuery] Guid tenantId, [FromQuery] DateTime from, [FromQuery] DateTime to, CancellationToken cancellationToken)
        => Ok(await intelligenceService.DetectAnomaliesAsync(tenantId, from, to, cancellationToken));

    [HttpGet("predict/{milestoneId:guid}")]
    public async Task<IActionResult> Predict(Guid milestoneId, CancellationToken cancellationToken)
        => Ok(await intelligenceService.PredictCompletionAsync(milestoneId, cancellationToken));

    [HttpPost("suggest-labels")]
    public async Task<IActionResult> SuggestLabels([FromBody] SuggestLabelsRequest request, CancellationToken cancellationToken)
        => Ok(await intelligenceService.SuggestLabelsAsync(request.Title, request.Body, cancellationToken));

    public sealed record SuggestLabelsRequest(string Title, string Body);
}


