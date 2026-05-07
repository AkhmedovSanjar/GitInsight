using GitInsight.Application.DTOs;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize(Roles = "Admin")]
[Route("api/tenants")]
public sealed class TenantsController(ITenantRepository tenants, ITenantContext tenantContext) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<TenantDto>> Create([FromBody] CreateTenantRequest request, CancellationToken cancellationToken)
    {
        var tenant = new Tenant
        {
            Id = Guid.NewGuid(),
            Name = request.Name,
            Slug = request.Slug,
            CreatedAt = DateTimeOffset.UtcNow,
            IsActive = true
        };

        await tenants.AddAsync(tenant, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = tenant.Id }, new TenantDto(tenant.Id, tenant.Name, tenant.Slug, tenant.IsActive, tenant.CreatedAt));
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<TenantDto>> GetById(Guid id, CancellationToken cancellationToken)
    {
        // Tenant has no global query filter (platform admins enumerate all),
        // so we must explicitly check that this tenant admin is asking for
        // their own tenant. Platform admins (Guid.Empty context) see anything.
        var callerTenant = tenantContext.TenantId;
        if (callerTenant != Guid.Empty && callerTenant != id)
        {
            return Forbid();
        }

        var tenant = await tenants.GetByIdAsync(id, cancellationToken);
        if (tenant is null)
        {
            return NotFound();
        }

        return Ok(new TenantDto(tenant.Id, tenant.Name, tenant.Slug, tenant.IsActive, tenant.CreatedAt));
    }
}


