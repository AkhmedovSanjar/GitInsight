namespace GitInsight.Application.DTOs;

public sealed record CreateTenantRequest(string Name, string Slug);
public sealed record TenantDto(Guid Id, string Name, string Slug, bool IsActive, DateTimeOffset CreatedAt);
