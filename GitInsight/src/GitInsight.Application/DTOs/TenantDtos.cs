using System.ComponentModel.DataAnnotations;

namespace GitInsight.Application.DTOs;

public sealed record CreateTenantRequest(
    [property: Required, StringLength(120, MinimumLength = 1)] string Name,
    [property: Required, StringLength(60, MinimumLength = 1), RegularExpression("^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$")] string Slug);
public sealed record TenantDto(Guid Id, string Name, string Slug, bool IsActive, DateTimeOffset CreatedAt);
