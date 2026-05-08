using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Services;

public sealed class AnalyticsService(
    IRepositoryRepository repositories,
    IIssueRepository issues,
    ICommitActivityRepository commitActivities,
    IDashboardRepository dashboards,
    IIssueClassificationSettingsRepository classificationSettings) : IAnalyticsService
{
    public async Task<IReadOnlyList<VelocityDataPoint>> GetVelocityAsync(Guid repositoryId, DateTime from, DateTime to, CancellationToken cancellationToken = default)
    {
        var allIssues = await LoadIssuesAsync(repositoryId, cancellationToken);
        var start = from.Date;
        var end = to.Date;

        var points = new List<VelocityDataPoint>();
        for (var date = start; date <= end; date = date.AddDays(7))
        {
            var windowEnd = date.AddDays(6);
            var opened = allIssues.Count(x => x.CreatedAt.UtcDateTime.Date >= date && x.CreatedAt.UtcDateTime.Date <= windowEnd);
            var closed = allIssues.Count(x => x.ClosedAt.HasValue && x.ClosedAt.Value.UtcDateTime.Date >= date && x.ClosedAt.Value.UtcDateTime.Date <= windowEnd);
            points.Add(new VelocityDataPoint(date, closed, opened));
        }

        return points;
    }

    public async Task<BugDensityDto> GetBugDensityAsync(Guid repositoryId, CancellationToken cancellationToken = default)
    {
        var repository = await repositories.GetByIdAsync(repositoryId, cancellationToken)
            ?? throw new InvalidOperationException("Repository not found.");

        var allIssues = await LoadIssuesAsync(repositoryId, cancellationToken);
        var settings = await classificationSettings.GetOrCreateAsync(repository.TenantId, cancellationToken);

        var bugCount = allIssues.Count(issue => IssueWorkItemFilter.IsBug(issue, settings));
        var total = allIssues.Count;
        var ratio = total == 0 ? 0 : (double)bugCount / total;

        return new BugDensityDto(repository.FullName, bugCount, total, ratio);
    }

    public async Task<CycleTimeDto> GetCycleTimeAsync(Guid repositoryId, DateTime from, DateTime to, CancellationToken cancellationToken = default)
    {
        var repository = await repositories.GetByIdAsync(repositoryId, cancellationToken)
            ?? throw new InvalidOperationException("Repository not found.");

        var allIssues = await LoadIssuesAsync(repositoryId, cancellationToken);
        var closed = allIssues
            .Where(x => x.ClosedAt.HasValue)
            .Where(x => x.ClosedAt!.Value.UtcDateTime >= from && x.ClosedAt!.Value.UtcDateTime <= to)
            .Select(x => (x.ClosedAt!.Value - x.CreatedAt).TotalDays)
            .OrderBy(x => x)
            .ToList();

        if (closed.Count == 0)
        {
            return new CycleTimeDto(repository.FullName, 0, 0, 0);
        }

        var avg = closed.Average();
        var median = Percentile(closed, 50);
        var p90 = Percentile(closed, 90);

        return new CycleTimeDto(repository.FullName, avg, median, p90);
    }

    public async Task<IReadOnlyList<WorkloadDto>> GetWorkloadAsync(Guid repositoryId, CancellationToken cancellationToken = default)
    {
        var allIssues = await LoadIssuesAsync(repositoryId, cancellationToken);

        var grouped = new Dictionary<string, (int, int)>(StringComparer.OrdinalIgnoreCase);
        foreach (var issue in allIssues)
        {
            var assignees = issue.AssigneeLogins.Length > 0
                ? issue.AssigneeLogins
                : [string.IsNullOrWhiteSpace(issue.AuthorLogin) ? "unassigned" : issue.AuthorLogin];

            foreach (var assignee in assignees)
            {
                var current = grouped.TryGetValue(assignee, out var existing) ? existing : (0, 0);
                grouped[assignee] = issue.State == IssueState.Open
                    ? (current.Item1 + 1, current.Item2)
                    : (current.Item1, current.Item2 + 1);
            }
        }

        return grouped
            .OrderByDescending(x => x.Value.Item1)
            .ThenBy(x => x.Key)
            .Select(x => new WorkloadDto(x.Key, x.Value.Item1, x.Value.Item2))
            .ToList();
    }

    public async Task<HealthScoreDto> GetHealthScoreAsync(Guid repositoryId, CancellationToken cancellationToken = default)
    {
        var bug = await GetBugDensityAsync(repositoryId, cancellationToken);
        var cycle = await GetCycleTimeAsync(repositoryId, DateTime.UtcNow.AddDays(-90), DateTime.UtcNow, cancellationToken);
        var velocity = await GetVelocityAsync(repositoryId, DateTime.UtcNow.AddDays(-56), DateTime.UtcNow, cancellationToken);

        var throughput = velocity.Sum(x => x.IssuesClosed);

        var bugComponent = Math.Max(0, 100 - bug.Ratio * 100);
        var cycleComponent = Math.Max(0, 100 - Math.Min(100, cycle.AverageDays * 2));
        var throughputComponent = Math.Min(100, throughput * 2);

        var score = bugComponent * 0.4 + cycleComponent * 0.3 + throughputComponent * 0.3;

        var components = new Dictionary<string, double>
        {
            ["BugDensity"] = bugComponent,
            ["CycleTime"] = cycleComponent,
            ["Throughput"] = throughputComponent
        };

        return new HealthScoreDto(Math.Round(score, 2), components);
    }

    public async Task<DashboardMetricsDto> GetDashboardMetricsAsync(Guid dashboardId, DateTime from, DateTime to, CancellationToken cancellationToken = default)
    {
        var dashboard = await dashboards.GetByIdAsync(dashboardId, cancellationToken)
            ?? throw new InvalidOperationException("Dashboard not found.");

        var repos = await repositories.ListByTenantAsync(dashboard.TenantId, cancellationToken);
        if (repos.Count == 0)
        {
            return new DashboardMetricsDto(dashboardId, [], new BugDensityDto("none", 0, 0, 0), new CycleTimeDto("none", 0, 0, 0), [], new HealthScoreDto(0, new Dictionary<string, double>()));
        }

        var primaryRepo = repos[0];
        var velocity = await GetVelocityAsync(primaryRepo.Id, from, to, cancellationToken);
        var bug = await GetBugDensityAsync(primaryRepo.Id, cancellationToken);
        var cycle = await GetCycleTimeAsync(primaryRepo.Id, from, to, cancellationToken);
        var workload = await GetWorkloadAsync(primaryRepo.Id, cancellationToken);
        var health = await GetHealthScoreAsync(primaryRepo.Id, cancellationToken);

        return new DashboardMetricsDto(dashboardId, velocity, bug, cycle, workload, health);
    }

    private async Task<List<Issue>> LoadIssuesAsync(Guid repositoryId, CancellationToken cancellationToken)
    {
        const int pageSize = 500;
        var skip = 0;
        var all = new List<Issue>();

        while (true)
        {
            var page = await issues.ListByRepositoryAsync(repositoryId, skip, pageSize, cancellationToken);
            if (page.Count == 0)
            {
                break;
            }

            all.AddRange(page.Where(x => !x.IsPullRequest));
            if (page.Count < pageSize)
            {
                break;
            }

            skip += pageSize;
        }

        return all;
    }
    // Type-7 (linear interpolation) percentile, matching Excel/Numpy default.
    // Caller passes a sorted ascending list — we re-sort defensively so a
    // future caller can't quietly produce wrong percentiles (BUG 2.5).
    internal static double Percentile(IReadOnlyList<double> values, int percentile)
    {
        var ordered = values is List<double> list && IsSortedAscending(list)
            ? list
            : values.OrderBy(x => x).ToList();
        return PercentileOnSorted(ordered, percentile);
    }

    private static bool IsSortedAscending(List<double> values)
    {
        for (var i = 1; i < values.Count; i++)
        {
            if (values[i] < values[i - 1]) return false;
        }
        return true;
    }

    private static double PercentileOnSorted(IReadOnlyList<double> ordered, int percentile)
    {
        if (ordered.Count == 0)
        {
            return 0;
        }

        if (ordered.Count == 1)
        {
            return ordered[0];
        }

        var position = (percentile / 100.0) * (ordered.Count - 1);
        var left = (int)Math.Floor(position);
        var right = (int)Math.Ceiling(position);
        if (left == right)
        {
            return ordered[left];
        }

        var fraction = position - left;
        return ordered[left] + (ordered[right] - ordered[left]) * fraction;
    }

    public async Task<IReadOnlyList<CommitProgressDataPoint>> GetCommitProgressAsync(Guid repositoryId, DateTime from, DateTime to, CancellationToken cancellationToken = default)
    {
        var commits = await commitActivities.ListByRepositoryAsync(repositoryId, from, to, cancellationToken);
        return BuildCommitProgress(commits, from, to);
    }

    public async Task<IReadOnlyList<CommitProgressDataPoint>> GetLinesAddedProgressAsync(Guid repositoryId, DateTime from, DateTime to, CancellationToken cancellationToken = default)
    {
        var commits = await commitActivities.ListByRepositoryAsync(repositoryId, from, to, cancellationToken);
        return BuildCommitProgress(commits, from, to);
    }

    private static IReadOnlyList<CommitProgressDataPoint> BuildCommitProgress(IReadOnlyList<CommitActivity> commits, DateTime from, DateTime to)
    {
        var points = new List<CommitProgressDataPoint>();
        var start = from.Date;
        var end = to.Date;
        for (var day = start; day <= end; day = day.AddDays(1))
        {
            var dayEnd = day.AddDays(1);
            var dayCommits = commits.Where(x => x.CommittedAt.UtcDateTime >= day && x.CommittedAt.UtcDateTime < dayEnd).ToList();
            points.Add(new CommitProgressDataPoint(day, dayCommits.Count, dayCommits.Sum(x => x.Additions)));
        }

        return points;
    }
}

