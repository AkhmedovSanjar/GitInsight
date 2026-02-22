using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Services;

public sealed class DashboardService(IDashboardRepository dashboards, IDashboardFolderRepository folders) : IDashboardService
{
    public async Task<DashboardDto> CreateDashboardAsync(Guid tenantId, CreateDashboardRequest request, CancellationToken cancellationToken = default)
    {
        var dashboard = new Dashboard
        {
            Id = Guid.NewGuid(),
            TenantId = tenantId,
            Name = request.Name,
            Description = request.Description,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        };

        await dashboards.AddAsync(dashboard, cancellationToken);

        return new DashboardDto(dashboard.Id, dashboard.Name, dashboard.Description, dashboard.CreatedAt, dashboard.UpdatedAt, []);
    }

    public async Task<DashboardDto?> GetDashboardAsync(Guid dashboardId, CancellationToken cancellationToken = default)
    {
        var dashboard = await dashboards.GetByIdAsync(dashboardId, cancellationToken);
        if (dashboard is null)
        {
            return null;
        }

        var dashboardFolders = await folders.ListByDashboardAsync(dashboardId, cancellationToken);
        var map = dashboardFolders.ToDictionary(
            x => x.Id,
            x => new DashboardFolderDto(x.Id, x.Name, x.FolderType.ToString(), x.SortOrder, []));

        foreach (var folder in dashboardFolders.Where(x => x.ParentFolderId.HasValue && map.ContainsKey(x.ParentFolderId.Value)))
        {
            var parentId = folder.ParentFolderId!.Value;
            var parent = map[parentId];
            var children = parent.Children.ToList();
            children.Add(map[folder.Id]);
            map[parentId] = parent with { Children = children };
        }

        var roots = dashboardFolders.Where(x => x.ParentFolderId is null).Select(x => map[x.Id]).ToList();
        return new DashboardDto(dashboard.Id, dashboard.Name, dashboard.Description, dashboard.CreatedAt, dashboard.UpdatedAt, roots);
    }

    public async Task<IReadOnlyList<DashboardSummaryDto>> ListDashboardsAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        var results = await dashboards.ListByTenantAsync(tenantId, cancellationToken);
        return results.Select(x => new DashboardSummaryDto(x.Id, x.Name, x.Description, x.UpdatedAt)).ToList();
    }

    public Task DeleteDashboardAsync(Guid dashboardId, CancellationToken cancellationToken = default)
        => dashboards.DeleteAsync(dashboardId, cancellationToken);
}
