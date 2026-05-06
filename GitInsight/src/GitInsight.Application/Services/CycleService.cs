using System.Text.RegularExpressions;
using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Services;

public sealed class CycleService(ICycleRepository cycles) : ICycleService
{
    public async Task<IReadOnlyList<CycleDto>> ListAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        var items = await cycles.ListByTenantAsync(tenantId, cancellationToken);
        return items.Select(ToDto).ToList();
    }

    public async Task<CycleDto?> GetCurrentAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        var current = await cycles.GetCurrentAsync(tenantId, DateTime.UtcNow, cancellationToken);
        return current is null ? null : ToDto(current);
    }

    public async Task<CycleDto> CreateAsync(Guid tenantId, CreateCycleRequest request, CancellationToken cancellationToken = default)
    {
        var cycle = new Cycle
        {
            Id = Guid.NewGuid(),
            TenantId = tenantId,
            Name = NormalizeName(request.Name),
            CycleKey = NormalizeKey(request.CycleKey, request.Name),
            FeatureStartUtc = DateTime.SpecifyKind(request.FeatureStartUtc, DateTimeKind.Unspecified),
            FeatureEndUtc = DateTime.SpecifyKind(request.FeatureEndUtc, DateTimeKind.Unspecified),
            CooldownEndUtc = DateTime.SpecifyKind(request.CooldownEndUtc, DateTimeKind.Unspecified),
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };
        await cycles.AddAsync(cycle, cancellationToken);
        return ToDto(cycle);
    }

    public async Task<CycleDto?> UpdateAsync(Guid tenantId, Guid cycleId, UpdateCycleRequest request, CancellationToken cancellationToken = default)
    {
        var cycle = await cycles.GetByIdAsync(cycleId, cancellationToken);
        if (cycle is null || cycle.TenantId != tenantId)
        {
            return null;
        }

        cycle.Name = NormalizeName(request.Name);
        cycle.CycleKey = NormalizeKey(request.CycleKey, request.Name);
        cycle.FeatureStartUtc = DateTime.SpecifyKind(request.FeatureStartUtc, DateTimeKind.Unspecified);
        cycle.FeatureEndUtc = DateTime.SpecifyKind(request.FeatureEndUtc, DateTimeKind.Unspecified);
        cycle.CooldownEndUtc = DateTime.SpecifyKind(request.CooldownEndUtc, DateTimeKind.Unspecified);
        cycle.UpdatedAt = DateTimeOffset.UtcNow;

        await cycles.UpdateAsync(cycle, cancellationToken);
        return ToDto(cycle);
    }

    public async Task DeleteAsync(Guid tenantId, Guid cycleId, CancellationToken cancellationToken = default)
    {
        var cycle = await cycles.GetByIdAsync(cycleId, cancellationToken);
        if (cycle is null || cycle.TenantId != tenantId)
        {
            return;
        }

        await cycles.DeleteAsync(cycleId, cancellationToken);
    }

    private static CycleDto ToDto(Cycle c)
        => new(c.Id, c.Name, c.CycleKey, c.FeatureStartUtc, c.FeatureEndUtc, c.CooldownEndUtc, c.CreatedAt, c.UpdatedAt);

    private static string NormalizeName(string? value)
        => string.IsNullOrWhiteSpace(value) ? "Untitled cycle" : value.Trim();

    private static string NormalizeKey(string? candidate, string fallbackName)
    {
        var raw = string.IsNullOrWhiteSpace(candidate) ? fallbackName : candidate;
        var slug = Regex.Replace(raw.Trim().ToLowerInvariant(), @"[^a-z0-9]+", "-").Trim('-');
        return string.IsNullOrEmpty(slug) ? Guid.NewGuid().ToString("N")[..8] : slug;
    }
}
