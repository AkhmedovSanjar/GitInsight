namespace GitInsight.Domain.Interfaces;

public interface ITenantContext
{
    Guid TenantId { get; }
    string? TenantSlug { get; }
    void SetTenant(Guid tenantId, string? tenantSlug = null);
}
