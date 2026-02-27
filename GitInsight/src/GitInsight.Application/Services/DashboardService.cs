using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Services;

public sealed class DashboardService(
    IDashboardRepository dashboards,
    IDashboardFolderRepository folders,
    IIssueRepository issues,
    IRepositoryRepository repositories,
    IGitHubProjectRepository projects) : IDashboardService
{
    public async Task<DashboardDto> CreateDashboardAsync(Guid tenantId, CreateDashboardRequest request, CancellationToken cancellationToken = default)
    {
        var repositoryIds = (request.RepositoryIds ?? [])
            .Where(x => x != Guid.Empty)
            .Distinct()
            .Select(x => x.ToString())
            .ToArray();

        var projectIds = (request.ProjectIds ?? [])
            .Where(x => x != Guid.Empty)
            .Distinct()
            .Select(x => x.ToString())
            .ToArray();

        var dashboard = new Dashboard
        {
            Id = Guid.NewGuid(),
            TenantId = tenantId,
            Name = request.Name,
            Description = request.Description,
            DashboardType = string.IsNullOrWhiteSpace(request.DashboardType) ? "Overview" : request.DashboardType,
            ChartType = string.IsNullOrWhiteSpace(request.ChartType) ? "Bar" : request.ChartType,
            IssueType = string.IsNullOrWhiteSpace(request.IssueType) ? "All" : request.IssueType,
            ShowContributors = request.ShowContributors,
            RepositoryIds = repositoryIds,
            ProjectIds = projectIds,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        };

        await dashboards.AddAsync(dashboard, cancellationToken);

        return ToDashboardDto(dashboard, []);
    }

    public async Task<DashboardDto?> UpdateDashboardAsync(Guid dashboardId, UpdateDashboardRequest request, CancellationToken cancellationToken = default)
    {
        var dashboard = await dashboards.GetByIdAsync(dashboardId, cancellationToken);
        if (dashboard is null)
        {
            return null;
        }

        dashboard.Name = request.Name;
        dashboard.Description = request.Description;
        dashboard.DashboardType = string.IsNullOrWhiteSpace(request.DashboardType) ? "Overview" : request.DashboardType;
        dashboard.ChartType = string.IsNullOrWhiteSpace(request.ChartType) ? "Bar" : request.ChartType;
        dashboard.IssueType = string.IsNullOrWhiteSpace(request.IssueType) ? "All" : request.IssueType;
        dashboard.ShowContributors = request.ShowContributors;
        dashboard.RepositoryIds = (request.RepositoryIds ?? [])
            .Where(x => x != Guid.Empty)
            .Distinct()
            .Select(x => x.ToString())
            .ToArray();
        dashboard.ProjectIds = (request.ProjectIds ?? [])
            .Where(x => x != Guid.Empty)
            .Distinct()
            .Select(x => x.ToString())
            .ToArray();
        dashboard.UpdatedAt = DateTimeOffset.UtcNow;

        await dashboards.UpdateAsync(dashboard, cancellationToken);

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
        return ToDashboardDto(dashboard, roots);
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
        return ToDashboardDto(dashboard, roots);
    }

    public async Task<IReadOnlyList<DashboardSummaryDto>> ListDashboardsAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        var results = await dashboards.ListByTenantAsync(tenantId, cancellationToken);
        return results.Select(x => new DashboardSummaryDto(
            x.Id,
            x.Name,
            x.Description,
            string.IsNullOrWhiteSpace(x.DashboardType) ? "Overview" : x.DashboardType,
            string.IsNullOrWhiteSpace(x.ChartType) ? "Bar" : x.ChartType,
            string.IsNullOrWhiteSpace(x.IssueType) ? "All" : x.IssueType,
            x.ShowContributors,
            x.RepositoryIds.Length,
            x.ProjectIds.Length,
            x.UpdatedAt)).ToList();
    }

    public async Task<DashboardDynamicMetricsDto?> GetDashboardMetricsAsync(Guid dashboardId, DateTime? from = null, DateTime? to = null, CancellationToken cancellationToken = default)
    {
        var dashboard = await dashboards.GetByIdAsync(dashboardId, cancellationToken);
        if (dashboard is null)
        {
            return null;
        }

        var selectedRepositories = dashboard.RepositoryIds
            .Select(TryParseGuid)
            .Where(x => x.HasValue)
            .Select(x => x!.Value)
            .Distinct()
            .ToHashSet();

        var selectedProjects = dashboard.ProjectIds
            .Select(TryParseGuid)
            .Where(x => x.HasValue)
            .Select(x => x!.Value)
            .Distinct()
            .ToArray();

        if (selectedProjects.Length > 0)
        {
            var projectEntities = await projects.ListByIdsAsync(dashboard.TenantId, selectedProjects, cancellationToken);
            foreach (var repositoryId in projectEntities.Where(x => x.RepositoryId.HasValue).Select(x => x.RepositoryId!.Value))
            {
                selectedRepositories.Add(repositoryId);
            }
        }

        IReadOnlyList<Guid> effectiveRepositoryIds;
        if (selectedRepositories.Count > 0)
        {
            effectiveRepositoryIds = selectedRepositories.ToArray();
        }
        else
        {
            var tenantRepositories = await repositories.ListByTenantAsync(dashboard.TenantId, cancellationToken);
            effectiveRepositoryIds = tenantRepositories.Select(x => x.Id).ToArray();
        }

        var rawIssues = await issues.ListByRepositoryIdsAsync(effectiveRepositoryIds, cancellationToken);
        var filteredIssues = dashboard.IssueType.ToLowerInvariant() switch
        {
            "open" => rawIssues.Where(x => x.State == IssueState.Open).ToList(),
            "closed" => rawIssues.Where(x => x.State == IssueState.Closed).ToList(),
            "pullrequest" => rawIssues.Where(x => x.IsPullRequest).ToList(),
            "bug" => rawIssues.Where(x => x.Labels.Any(y => y.Name.Contains("bug", StringComparison.OrdinalIgnoreCase))).ToList(),
            _ => rawIssues.ToList()
        };

        var counts = new DashboardIssueCountsDto(
            filteredIssues.Count,
            filteredIssues.Count(x => x.State == IssueState.Open),
            filteredIssues.Count(x => x.State == IssueState.Closed),
            filteredIssues.Count(x => x.IsPullRequest));

        var contributors = dashboard.ShowContributors
            ? filteredIssues
                .GroupBy(x => string.IsNullOrWhiteSpace(x.AuthorLogin) ? "unknown" : x.AuthorLogin, StringComparer.OrdinalIgnoreCase)
                .Select(x => new ContributorIssueCountDto(
                    x.Key,
                    x.Count(y => y.State == IssueState.Open),
                    x.Count(y => y.State == IssueState.Closed),
                    x.Count()))
                .OrderByDescending(x => x.TotalIssues)
                .ThenBy(x => x.Login)
                .Take(10)
                .ToList()
            : [];

        var hasCustomRange = from.HasValue || to.HasValue;
        var issueDates = filteredIssues
            .SelectMany(x => new[] { x.CreatedAt.UtcDateTime.Date, x.ClosedAt?.UtcDateTime.Date })
            .Where(x => x.HasValue)
            .Select(x => x!.Value)
            .ToList();

        var rangeEnd = hasCustomRange
            ? (to ?? DateTime.UtcNow).Date
            : (issueDates.Count > 0 ? issueDates.Max() : DateTime.UtcNow.Date);
        var rangeStart = hasCustomRange
            ? (from ?? rangeEnd.AddDays(-56)).Date
            : (issueDates.Count > 0 ? issueDates.Min() : rangeEnd.AddDays(-56));
        if (rangeStart > rangeEnd)
        {
            (rangeStart, rangeEnd) = (rangeEnd, rangeStart);
        }

        var velocity = BuildVelocity(filteredIssues, rangeStart, rangeEnd);

        return new DashboardDynamicMetricsDto(
            dashboard.Id,
            effectiveRepositoryIds.Count,
            selectedProjects.Length,
            counts,
            contributors,
            velocity);
    }

    public Task DeleteDashboardAsync(Guid dashboardId, CancellationToken cancellationToken = default)
        => dashboards.DeleteAsync(dashboardId, cancellationToken);

    private static DashboardDto ToDashboardDto(Dashboard dashboard, IReadOnlyList<DashboardFolderDto> roots)
    {
        var repositoryIds = dashboard.RepositoryIds
            .Select(TryParseGuid)
            .Where(x => x.HasValue)
            .Select(x => x!.Value)
            .ToArray();

        var projectIds = dashboard.ProjectIds
            .Select(TryParseGuid)
            .Where(x => x.HasValue)
            .Select(x => x!.Value)
            .ToArray();

        return new DashboardDto(
            dashboard.Id,
            dashboard.Name,
            dashboard.Description,
            string.IsNullOrWhiteSpace(dashboard.DashboardType) ? "Overview" : dashboard.DashboardType,
            string.IsNullOrWhiteSpace(dashboard.ChartType) ? "Bar" : dashboard.ChartType,
            string.IsNullOrWhiteSpace(dashboard.IssueType) ? "All" : dashboard.IssueType,
            dashboard.ShowContributors,
            repositoryIds,
            projectIds,
            dashboard.CreatedAt,
            dashboard.UpdatedAt,
            roots);
    }

    private static Guid? TryParseGuid(string value)
        => Guid.TryParse(value, out var result) ? result : null;

    private static IReadOnlyList<VelocityDataPoint> BuildVelocity(IReadOnlyList<Issue> issues, DateTime from, DateTime to)
    {
        var points = new List<VelocityDataPoint>();
        for (var cursor = from; cursor <= to; cursor = cursor.AddDays(7))
        {
            var windowEnd = cursor.AddDays(6);
            var opened = issues.Count(x =>
                x.CreatedAt.UtcDateTime.Date >= cursor &&
                x.CreatedAt.UtcDateTime.Date <= windowEnd);

            var closed = issues.Count(x =>
                x.ClosedAt.HasValue &&
                x.ClosedAt.Value.UtcDateTime.Date >= cursor &&
                x.ClosedAt.Value.UtcDateTime.Date <= windowEnd);

            points.Add(new VelocityDataPoint(cursor, closed, opened));
        }

        return points;
    }
}
