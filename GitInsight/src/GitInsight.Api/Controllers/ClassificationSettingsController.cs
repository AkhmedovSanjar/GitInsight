using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/settings/classification")]
public sealed class ClassificationSettingsController(IClassificationSettingsService settings, ITenantContext tenantContext) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IssueClassificationSettingsDto>> Get(CancellationToken cancellationToken)
    {
        var dto = await settings.GetAsync(tenantContext.TenantId, cancellationToken);
        return Ok(dto);
    }

    [HttpPut]
    public async Task<ActionResult<IssueClassificationSettingsDto>> Update([FromBody] UpdateIssueClassificationSettingsRequest request, CancellationToken cancellationToken)
    {
        var dto = await settings.UpdateAsync(tenantContext.TenantId, request, cancellationToken);
        return Ok(dto);
    }
}
