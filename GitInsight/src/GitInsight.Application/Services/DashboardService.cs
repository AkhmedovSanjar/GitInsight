using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Services;

public sealed class DashboardService(
    IDashboardRepository dashboards,
    ISubDashboardRepository subDashboards,
    IDashboardFolderRepository folders,
    IIssueRepository issues,
    ICommitActivityRepository commitActivities,
    IRepositoryRepository repositories,
    IGitHubProjectRepository projects,
    IIssueClassificationSettingsRepository classificationSettings) : IDashboardService
{
    private const string DefaultSubDashboardName = "General";

    public async Task<DashboardDto> CreateDashboardAsync(Guid tenantId, CreateDashboardRequest request, CancellationToken cancellationToken = default)
    {
        var subDashboardId = await ResolveCreateSubDashboardIdAsync(tenantId, request.SubDashboardId, cancellationToken);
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
        var labelIds = (request.LabelIds ?? [])
            .Where(x => x != Guid.Empty)
            .Distinct()
            .Select(x => x.ToString())
            .ToArray();

        var dashboard = new Dashboard
        {
            Id = Guid.NewGuid(),
            TenantId = tenantId,
            SubDashboardId = subDashboardId,
            Name = request.Name,
            Description = request.Description,
            DashboardType = string.IsNullOrWhiteSpace(request.DashboardType) ? "Overview" : request.DashboardType,
            ChartType = string.IsNullOrWhiteSpace(request.ChartType) ? "Bar" : request.ChartType,
            IssueType = string.IsNullOrWhiteSpace(request.IssueType) ? "All" : request.IssueType,
            LabelFilterMode = NormalizeLabelFilterMode(request.LabelFilterMode),
            LabelIds = labelIds,
            ShowContributors = request.ShowContributors,
            RepositoryIds = repositoryIds,
            ProjectIds = projectIds,
            IssueMetricKey = NormalizeIssueMetricKey(request.IssueMetricKey),
            IssueMetricDisplayMode = NormalizeIssueMetricDisplayMode(request.IssueMetricDisplayMode),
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

        if (request.SubDashboardId.HasValue && request.SubDashboardId.Value != Guid.Empty)
        {
            var subDashboard = await subDashboards.GetByIdAsync(request.SubDashboardId.Value, cancellationToken);
            if (subDashboard is not null && subDashboard.TenantId == dashboard.TenantId)
            {
                dashboard.SubDashboardId = subDashboard.Id;
            }
        }

        dashboard.Name = request.Name;
        dashboard.Description = request.Description;
        dashboard.DashboardType = string.IsNullOrWhiteSpace(request.DashboardType) ? "Overview" : request.DashboardType;
        dashboard.ChartType = string.IsNullOrWhiteSpace(request.ChartType) ? "Bar" : request.ChartType;
        dashboard.IssueType = string.IsNullOrWhiteSpace(request.IssueType) ? "All" : request.IssueType;
        dashboard.LabelFilterMode = NormalizeLabelFilterMode(request.LabelFilterMode);
        dashboard.LabelIds = (request.LabelIds ?? [])
            .Where(x => x != Guid.Empty)
            .Distinct()
            .Select(x => x.ToString())
            .ToArray();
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
        dashboard.IssueMetricKey = NormalizeIssueMetricKey(request.IssueMetricKey);
        dashboard.IssueMetricDisplayMode = NormalizeIssueMetricDisplayMode(request.IssueMetricDisplayMode);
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

    public async Task<IReadOnlyList<DashboardSummaryDto>> ListDashboardsAsync(Guid tenantId, Guid? subDashboardId = null, CancellationToken cancellationToken = default)
    {
        var results = await dashboards.ListByTenantAsync(tenantId, subDashboardId, cancellationToken);
        return results.Select(x => new DashboardSummaryDto(
            x.Id,
            x.SubDashboardId,
            x.Name,
            x.Description,
            string.IsNullOrWhiteSpace(x.DashboardType) ? "Overview" : x.DashboardType,
            string.IsNullOrWhiteSpace(x.ChartType) ? "Bar" : x.ChartType,
            string.IsNullOrWhiteSpace(x.IssueType) ? "All" : x.IssueType,
            NormalizeLabelFilterMode(x.LabelFilterMode),
            NormalizeIssueMetricKey(x.IssueMetricKey),
            NormalizeIssueMetricDisplayMode(x.IssueMetricDisplayMode),
            x.LabelIds.Length,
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

        var (effectiveRepositoryIds, selectedProjects) = await ResolveScopeAsync(dashboard, cancellationToken);
        var settings = await classificationSettings.GetOrCreateAsync(dashboard.TenantId, cancellationToken);
        var rawIssues = await issues.ListByRepositoryIdsAsync(effectiveRepositoryIds, cancellationToken);
        var filteredIssues = ApplyDashboardIssueFilters(rawIssues, dashboard, settings);
        var filteredIssueCountItems = ApplyDashboardIssueFilters(rawIssues.Where(x => !x.IsPullRequest).ToList(), dashboard, settings);
        var filteredPullRequests = ApplyLabelFilter(IssueWorkItemFilter.ApplyIssueTypeFilter(rawIssues, "PullRequest", settings), dashboard);

        var counts = new DashboardIssueCountsDto(
            filteredIssueCountItems.Count,
            filteredIssueCountItems.Count(x => x.State == IssueState.Open),
            filteredIssueCountItems.Count(x => x.State == IssueState.Closed),
            filteredPullRequests.Count);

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
        var commitProgress = BuildCommitProgress(
            await commitActivities.ListByRepositoryIdsAsync(effectiveRepositoryIds, rangeStart, rangeEnd.AddDays(1).AddTicks(-1), cancellationToken),
            rangeStart,
            rangeEnd);
        var issueMetricSeries = string.Equals(dashboard.ChartType, "IssueMetric", StringComparison.OrdinalIgnoreCase)
            ? BuildIssueMetricSeries(filteredIssueCountItems, rangeStart, rangeEnd, NormalizeIssueMetricKey(dashboard.IssueMetricKey), settings)
            : [];
        var labelBreakdown = filteredIssues
            .SelectMany(x => x.Labels.GroupBy(y => y.Id).Select(y => y.First()))
            .Where(x => !string.IsNullOrWhiteSpace(x.Name))
            .GroupBy(x => x.Name, StringComparer.OrdinalIgnoreCase)
            .Select(x => new LabelIssueCountDto(x.First().Name, x.Count()))
            .OrderByDescending(x => x.Count)
            .ThenBy(x => x.Name)
            .Take(25)
            .ToList();
        var issueMatrix = BuildIssueMatrix(ApplyLabelFilter(rawIssues.Where(x => !x.IsPullRequest).ToList(), dashboard), DateTimeOffset.UtcNow, settings);

        return new DashboardDynamicMetricsDto(
            dashboard.Id,
            effectiveRepositoryIds.Count,
            selectedProjects.Length,
            counts,
            issueMatrix,
            contributors,
            velocity,
            labelBreakdown,
            commitProgress,
            issueMetricSeries);
    }

    public async Task<DashboardIssuesDto?> GetDashboardIssuesAsync(
        Guid dashboardId,
        string mode = "configured",
        Guid? labelId = null,
        int skip = 0,
        int take = 100,
        DateTime? from = null,
        DateTime? to = null,
        string? issueMetricKey = null,
        CancellationToken cancellationToken = default)
    {
        var dashboard = await dashboards.GetByIdAsync(dashboardId, cancellationToken);
        if (dashboard is null)
        {
            return null;
        }

        var (effectiveRepositoryIds, _) = await ResolveScopeAsync(dashboard, cancellationToken);
        var settings = await classificationSettings.GetOrCreateAsync(dashboard.TenantId, cancellationToken);
        var rawIssues = await issues.ListByRepositoryIdsAsync(effectiveRepositoryIds, cancellationToken);
        var filtered = string.Equals(mode, "all", StringComparison.OrdinalIgnoreCase)
            ? IssueWorkItemFilter.ApplyIssueTypeFilter(rawIssues, dashboard.IssueType, settings)
            : ApplyDashboardIssueFilters(rawIssues, dashboard, settings);

        if (ShouldApplyIssueMetricListFilter(dashboard, issueMetricKey))
        {
            filtered = ApplyIssueMetricListFilter(
                filtered.Where(x => !x.IsPullRequest).ToList(),
                from,
                to,
                issueMetricKey ?? dashboard.IssueMetricKey,
                settings);
        }

        if (labelId.HasValue && labelId.Value != Guid.Empty)
        {
            filtered = filtered.Where(x => x.Labels.Any(y => y.Id == labelId.Value)).ToList();
        }

        var total = filtered.Count;
        var items = filtered
            .OrderByDescending(x => x.UpdatedAt)
            .Skip(Math.Max(0, skip))
            .Take(Math.Clamp(take, 1, 500))
            .Select(x => new IssueDto(
                x.Id,
                x.Number,
                x.Title,
                x.State.ToString(),
                x.IsPullRequest,
                x.AuthorLogin,
                x.UpdatedAt,
                x.Labels.Select(y => y.Name).OrderBy(y => y).ToList(),
                IssueClassifier.ClassifyType(x, settings),
                BuildGitHubWorkItemUrl(x.Repository?.FullName, x.Number, x.IsPullRequest)))
            .ToList();

        return new DashboardIssuesDto(dashboardId, total, items);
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
        var labelIds = dashboard.LabelIds
            .Select(TryParseGuid)
            .Where(x => x.HasValue)
            .Select(x => x!.Value)
            .ToArray();

        return new DashboardDto(
            dashboard.Id,
            dashboard.SubDashboardId,
            dashboard.Name,
            dashboard.Description,
            string.IsNullOrWhiteSpace(dashboard.DashboardType) ? "Overview" : dashboard.DashboardType,
            string.IsNullOrWhiteSpace(dashboard.ChartType) ? "Bar" : dashboard.ChartType,
            string.IsNullOrWhiteSpace(dashboard.IssueType) ? "All" : dashboard.IssueType,
            NormalizeLabelFilterMode(dashboard.LabelFilterMode),
            NormalizeIssueMetricKey(dashboard.IssueMetricKey),
            NormalizeIssueMetricDisplayMode(dashboard.IssueMetricDisplayMode),
            labelIds,
            dashboard.ShowContributors,
            repositoryIds,
            projectIds,
            dashboard.CreatedAt,
            dashboard.UpdatedAt,
            roots);
    }

    private async Task<Guid> ResolveCreateSubDashboardIdAsync(Guid tenantId, Guid? requestedSubDashboardId, CancellationToken cancellationToken)
    {
        var systemDefault = await EnsureDefaultSubDashboardAsync(tenantId, cancellationToken);
        if (!requestedSubDashboardId.HasValue || requestedSubDashboardId.Value == Guid.Empty)
        {
            return systemDefault.Id;
        }

        var subDashboard = await subDashboards.GetByIdAsync(requestedSubDashboardId.Value, cancellationToken);
        return subDashboard is not null && subDashboard.TenantId == tenantId
            ? subDashboard.Id
            : systemDefault.Id;
    }

    private async Task<SubDashboard> EnsureDefaultSubDashboardAsync(Guid tenantId, CancellationToken cancellationToken)
    {
        var systemDefault = await subDashboards.GetSystemDefaultAsync(tenantId, cancellationToken);
        if (systemDefault is not null)
        {
            return systemDefault;
        }

        var subDashboard = new SubDashboard
        {
            Id = Guid.NewGuid(),
            TenantId = tenantId,
            Name = DefaultSubDashboardName,
            SortOrder = 0,
            IsSystemDefault = true,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };

        await subDashboards.AddAsync(subDashboard, cancellationToken);
        return subDashboard;
    }

    private async Task<(IReadOnlyList<Guid> RepositoryIds, Guid[] ProjectIds)> ResolveScopeAsync(Dashboard dashboard, CancellationToken cancellationToken)
    {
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

        if (selectedRepositories.Count > 0)
        {
            return (selectedRepositories.ToArray(), selectedProjects);
        }

        var tenantRepositories = await repositories.ListByTenantAsync(dashboard.TenantId, cancellationToken);
        return (tenantRepositories.Select(x => x.Id).ToArray(), selectedProjects);
    }

    private static List<Issue> ApplyDashboardIssueFilters(IReadOnlyList<Issue> source, Dashboard dashboard, IssueClassificationSettings settings)
    {
        var filtered = IssueWorkItemFilter.ApplyIssueTypeFilter(source, dashboard.IssueType, settings);
        return ApplyLabelFilter(filtered, dashboard);
    }

    private static List<Issue> ApplyLabelFilter(IReadOnlyList<Issue> source, Dashboard dashboard)
    {
        var selectedLabelIds = dashboard.LabelIds
            .Select(TryParseGuid)
            .Where(x => x.HasValue)
            .Select(x => x!.Value)
            .Distinct()
            .ToHashSet();

        if (selectedLabelIds.Count == 0)
        {
            return source.ToList();
        }

        var mode = NormalizeLabelFilterMode(dashboard.LabelFilterMode);
        if (string.Equals(mode, "OnlySelectedLabel", StringComparison.OrdinalIgnoreCase))
        {
            return source
                .Where(x => selectedLabelIds.All(id => x.Labels.Any(y => y.Id == id)))
                .ToList();
        }

        if (string.Equals(mode, "AnySelectedLabel", StringComparison.OrdinalIgnoreCase))
        {
            return source
                .Where(x => x.Labels.Any(y => selectedLabelIds.Contains(y.Id)))
                .ToList();
        }

        return source.ToList();
    }

    private static bool ShouldApplyIssueMetricListFilter(Dashboard dashboard, string? issueMetricKey)
        => string.Equals(dashboard.ChartType, "IssueMetric", StringComparison.OrdinalIgnoreCase)
            && (string.Equals(NormalizeIssueMetricDisplayMode(dashboard.IssueMetricDisplayMode), "List", StringComparison.OrdinalIgnoreCase)
                || !string.IsNullOrWhiteSpace(issueMetricKey));

    private static List<Issue> ApplyIssueMetricListFilter(
        IReadOnlyList<Issue> source,
        DateTime? from,
        DateTime? to,
        string? issueMetricKey,
        IssueClassificationSettings settings)
    {
        var metricKey = NormalizeIssueMetricKey(issueMetricKey);
        var rangeEnd = (to ?? DateTime.UtcNow).Date;
        var rangeStart = (from ?? rangeEnd.AddDays(-30)).Date;
        if (rangeStart > rangeEnd)
        {
            (rangeStart, rangeEnd) = (rangeEnd, rangeStart);
        }

        return metricKey switch
        {
            "BugOpened" or "TaskOpened" => source.Where(x =>
                    IsMatchingMetricType(x, metricKey, settings) &&
                    x.CreatedAt.UtcDateTime.Date >= rangeStart &&
                    x.CreatedAt.UtcDateTime.Date <= rangeEnd)
                .ToList(),
            "BugClosed" or "TaskClosed" => source.Where(x =>
                    IsMatchingMetricType(x, metricKey, settings) &&
                    x.ClosedAt.HasValue &&
                    x.ClosedAt.Value.UtcDateTime.Date >= rangeStart &&
                    x.ClosedAt.Value.UtcDateTime.Date <= rangeEnd)
                .ToList(),
            _ => source.Where(x =>
                    IsMatchingMetricType(x, metricKey, settings) &&
                    x.CreatedAt.UtcDateTime.Date <= rangeEnd &&
                    (!x.ClosedAt.HasValue || x.ClosedAt.Value.UtcDateTime.Date >= rangeStart))
                .ToList(),
        };
    }

    private static string NormalizeLabelFilterMode(string? value)
    {
        if (string.Equals(value, "AnySelectedLabel", StringComparison.OrdinalIgnoreCase))
        {
            return "AnySelectedLabel";
        }

        if (string.Equals(value, "OnlySelectedLabel", StringComparison.OrdinalIgnoreCase))
        {
            return "OnlySelectedLabel";
        }

        if (string.Equals(value, "AllLabels", StringComparison.OrdinalIgnoreCase))
        {
            return "AllLabels";
        }

        return "AllIssues";
    }

    private static string NormalizeIssueMetricKey(string? value)
    {
        if (string.Equals(value, "BugOpened", StringComparison.OrdinalIgnoreCase))
        {
            return "BugOpened";
        }

        if (string.Equals(value, "BugClosed", StringComparison.OrdinalIgnoreCase))
        {
            return "BugClosed";
        }

        if (string.Equals(value, "TaskTotal", StringComparison.OrdinalIgnoreCase))
        {
            return "TaskTotal";
        }

        if (string.Equals(value, "TaskOpened", StringComparison.OrdinalIgnoreCase))
        {
            return "TaskOpened";
        }

        if (string.Equals(value, "TaskClosed", StringComparison.OrdinalIgnoreCase))
        {
            return "TaskClosed";
        }

        return "BugTotal";
    }

    private static string NormalizeIssueMetricDisplayMode(string? value)
        => string.Equals(value, "List", StringComparison.OrdinalIgnoreCase)
            ? "List"
            : "DailyChart";

    private static string? BuildGitHubWorkItemUrl(string? fullName, int number, bool isPullRequest)
        => string.IsNullOrWhiteSpace(fullName)
            ? null
            : $"https://github.com/{fullName}/{(isPullRequest ? "pull" : "issues")}/{number}";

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

    private static IReadOnlyList<CommitProgressDataPoint> BuildCommitProgress(IReadOnlyList<CommitActivity> commits, DateTime from, DateTime to)
    {
        var points = new List<CommitProgressDataPoint>();
        for (var cursor = from; cursor <= to; cursor = cursor.AddDays(1))
        {
            var dayEnd = cursor.AddDays(1);
            var dayCommits = commits.Where(x =>
                x.CommittedAt.UtcDateTime >= cursor &&
                x.CommittedAt.UtcDateTime < dayEnd).ToList();

            points.Add(new CommitProgressDataPoint(
                cursor,
                dayCommits.Count,
                dayCommits.Sum(x => x.Additions)));
        }

        return points;
    }

    private static IReadOnlyList<IssueMetricPointDto> BuildIssueMetricSeries(
        IReadOnlyList<Issue> source,
        DateTime from,
        DateTime to,
        string metricKey,
        IssueClassificationSettings settings)
    {
        var points = new List<IssueMetricPointDto>();
        for (var cursor = from.Date; cursor <= to.Date; cursor = cursor.AddDays(1))
        {
            points.Add(new IssueMetricPointDto(cursor, source.Count(x => MatchesIssueMetricOnDate(x, metricKey, cursor, settings))));
        }

        return points;
    }

    private static bool MatchesIssueMetricOnDate(Issue issue, string metricKey, DateTime date, IssueClassificationSettings settings)
        => metricKey switch
        {
            "BugOpened" or "TaskOpened" => IsMatchingMetricType(issue, metricKey, settings) && issue.CreatedAt.UtcDateTime.Date == date,
            "BugClosed" or "TaskClosed" => IsMatchingMetricType(issue, metricKey, settings) && issue.ClosedAt.HasValue && issue.ClosedAt.Value.UtcDateTime.Date == date,
            _ => IsMatchingMetricType(issue, metricKey, settings)
                && issue.CreatedAt.UtcDateTime.Date <= date
                && (!issue.ClosedAt.HasValue || issue.ClosedAt.Value.UtcDateTime.Date >= date),
        };

    private static bool IsMatchingMetricType(Issue issue, string metricKey, IssueClassificationSettings settings)
        => metricKey.StartsWith("Bug", StringComparison.OrdinalIgnoreCase)
            ? IssueWorkItemFilter.IsBug(issue, settings)
            : IssueWorkItemFilter.IsTask(issue, settings);

    private static IReadOnlyList<DashboardIssueMatrixPeriodDto> BuildIssueMatrix(IReadOnlyList<Issue> issues, DateTimeOffset now, IssueClassificationSettings settings)
    {
        var periods = new (string Key, string Label, int Days)[]
        {
            ("2w", "2 Weeks", 14),
            ("1m", "1 Month", 30),
            ("3m", "3 Months", 90),
        };

        return periods
            .Select(period =>
            {
                var periodStart = now.AddDays(-(period.Days - 1));
                var periodEnd = now;
                var bugOpenCount = 0;
                var bugClosedCount = 0;
                var taskOpenCount = 0;
                var taskClosedCount = 0;

                foreach (var issue in issues)
                {
                    var isBug = IssueWorkItemFilter.IsBug(issue, settings);
                    var isTask = IssueWorkItemFilter.IsTask(issue, settings);

                    if (isBug)
                    {
                        if (issue.CreatedAt >= periodStart && issue.CreatedAt <= periodEnd)
                        {
                            bugOpenCount++;
                        }

                        if (issue.ClosedAt.HasValue && issue.ClosedAt.Value >= periodStart && issue.ClosedAt.Value <= periodEnd)
                        {
                            bugClosedCount++;
                        }

                        continue;
                    }

                    if (isTask)
                    {
                        if (issue.CreatedAt >= periodStart && issue.CreatedAt <= periodEnd)
                        {
                            taskOpenCount++;
                        }

                        if (issue.ClosedAt.HasValue && issue.ClosedAt.Value >= periodStart && issue.ClosedAt.Value <= periodEnd)
                        {
                            taskClosedCount++;
                        }
                    }
                }

                var openTotal = bugOpenCount + taskOpenCount;
                var closedTotal = bugClosedCount + taskClosedCount;
                var bugOpenPercentage = openTotal == 0 ? 0 : (double)bugOpenCount / openTotal;
                var taskOpenPercentage = openTotal == 0 ? 0 : (double)taskOpenCount / openTotal;
                var bugClosedPercentage = closedTotal == 0 ? 0 : (double)bugClosedCount / closedTotal;
                var taskClosedPercentage = closedTotal == 0 ? 0 : (double)taskClosedCount / closedTotal;

                return new DashboardIssueMatrixPeriodDto(
                    period.Key,
                    period.Label,
                    bugOpenCount,
                    bugClosedCount,
                    taskOpenCount,
                    taskClosedCount,
                    openTotal,
                    closedTotal,
                    bugOpenPercentage,
                    taskOpenPercentage,
                    bugClosedPercentage,
                    taskClosedPercentage);
            })
            .ToList();
    }
}
