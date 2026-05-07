namespace GitInsight.Domain.Entities;

public sealed class OrganizationScopeSettings
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public string[] SelectedOrganizations { get; set; } = [];
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
