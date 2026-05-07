using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Application.Services.Internal;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Services;

public sealed class DeliveryMetricsService(
    ICycleRepository cycles,
    ITeamRepository teams,
    ITeamMembershipRepository memberships,
    IRepositoryRepository repositories,
    IIssueRepository issues,
    IIssueClassificationSettingsRepository classificationSettings) : IDeliveryMetricsService
{
    public async Task<DeliveryMetricsDto> GetMetricsAsync(Guid tenantId, DeliveryMetricsQuery query, CancellationToken cancellationToken = default)
    {
        var settings = await classificationSettings.GetOrCreateAsync(tenantId, cancellationToken);

        var allCycles = await cycles.ListByTenantAsync(tenantId, cancellationToken);
        var period = await ResolvePeriodAsync(tenantId, query, allCycles, cancellationToken);
        var membershipCycle = period.CycleId is { } id
            ? allCycles.FirstOrDefault(x => x.Id == id)
            : allCycles.FirstOrDefault(x => x.FeatureStartUtc <= period.End.UtcDateTime && period.End.UtcDateTime <= x.CooldownEndUtc)
              ?? allCycles.FirstOrDefault();

        var allRepos = await repositories.ListByTenantAsync(tenantId, cancellationToken);
        var requestedRepoIds = query.RepositoryIds is { Length: > 0 }
            ? new HashSet<Guid>(query.RepositoryIds)
            : null;
        var scopedRepos = requestedRepoIds is null
            ? allRepos
            : allRepos.Where(r => requestedRepoIds.Contains(r.Id)).ToList();
        var scopedRepoIds = scopedRepos.Select(r => r.Id).ToList();

        var allTeams = await teams.ListByTenantAsync(tenantId, cancellationToken);
        var requestedTeamIds = query.TeamIds is { Length: > 0 }
            ? new HashSet<Guid>(query.TeamIds)
            : null;

        var loginToTeamId = membershipCycle is null
            ? new Dictionary<string, Guid>(StringComparer.OrdinalIgnoreCase)
            : (await memberships.ListByTenantAndCycleAsync(tenantId, membershipCycle.Id, cancellationToken))
                .GroupBy(m => m.GitHubLogin, StringComparer.OrdinalIgnoreCase)
                .ToDictionary(g => g.Key, g => g.First().TeamId, StringComparer.OrdinalIgnoreCase);

        var allIssues = scopedRepoIds.Count == 0
            ? Array.Empty<Issue>()
            : (await issues.ListByRepositoryIdsAsync(scopedRepoIds, cancellationToken))
                .Where(i => !i.IsPullRequest)
                .ToArray();

        var teamFilteredIssues = requestedTeamIds is null
            ? allIssues
            : allIssues.Where(i =>
                {
                    var login = IssueClassifier.PrimaryAssignee(i);
                    if (login is null) return false;
                    if (!loginToTeamId.TryGetValue(login, out var teamId)) return false;
                    return requestedTeamIds.Contains(teamId);
                }).ToArray();

        var cards = ComputeCards(teamFilteredIssues, settings, period);
        var byRepo = ComputeByRepo(teamFilteredIssues, scopedRepos, settings, period);
        var byTeam = ComputeByTeam(teamFilteredIssues, allTeams, loginToTeamId, settings, period);
        var byLabel = ComputeByLabel(teamFilteredIssues, period);
        var trend = ComputeTrend(teamFilteredIssues, period);
        var asOf = period.End < DateTimeOffset.UtcNow ? period.End : DateTimeOffset.UtcNow;
        var cardBuckets = ComputeCardBuckets(teamFilteredIssues, settings, asOf);
        var aging = ComputeAging(teamFilteredIssues, asOf);

        return new DeliveryMetricsDto(period, cards, cardBuckets, byRepo, byTeam, byLabel, trend, aging);
    }

    // Cumulative time-window buckets anchored at `asOf`: ≤7d, ≤14d, ≤28d, ≤42d, ≤56d.
    // Used by KPI cards (open/closed/total per type) and the open-issue aging card.
    private static readonly int[] BucketDayCutoffs = [7, 14, 28, 42, 56];

    private static AgingBucketsDto ComputeAging(IReadOnlyList<Issue> issuesScoped, DateTimeOffset asOf)
    {
        var counts = new int[BucketDayCutoffs.Length];
        var total = 0;
        foreach (var issue in issuesScoped)
        {
            if (issue.ClosedAt is not null && issue.ClosedAt <= asOf) continue;
            if (issue.CreatedAt > asOf) continue;
            total++;
            var ageDays = (asOf - issue.CreatedAt).TotalDays;
            for (var i = 0; i < BucketDayCutoffs.Length; i++)
            {
                if (ageDays <= BucketDayCutoffs[i]) counts[i]++;
            }
        }
        return new AgingBucketsDto(counts[0], counts[1], counts[2], counts[3], counts[4], total);
    }

    private static DeliveryCardBucketsDto ComputeCardBuckets(
        IReadOnlyList<Issue> issuesScoped,
        IssueClassificationSettings settings,
        DateTimeOffset asOf)
    {
        var taskOpen = new int[BucketDayCutoffs.Length];
        var taskClosed = new int[BucketDayCutoffs.Length];
        var bugOpen = new int[BucketDayCutoffs.Length];
        var bugClosed = new int[BucketDayCutoffs.Length];

        foreach (var issue in issuesScoped)
        {
            var type = IssueClassifier.ClassifyType(issue, settings);
            if (type != IssueClassifier.TypeBug && type != IssueClassifier.TypeTask) continue;

            var openTarget = type == IssueClassifier.TypeBug ? bugOpen : taskOpen;
            var closedTarget = type == IssueClassifier.TypeBug ? bugClosed : taskClosed;

            // Open within last N days = currently open at asOf AND created within the window.
            var openAtAsOf = issue.CreatedAt <= asOf && (issue.ClosedAt is null || issue.ClosedAt > asOf);
            if (openAtAsOf)
            {
                var ageDays = (asOf - issue.CreatedAt).TotalDays;
                for (var i = 0; i < BucketDayCutoffs.Length; i++)
                {
                    if (ageDays <= BucketDayCutoffs[i]) openTarget[i]++;
                }
            }

            // Closed within last N days = closedAt in (asOf-N, asOf].
            if (issue.ClosedAt is { } closedAt && closedAt <= asOf)
            {
                var sinceClose = (asOf - closedAt).TotalDays;
                for (var i = 0; i < BucketDayCutoffs.Length; i++)
                {
                    if (sinceClose <= BucketDayCutoffs[i]) closedTarget[i]++;
                }
            }
        }

        return new DeliveryCardBucketsDto(
            ToBucketDto(taskOpen),
            ToBucketDto(taskClosed),
            SumBuckets(taskOpen, taskClosed),
            ToBucketDto(bugOpen),
            ToBucketDto(bugClosed),
            SumBuckets(bugOpen, bugClosed));
    }

    private static BucketCountsDto ToBucketDto(int[] counts)
        => new(counts[0], counts[1], counts[2], counts[3], counts[4]);

    private static BucketCountsDto SumBuckets(int[] a, int[] b)
        => new(a[0] + b[0], a[1] + b[1], a[2] + b[2], a[3] + b[3], a[4] + b[4]);

    private async Task<DeliveryPeriodDto> ResolvePeriodAsync(
        Guid tenantId,
        DeliveryMetricsQuery query,
        IReadOnlyList<Cycle> allCycles,
        CancellationToken cancellationToken)
    {
        var kind = (query.PeriodKind ?? "current_cycle").Trim().ToLowerInvariant();

        if (kind == "cycle" && query.CycleId is { } cycleId)
        {
            var cycle = allCycles.FirstOrDefault(c => c.Id == cycleId)
                ?? await cycles.GetByIdAsync(cycleId, cancellationToken);
            if (cycle is not null && cycle.TenantId == tenantId)
            {
                return new DeliveryPeriodDto(
                    new DateTimeOffset(cycle.FeatureStartUtc, TimeSpan.Zero),
                    new DateTimeOffset(cycle.CooldownEndUtc, TimeSpan.Zero).AddDays(1).AddTicks(-1),
                    cycle.Name,
                    cycle.Id);
            }
        }

        if (kind == "custom" && query.From is not null && query.To is not null)
        {
            var start = query.From.Value.ToUniversalTime();
            var end = query.To.Value.ToUniversalTime();
            return new DeliveryPeriodDto(start, end, "Custom", null);
        }

        if (kind == "last_30")
        {
            var now = DateTimeOffset.UtcNow;
            return new DeliveryPeriodDto(now.AddDays(-30), now, "Last 30 days", null);
        }

        var current = await cycles.GetCurrentAsync(tenantId, DateTime.UtcNow, cancellationToken);
        if (current is not null)
        {
            return new DeliveryPeriodDto(
                new DateTimeOffset(current.FeatureStartUtc, TimeSpan.Zero),
                new DateTimeOffset(current.CooldownEndUtc, TimeSpan.Zero).AddDays(1).AddTicks(-1),
                current.Name,
                current.Id);
        }

        var fallbackNow = DateTimeOffset.UtcNow;
        return new DeliveryPeriodDto(fallbackNow.AddDays(-30), fallbackNow, "Last 30 days", null);
    }

    private static DeliveryCardsDto ComputeCards(IReadOnlyList<Issue> issuesScoped, IssueClassificationSettings settings, DeliveryPeriodDto period)
    {
        int tasksOpen = 0, tasksClosed = 0, bugsOpen = 0, bugsClosed = 0;
        foreach (var issue in issuesScoped)
        {
            var type = IssueClassifier.ClassifyType(issue, settings);
            if (type != IssueClassifier.TypeBug && type != IssueClassifier.TypeTask) continue;

            var open = IssueClassifier.IsOpenAtPeriodEnd(issue, period.End);
            var closed = IssueClassifier.IsClosedInPeriod(issue, period.Start, period.End);

            if (type == IssueClassifier.TypeBug)
            {
                if (open) bugsOpen++;
                if (closed) bugsClosed++;
            }
            else
            {
                if (open) tasksOpen++;
                if (closed) tasksClosed++;
            }
        }
        return new DeliveryCardsDto(tasksOpen, tasksClosed, tasksOpen + tasksClosed, bugsOpen, bugsClosed, bugsOpen + bugsClosed);
    }

    private static IReadOnlyList<DeliveryRepoBreakdownDto> ComputeByRepo(
        IReadOnlyList<Issue> issuesScoped,
        IReadOnlyList<Repository> repos,
        IssueClassificationSettings settings,
        DeliveryPeriodDto period)
    {
        var rows = repos.ToDictionary(
            r => r.Id,
            r => new MutableBreakdown());

        foreach (var issue in issuesScoped)
        {
            if (!rows.TryGetValue(issue.RepositoryId, out var row)) continue;
            row.Apply(issue, settings, period);
        }

        return repos
            .OrderBy(r => r.FullName)
            .Select(r =>
            {
                var row = rows[r.Id];
                return new DeliveryRepoBreakdownDto(
                    r.Id, r.FullName,
                    row.TasksOpen, row.TasksClosed, row.BugsOpen, row.BugsClosed);
            })
            .ToList();
    }

    private static IReadOnlyList<DeliveryTeamBreakdownDto> ComputeByTeam(
        IReadOnlyList<Issue> issuesScoped,
        IReadOnlyList<Team> allTeams,
        IReadOnlyDictionary<string, Guid> loginToTeamId,
        IssueClassificationSettings settings,
        DeliveryPeriodDto period)
    {
        var byTeam = allTeams.ToDictionary(t => t.Id, _ => new MutableBreakdown());
        var unassigned = new MutableBreakdown();

        foreach (var issue in issuesScoped)
        {
            var login = IssueClassifier.PrimaryAssignee(issue);
            if (login is null || !loginToTeamId.TryGetValue(login, out var teamId) || !byTeam.ContainsKey(teamId))
            {
                unassigned.Apply(issue, settings, period);
                continue;
            }
            byTeam[teamId].Apply(issue, settings, period);
        }

        var result = new List<DeliveryTeamBreakdownDto>();
        foreach (var team in allTeams.OrderBy(t => t.SortOrder).ThenBy(t => t.Name))
        {
            var row = byTeam[team.Id];
            result.Add(new DeliveryTeamBreakdownDto(team.Id, team.Name, team.ColorHex,
                row.TasksOpen, row.TasksClosed, row.BugsOpen, row.BugsClosed));
        }
        if (unassigned.HasAny)
        {
            result.Add(new DeliveryTeamBreakdownDto(null, "Unassigned", "#9CA3AF",
                unassigned.TasksOpen, unassigned.TasksClosed, unassigned.BugsOpen, unassigned.BugsClosed));
        }
        return result;
    }

    private static IReadOnlyList<DeliveryLabelBreakdownDto> ComputeByLabel(
        IReadOnlyList<Issue> issuesScoped,
        DeliveryPeriodDto period)
    {
        var rows = new Dictionary<string, MutableLabelBreakdown>(StringComparer.OrdinalIgnoreCase);

        foreach (var issue in issuesScoped)
        {
            var open = IssueClassifier.IsOpenAtPeriodEnd(issue, period.End);
            var closed = IssueClassifier.IsClosedInPeriod(issue, period.Start, period.End);
            if (!open && !closed) continue;

            foreach (var label in issue.Labels)
            {
                var labelName = label.Name.Trim();
                if (labelName.Length == 0) continue;

                if (!rows.TryGetValue(labelName, out var row))
                {
                    row = new MutableLabelBreakdown(labelName);
                    rows[labelName] = row;
                }

                if (open) row.Open++;
                if (closed) row.Closed++;
            }
        }

        return rows.Values
            .OrderByDescending(row => row.Open + row.Closed)
            .ThenBy(row => row.LabelName, StringComparer.OrdinalIgnoreCase)
            .Select(row => new DeliveryLabelBreakdownDto(row.LabelName, row.Open, row.Closed, row.Open + row.Closed))
            .ToList();
    }

    private static IReadOnlyList<DeliveryTrendPointDto> ComputeTrend(IReadOnlyList<Issue> issuesScoped, DeliveryPeriodDto period)
    {
        var totalDays = (period.End - period.Start).TotalDays;
        if (totalDays < 1) totalDays = 7;

        var buckets = new SortedDictionary<DateTimeOffset, (int Opened, int Closed)>();
        var weekStart = MetricsHelpers.StartOfWeekUtc(period.Start);
        while (weekStart <= period.End)
        {
            buckets[weekStart] = (0, 0);
            weekStart = weekStart.AddDays(7);
        }

        foreach (var issue in issuesScoped)
        {
            if (issue.CreatedAt >= period.Start && issue.CreatedAt <= period.End)
            {
                var bucket = MetricsHelpers.StartOfWeekUtc(issue.CreatedAt);
                if (buckets.TryGetValue(bucket, out var v)) buckets[bucket] = (v.Opened + 1, v.Closed);
            }
            if (issue.ClosedAt is { } closed && closed >= period.Start && closed <= period.End)
            {
                var bucket = MetricsHelpers.StartOfWeekUtc(closed);
                if (buckets.TryGetValue(bucket, out var v)) buckets[bucket] = (v.Opened, v.Closed + 1);
            }
        }

        return buckets.Select(kv => new DeliveryTrendPointDto(kv.Key, kv.Value.Opened, kv.Value.Closed)).ToList();
    }

    private sealed class MutableBreakdown
    {
        public int TasksOpen;
        public int TasksClosed;
        public int BugsOpen;
        public int BugsClosed;
        public bool HasAny => TasksOpen + TasksClosed + BugsOpen + BugsClosed > 0;

        public void Apply(Issue issue, IssueClassificationSettings settings, DeliveryPeriodDto period)
        {
            var type = IssueClassifier.ClassifyType(issue, settings);
            if (type != IssueClassifier.TypeBug && type != IssueClassifier.TypeTask) return;

            var open = IssueClassifier.IsOpenAtPeriodEnd(issue, period.End);
            var closed = IssueClassifier.IsClosedInPeriod(issue, period.Start, period.End);

            if (type == IssueClassifier.TypeBug)
            {
                if (open) BugsOpen++;
                if (closed) BugsClosed++;
            }
            else
            {
                if (open) TasksOpen++;
                if (closed) TasksClosed++;
            }
        }
    }

    private sealed class MutableLabelBreakdown(string labelName)
    {
        public string LabelName { get; } = labelName;
        public int Open;
        public int Closed;
    }
}
