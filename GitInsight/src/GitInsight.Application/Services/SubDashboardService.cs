using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Services;

public sealed class SubDashboardService(
    ISubDashboardRepository subDashboards,
    IDashboardRepository dashboards,
    ITenantRepository tenants) : ISubDashboardService
{
    private const string DefaultSubDashboardName = "General";
    private const string IssueMetricsSubDashboardName = "Issue Metrics";
    private static readonly string[] LegacyIssueMetricsStarterNames =
    [
        "Issues Breakdown",
        "Issue Composition",
        "Issue Velocity",
        "Bugs Alive",
        "Opened Bugs",
        "Closed Bugs",
        "Opened Tasks",
        "Closed Tasks",
    ];

    public async Task<IReadOnlyList<SubDashboardDto>> ListAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        var items = await EnsureSeededSubDashboardsAsync(tenantId, cancellationToken);
        return items.Select(ToDto).ToList();
    }

    public async Task<SubDashboardDto> CreateAsync(Guid tenantId, CreateSubDashboardRequest request, CancellationToken cancellationToken = default)
    {
        await EnsureSeededSubDashboardsAsync(tenantId, cancellationToken);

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
        await EnsureSeededSubDashboardsAsync(tenantId, cancellationToken);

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
        await EnsureSeededSubDashboardsAsync(tenantId, cancellationToken);

        var subDashboard = await subDashboards.GetByIdAsync(subDashboardId, cancellationToken);
        if (subDashboard is null || subDashboard.TenantId != tenantId)
        {
            return;
        }

        if (subDashboard.IsSystemDefault)
        {
            throw new InvalidOperationException("The General subdashboard cannot be deleted.");
        }

        var childDashboards = await dashboards.ListByTenantAsync(tenantId, subDashboardId, cancellationToken);
        foreach (var dashboard in childDashboards)
        {
            await dashboards.DeleteAsync(dashboard.Id, cancellationToken);
        }

        await subDashboards.DeleteAsync(subDashboardId, cancellationToken);
    }

    public async Task<IReadOnlyList<SubDashboardDto>> ReorderAsync(Guid tenantId, ReorderSubDashboardsRequest request, CancellationToken cancellationToken = default)
    {
        var items = await EnsureSeededSubDashboardsAsync(tenantId, cancellationToken);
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

    private async Task<IReadOnlyList<SubDashboard>> EnsureSeededSubDashboardsAsync(Guid tenantId, CancellationToken cancellationToken)
    {
        var items = (await subDashboards.ListByTenantAsync(tenantId, cancellationToken)).ToList();
        var general = items.FirstOrDefault(x => x.IsSystemDefault);
        if (general is null)
        {
            var hasDashboards = await dashboards.ListByTenantAsync(tenantId, cancellationToken: cancellationToken);
            general = new SubDashboard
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

            items = (await subDashboards.ListByTenantAsync(tenantId, cancellationToken)).ToList();
        }

        var tenant = await EnsureTenantRecordAsync(tenantId, cancellationToken);
        var existingIssueMetrics = items.FirstOrDefault(x => !x.IsSystemDefault && string.Equals(x.Name, IssueMetricsSubDashboardName, StringComparison.OrdinalIgnoreCase));

        if (existingIssueMetrics is not null)
        {
            await NormalizeIssueMetricsStarterAsync(tenantId, existingIssueMetrics.Id, cancellationToken);

            if (tenant is not null && !tenant.HasSeededIssueMetricsStarter)
            {
                tenant.HasSeededIssueMetricsStarter = true;
                await tenants.UpdateAsync(tenant, cancellationToken);
            }

            return (await subDashboards.ListByTenantAsync(tenantId, cancellationToken)).ToList();
        }

        if (tenant is not null && tenant.HasSeededIssueMetricsStarter)
        {
            return (await subDashboards.ListByTenantAsync(tenantId, cancellationToken)).ToList();
        }

        var issueMetrics = new SubDashboard
        {
            Id = Guid.NewGuid(),
            TenantId = tenantId,
            Name = IssueMetricsSubDashboardName,
            SortOrder = (items.Where(x => !x.IsSystemDefault).Select(x => (int?)x.SortOrder).Max() ?? 0) + 1,
            IsSystemDefault = false,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };

        await subDashboards.AddAsync(issueMetrics, cancellationToken);

        foreach (var starter in CreateIssueMetricDashboards(tenantId, issueMetrics.Id))
        {
            await dashboards.AddAsync(starter, cancellationToken);
        }

        if (tenant is not null)
        {
            tenant.HasSeededIssueMetricsStarter = true;
            await tenants.UpdateAsync(tenant, cancellationToken);
        }

        return (await subDashboards.ListByTenantAsync(tenantId, cancellationToken)).ToList();
    }

    private async Task<Tenant?> EnsureTenantRecordAsync(Guid tenantId, CancellationToken cancellationToken)
    {
        if (tenantId == Guid.Empty)
        {
            return null;
        }

        var tenant = await tenants.GetByIdAsync(tenantId, cancellationToken);
        if (tenant is not null)
        {
            return tenant;
        }

        tenant = new Tenant
        {
            Id = tenantId,
            Name = $"Tenant {tenantId.ToString("N")[..8]}",
            Slug = $"tenant-{tenantId:N}",
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow,
        };

        try
        {
            await tenants.AddAsync(tenant, cancellationToken);
        }
        catch (Microsoft.EntityFrameworkCore.DbUpdateException)
        {
            tenant = await tenants.GetByIdAsync(tenantId, cancellationToken);
        }

        return tenant;
    }

    private static IReadOnlyList<Dashboard> CreateIssueMetricDashboards(Guid tenantId, Guid subDashboardId)
        => [
            CreateStarterDashboard(tenantId, subDashboardId, "Backlog Pressure", "Metrics", "IssueMetric", "All", "BugTotal", "DailyChart"),
            CreateStarterDashboard(tenantId, subDashboardId, "Bug Intake", "Metrics", "IssueMetric", "All", "BugOpened", "DailyChart"),
            CreateStarterDashboard(tenantId, subDashboardId, "Task Intake", "Metrics", "IssueMetric", "All", "TaskOpened", "DailyChart"),
            CreateStarterDashboard(tenantId, subDashboardId, "Bug Resolution", "Metrics", "IssueMetric", "All", "BugClosed", "DailyChart"),
            CreateStarterDashboard(tenantId, subDashboardId, "Closure Efficiency", "Delivery", "Velocity", "All"),
            CreateStarterDashboard(tenantId, subDashboardId, "Task Throughput", "Metrics", "IssueMetric", "All", "TaskClosed", "DailyChart"),
            CreateStarterDashboard(tenantId, subDashboardId, "Open Bugs", "Quantity", "IssueMetric", "All", "BugTotal", "DailyChart"),
            CreateStarterDashboard(tenantId, subDashboardId, "Open Tasks", "Quantity", "IssueMetric", "All", "TaskTotal", "DailyChart"),
            CreateStarterDashboard(tenantId, subDashboardId, "Opened Bugs", "Quantity", "IssueMetric", "All", "BugOpened", "DailyChart"),
            CreateStarterDashboard(tenantId, subDashboardId, "Closed Bugs", "Quantity", "IssueMetric", "All", "BugClosed", "DailyChart"),
        ];

    private async Task NormalizeIssueMetricsStarterAsync(Guid tenantId, Guid subDashboardId, CancellationToken cancellationToken)
    {
        var existingDashboards = (await dashboards.ListByTenantAsync(tenantId, subDashboardId, cancellationToken)).ToList();
        if (!MatchesLegacyIssueMetricsStarter(existingDashboards))
        {
            return;
        }

        foreach (var dashboard in existingDashboards)
        {
            await dashboards.DeleteAsync(dashboard.Id, cancellationToken);
        }

        foreach (var starter in CreateIssueMetricDashboards(tenantId, subDashboardId))
        {
            await dashboards.AddAsync(starter, cancellationToken);
        }
    }

    private static bool MatchesLegacyIssueMetricsStarter(IReadOnlyCollection<Dashboard> dashboards)
    {
        if (dashboards.Count != LegacyIssueMetricsStarterNames.Length)
        {
            return false;
        }

        var names = dashboards
            .Select(x => x.Name)
            .OrderBy(x => x, StringComparer.OrdinalIgnoreCase)
            .ToArray();
        var legacyNames = LegacyIssueMetricsStarterNames
            .OrderBy(x => x, StringComparer.OrdinalIgnoreCase)
            .ToArray();

        return names.SequenceEqual(legacyNames, StringComparer.OrdinalIgnoreCase);
    }

    private static Dashboard CreateStarterDashboard(
        Guid tenantId,
        Guid subDashboardId,
        string name,
        string dashboardType,
        string chartType,
        string issueType,
        string issueMetricKey = "BugTotal",
        string issueMetricDisplayMode = "DailyChart")
        => new()
        {
            Id = Guid.NewGuid(),
            TenantId = tenantId,
            SubDashboardId = subDashboardId,
            Name = name,
            DashboardType = dashboardType,
            ChartType = chartType,
            IssueType = issueType,
            LabelFilterMode = "AllIssues",
            ShowContributors = false,
            IssueMetricKey = issueMetricKey,
            IssueMetricDisplayMode = issueMetricDisplayMode,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };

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
