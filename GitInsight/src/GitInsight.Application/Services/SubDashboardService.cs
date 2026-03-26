using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Services;

public sealed class SubDashboardService(
    ISubDashboardRepository subDashboards,
    IDashboardRepository dashboards) : ISubDashboardService
{
    private const string DefaultSubDashboardName = "General";

    public async Task<IReadOnlyList<SubDashboardDto>> ListAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        var items = await EnsureDefaultSubDashboardAsync(tenantId, cancellationToken);
        return items.Select(ToDto).ToList();
    }

    public async Task<SubDashboardDto> CreateAsync(Guid tenantId, CreateSubDashboardRequest request, CancellationToken cancellationToken = default)
    {
        await EnsureDefaultSubDashboardAsync(tenantId, cancellationToken);

        var subDashboard = new SubDashboard
        {
            Id = Guid.NewGuid(),
            TenantId = tenantId,
            Name = NormalizeName(request.Name),
            SortOrder = await subDashboards.GetNextSortOrderAsync(tenantId, cancellationToken),
            IsSystemDefault = false,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };

        await subDashboards.AddAsync(subDashboard, cancellationToken);
        return ToDto(subDashboard);
    }

    public async Task<SubDashboardDto?> UpdateAsync(Guid tenantId, Guid subDashboardId, UpdateSubDashboardRequest request, CancellationToken cancellationToken = default)
    {
        await EnsureDefaultSubDashboardAsync(tenantId, cancellationToken);

        var subDashboard = await subDashboards.GetByIdAsync(subDashboardId, cancellationToken);
        if (subDashboard is null || subDashboard.TenantId != tenantId)
        {
            return null;
        }

        if (subDashboard.IsSystemDefault)
        {
            return ToDto(subDashboard);
        }

        subDashboard.Name = NormalizeName(request.Name);
        subDashboard.UpdatedAt = DateTimeOffset.UtcNow;
        await subDashboards.UpdateAsync(subDashboard, cancellationToken);
        return ToDto(subDashboard);
    }

    public async Task DeleteAsync(Guid tenantId, Guid subDashboardId, CancellationToken cancellationToken = default)
    {
        await EnsureDefaultSubDashboardAsync(tenantId, cancellationToken);

        var subDashboard = await subDashboards.GetByIdAsync(subDashboardId, cancellationToken);
        if (subDashboard is null || subDashboard.TenantId != tenantId)
        {
            return;
        }

        if (subDashboard.IsSystemDefault)
        {
            throw new InvalidOperationException("The General subdashboard cannot be deleted.");
        }

        await subDashboards.DeleteAsync(subDashboardId, cancellationToken);
    }

    public async Task<IReadOnlyList<SubDashboardDto>> ReorderAsync(Guid tenantId, ReorderSubDashboardsRequest request, CancellationToken cancellationToken = default)
    {
        var items = await EnsureDefaultSubDashboardAsync(tenantId, cancellationToken);
        var byId = items.ToDictionary(x => x.Id);
        var nextSort = 1;

        foreach (var item in items.Where(x => x.IsSystemDefault))
        {
            item.SortOrder = 0;
            item.UpdatedAt = DateTimeOffset.UtcNow;
            await subDashboards.UpdateAsync(item, cancellationToken);
        }

        foreach (var id in request.OrderedIds.Where(byId.ContainsKey))
        {
            var item = byId[id];
            if (item.IsSystemDefault)
            {
                continue;
            }

            item.SortOrder = nextSort++;
            item.UpdatedAt = DateTimeOffset.UtcNow;
            await subDashboards.UpdateAsync(item, cancellationToken);
        }

        foreach (var item in items
            .Where(x => !x.IsSystemDefault && !request.OrderedIds.Contains(x.Id))
            .OrderBy(x => x.SortOrder)
            .ThenBy(x => x.CreatedAt))
        {
            item.SortOrder = nextSort++;
            item.UpdatedAt = DateTimeOffset.UtcNow;
            await subDashboards.UpdateAsync(item, cancellationToken);
        }

        var ordered = await subDashboards.ListByTenantAsync(tenantId, cancellationToken);
        return ordered.Select(ToDto).ToList();
    }

    private async Task<IReadOnlyList<SubDashboard>> EnsureDefaultSubDashboardAsync(Guid tenantId, CancellationToken cancellationToken)
    {
        var items = await subDashboards.ListByTenantAsync(tenantId, cancellationToken);
        if (items.Any(x => x.IsSystemDefault))
        {
            return items;
        }

        var hasDashboards = await dashboards.ListByTenantAsync(tenantId, cancellationToken: cancellationToken);
        var general = new SubDashboard
        {
            Id = Guid.NewGuid(),
            TenantId = tenantId,
            Name = DefaultSubDashboardName,
            SortOrder = 0,
            IsSystemDefault = true,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };

        await subDashboards.AddAsync(general, cancellationToken);

        foreach (var dashboard in hasDashboards.Where(x => x.SubDashboardId == Guid.Empty))
        {
            dashboard.SubDashboardId = general.Id;
            dashboard.UpdatedAt = DateTimeOffset.UtcNow;
            await dashboards.UpdateAsync(dashboard, cancellationToken);
        }

        return (await subDashboards.ListByTenantAsync(tenantId, cancellationToken)).ToList();
    }

    private static SubDashboardDto ToDto(SubDashboard item)
        => new(
            item.Id,
            item.Name,
            item.SortOrder,
            item.IsSystemDefault,
            item.CreatedAt,
            item.UpdatedAt);

    private static string NormalizeName(string? value)
        => string.IsNullOrWhiteSpace(value) ? "Untitled SubDashboard" : value.Trim();
}
