namespace GitInsight.Domain.Interfaces;

public interface ITenantScopedEntity
{
    Guid TenantId { get; set; }
}
