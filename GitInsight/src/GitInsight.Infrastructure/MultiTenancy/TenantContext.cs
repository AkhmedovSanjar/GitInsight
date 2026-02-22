using GitInsight.Domain.Interfaces;

namespace GitInsight.Infrastructure.MultiTenancy;

public sealed class TenantContext : ITenantContext
{
    public Guid TenantId { get; private set; }
    public string? TenantSlug { get; private set; }

    public void SetTenant(Guid tenantId, string? tenantSlug = null)
    {
        TenantId = tenantId;
        TenantSlug = tenantSlug;
    }
}
