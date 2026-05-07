using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/settings/organizations")]
public sealed class OrganizationScopeController(IOrganizationScopeService service, ITenantContext tenantContext) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<OrganizationScopeDto>> Get(CancellationToken cancellationToken)
    {
        var dto = await service.GetAsync(tenantContext.TenantId, cancellationToken);
        return Ok(dto);
    }

    [HttpPut]
    public async Task<ActionResult<OrganizationScopeDto>> Update([FromBody] UpdateOrganizationScopeRequest request, CancellationToken cancellationToken)
    {
        var dto = await service.UpdateAsync(tenantContext.TenantId, request, cancellationToken);
        return Ok(dto);
    }

    [HttpGet("available")]
    public async Task<ActionResult<IReadOnlyList<string>>> ListAvailable(CancellationToken cancellationToken)
    {
        var orgs = await service.ListAvailableAsync(tenantContext.TenantId, cancellationToken);
        return Ok(orgs);
    }
}
