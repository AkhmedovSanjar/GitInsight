using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Application.Services.Internal;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Services;

public sealed class CycleInsightsService(
    ICycleRepository cycles,
    ITeamMembershipRepository memberships,
    IRepositoryRepository repositories,
    IIssueRepository issues,
    IIssueClassificationSettingsRepository classificationSettings) : ICycleInsightsService
{
    public async Task<CycleInsightsDto?> GetInsightsAsync(Guid tenantId, CycleInsightsQuery query, CancellationToken cancellationToken = default)
    {
        var settings = await classificationSettings.GetOrCreateAsync(tenantId, cancellationToken);
        var allCycles = await cycles.ListByTenantAsync(tenantId, cancellationToken);

        var cycle = ResolveCycle(allCycles, query.CycleId);
        if (cycle is null) return null;

        var allRepos = await repositories.ListByTenantAsync(tenantId, cancellationToken);
        var requestedRepoIds = query.RepositoryIds is { Length: > 0 }
            ? new HashSet<Guid>(query.RepositoryIds)
            : null;
        var scopedRepos = (requestedRepoIds is null
            ? allRepos
            : allRepos.Where(r => requestedRepoIds.Contains(r.Id)))
            .ToList();
        var scopedRepoIds = scopedRepos.Select(r => r.Id).ToList();

        var allIssues = scopedRepoIds.Count == 0
            ? Array.Empty<Issue>()
            : (await issues.ListByRepositoryIdsAsync(scopedRepoIds, cancellationToken))
                .Where(i => !i.IsPullRequest)
                .ToArray();

        var requestedTeamIds = query.TeamIds is { Length: > 0 }
            ? new HashSet<Guid>(query.TeamIds)
            : null;

        var loginToTeamId = (await memberships.ListByTenantAndCycleAsync(tenantId, cycle.Id, cancellationToken))
            .GroupBy(m => m.GitHubLogin, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.First().TeamId, StringComparer.OrdinalIgnoreCase);

        var teamFilteredIssues = requestedTeamIds is null
            ? allIssues
            : allIssues.Where(i =>
                {
                    var login = IssueClassifier.PrimaryAssignee(i);
                    if (login is null) return false;
                    if (!loginToTeamId.TryGetValue(login, out var teamId)) return false;
                    return requestedTeamIds.Contains(teamId);
                }).ToArray();

        var summary = new CycleSummaryDto(cycle.Id, cycle.Name, cycle.CycleKey, cycle.FeatureStartUtc, cycle.FeatureEndUtc, cycle.CooldownEndUtc);
        var burnup = ComputeBurnup(teamFilteredIssues, settings, cycle);
        var bugsIncoming = ComputeBugsIncoming(teamFilteredIssues, settings, cycle);

        var compareCycles = SelectCompareCycles(allCycles, cycle, query.CompareCount);
        var bugTrend = ComputeBugTrend(teamFilteredIssues, settings, compareCycles);
        var ratio = ComputeRatio(teamFilteredIssues, settings, compareCycles);

        var (flowStart, flowEnd) = ResolveFlowWindow(cycle, query);
        var flow = ComputeFlow(teamFilteredIssues, flowStart, flowEnd);

        var cycleStart = new DateTimeOffset(cycle.FeatureStartUtc, TimeSpan.Zero);
        var effectiveEnd = ResolveEffectiveEnd(cycle);
        var eligibleIssues = teamFilteredIssues
            .Where(issue => issue.CreatedAt >= cycleStart && issue.CreatedAt <= effectiveEnd)
            .ToArray();
        var byRepo = ComputeByRepo(eligibleIssues, scopedRepos, settings, effectiveEnd);
        var typeSummary = ComputeTypeSummary(eligibleIssues, settings, effectiveEnd);

        var featureEffectiveEnd = ResolveEffectiveEndForDate(cycle.FeatureEndUtc);
        var featureIssues = teamFilteredIssues
            .Where(i => i.CreatedAt >= cycleStart && i.CreatedAt <= featureEffectiveEnd)
            .ToArray();
        var byRepoFeature = ComputeByRepo(featureIssues, scopedRepos, settings, featureEffectiveEnd);

        var cooldownStart = new DateTimeOffset(cycle.FeatureEndUtc, TimeSpan.Zero).AddDays(1);
        var cooldownIssues = teamFilteredIssues
            .Where(i => i.CreatedAt >= cooldownStart && i.CreatedAt <= effectiveEnd)
            .ToArray();
        var byRepoCooldown = ComputeByRepo(cooldownIssues, scopedRepos, settings, effectiveEnd);

        return new CycleInsightsDto(summary, burnup, bugsIncoming, bugTrend, flow, ratio, byRepoFeature, byRepoCooldown, byRepo, typeSummary, effectiveEnd);
    }

    private static IReadOnlyList<CycleRepoBreakdownDto> ComputeByRepo(
        IReadOnlyList<Issue> eligibleIssues,
        IReadOnlyList<Repository> repos,
        IssueClassificationSettings settings,
        DateTimeOffset end)
    {
        var rows = repos.ToDictionary(r => r.Id, _ => new int[4]); // [tasksOpen, tasksClosed, bugsOpen, bugsClosed]
        foreach (var issue in eligibleIssues)
        {
            if (!rows.TryGetValue(issue.RepositoryId, out var counts)) continue;
            var type = IssueClassifier.ClassifyType(issue, settings);
            if (type != IssueClassifier.TypeBug && type != IssueClassifier.TypeTask) continue;

            var open = IssueClassifier.IsOpenAtPeriodEnd(issue, end);
            var closed = issue.ClosedAt is { } closedAt && closedAt <= end;

            if (type == IssueClassifier.TypeBug)
            {
                if (open) counts[2]++;
                if (closed) counts[3]++;
            }
            else
            {
                if (open) counts[0]++;
                if (closed) counts[1]++;
            }
        }

        return repos
            .OrderBy(r => r.FullName)
            .Select(r =>
            {
                var c = rows[r.Id];
                return new CycleRepoBreakdownDto(r.Id, r.FullName, c[0], c[1], c[2], c[3]);
            })
            .ToList();
    }

    private static CycleTypeSummaryDto ComputeTypeSummary(
        IReadOnlyList<Issue> eligibleIssues,
        IssueClassificationSettings settings,
        DateTimeOffset end)
    {
        int tasksTotal = 0, bugsTotal = 0, openTasks = 0, openBugs = 0;
        foreach (var issue in eligibleIssues)
        {
            var type = IssueClassifier.ClassifyType(issue, settings);
            if (type != IssueClassifier.TypeBug && type != IssueClassifier.TypeTask) continue;

            var open = IssueClassifier.IsOpenAtPeriodEnd(issue, end);
            var closed = issue.ClosedAt is { } closedAt && closedAt <= end;
            if (!open && !closed) continue;

            if (type == IssueClassifier.TypeBug)
            {
                bugsTotal++;
                if (open) openBugs++;
            }
            else
            {
                tasksTotal++;
                if (open) openTasks++;
            }
        }
        return new CycleTypeSummaryDto(tasksTotal, bugsTotal, openTasks, openBugs);
    }

    private static Cycle? ResolveCycle(IReadOnlyList<Cycle> allCycles, Guid? cycleId)
    {
        if (cycleId is { } id)
        {
            return allCycles.FirstOrDefault(c => c.Id == id);
        }

        var now = DateTime.UtcNow;
        return allCycles.FirstOrDefault(c => c.FeatureStartUtc <= now && now <= c.CooldownEndUtc)
            ?? allCycles.OrderByDescending(c => c.FeatureStartUtc).FirstOrDefault();
    }

    private static IReadOnlyList<Cycle> SelectCompareCycles(IReadOnlyList<Cycle> allCycles, Cycle current, int compareCount)
    {
        var clamped = Math.Clamp(compareCount, 1, 24);
        return allCycles
            .Where(c => c.FeatureStartUtc <= current.FeatureStartUtc)
            .OrderByDescending(c => c.FeatureStartUtc)
            .Take(clamped)
            .OrderBy(c => c.FeatureStartUtc)
            .ToList();
    }

    private static (DateTimeOffset Start, DateTimeOffset End) ResolveFlowWindow(Cycle current, CycleInsightsQuery query)
    {
        var kind = (query.FlowKind ?? "cycle").Trim().ToLowerInvariant();
        if (kind == "custom" && query.FlowFrom is not null && query.FlowTo is not null)
        {
            return (query.FlowFrom.Value.ToUniversalTime(), query.FlowTo.Value.ToUniversalTime());
        }

        if (kind == "last_30")
        {
            var now = DateTimeOffset.UtcNow;
            return (now.AddDays(-30), now);
        }

        var start = new DateTimeOffset(current.FeatureStartUtc, TimeSpan.Zero);
        var end = new DateTimeOffset(current.CooldownEndUtc, TimeSpan.Zero).AddDays(1).AddTicks(-1);
        return (start, end);
    }

    private static DateTimeOffset ResolveEffectiveEnd(Cycle cycle) =>
        ResolveEffectiveEndForDate(cycle.CooldownEndUtc);

    private static DateTimeOffset ResolveEffectiveEndForDate(DateTime periodEndUtc)
    {
        var periodEnd = new DateTimeOffset(periodEndUtc, TimeSpan.Zero).AddDays(1).AddTicks(-1);
        var now = DateTimeOffset.UtcNow;
        return now < periodEnd ? now : periodEnd;
    }

    private static CycleBurnupDto ComputeBurnup(IReadOnlyList<Issue> issuesScoped, IssueClassificationSettings settings, Cycle cycle)
    {
        var startDay = MetricsHelpers.StartOfDayUtc(new DateTimeOffset(cycle.FeatureStartUtc, TimeSpan.Zero));
        var endDay = MetricsHelpers.StartOfDayUtc(new DateTimeOffset(cycle.CooldownEndUtc, TimeSpan.Zero));
        var totalDays = (int)Math.Max(1, (endDay - startDay).TotalDays + 1);

        var scopePerDay = new int[totalDays];
        var closedPerDay = new int[totalDays];

        foreach (var issue in issuesScoped)
        {
            if (IssueClassifier.ClassifyType(issue, settings) != IssueClassifier.TypeTask) continue;

            var createdDay = MetricsHelpers.StartOfDayUtc(issue.CreatedAt);
            var createdIndex = (int)(createdDay - startDay).TotalDays;
            if (createdIndex >= 0 && createdIndex < totalDays)
            {
                scopePerDay[createdIndex]++;
            }
            else if (createdIndex < 0 && issue.CreatedAt < new DateTimeOffset(cycle.CooldownEndUtc, TimeSpan.Zero).AddDays(1))
            {
                scopePerDay[0]++;
            }

            if (issue.ClosedAt is { } closed)
            {
                var closedDay = MetricsHelpers.StartOfDayUtc(closed);
                var closedIndex = (int)(closedDay - startDay).TotalDays;
                if (closedIndex >= 0 && closedIndex < totalDays)
                {
                    closedPerDay[closedIndex]++;
                }
            }
        }

        var days = new List<BurnupDayDto>(totalDays);
        var scopeRunning = 0;
        var closedRunning = 0;
        for (var i = 0; i < totalDays; i++)
        {
            scopeRunning += scopePerDay[i];
            closedRunning += closedPerDay[i];
            days.Add(new BurnupDayDto(i, startDay.AddDays(i), scopeRunning, closedRunning));
        }

        var featureEndDay = MetricsHelpers.StartOfDayUtc(new DateTimeOffset(cycle.FeatureEndUtc, TimeSpan.Zero));
        var cooldownStartDayIndex = (int)Math.Clamp((featureEndDay - startDay).TotalDays + 1, 0, totalDays);

        return new CycleBurnupDto(days, cooldownStartDayIndex);
    }

    private static IReadOnlyList<BugsIncomingPointDto> ComputeBugsIncoming(IReadOnlyList<Issue> issuesScoped, IssueClassificationSettings settings, Cycle cycle)
    {
        var startUtc = new DateTimeOffset(cycle.FeatureStartUtc, TimeSpan.Zero);
        var endUtc = new DateTimeOffset(cycle.CooldownEndUtc, TimeSpan.Zero).AddDays(1).AddTicks(-1);
        var totalDays = Math.Max(1, (int)Math.Ceiling((endUtc - startUtc).TotalDays));
        var totalWeeks = (int)Math.Ceiling(totalDays / 7.0);

        var counts = new int[totalWeeks];

        foreach (var issue in issuesScoped)
        {
            if (IssueClassifier.ClassifyType(issue, settings) != IssueClassifier.TypeBug) continue;
            if (issue.CreatedAt < startUtc || issue.CreatedAt > endUtc) continue;

            var dayOffset = (int)(issue.CreatedAt - startUtc).TotalDays;
            var weekIndex = Math.Clamp(dayOffset / 7, 0, totalWeeks - 1);
            counts[weekIndex]++;
        }

        var result = new List<BugsIncomingPointDto>(totalWeeks);
        for (var i = 0; i < totalWeeks; i++)
        {
            result.Add(new BugsIncomingPointDto(i + 1, startUtc.AddDays(i * 7), counts[i]));
        }
        return result;
    }

    private static IReadOnlyList<MultiCycleBugPointDto> ComputeBugTrend(IReadOnlyList<Issue> issuesScoped, IssueClassificationSettings settings, IReadOnlyList<Cycle> cycles)
    {
        var result = new List<MultiCycleBugPointDto>(cycles.Count);
        foreach (var cycle in cycles)
        {
            var start = new DateTimeOffset(cycle.FeatureStartUtc, TimeSpan.Zero);
            var end = new DateTimeOffset(cycle.CooldownEndUtc, TimeSpan.Zero).AddDays(1).AddTicks(-1);

            var opened = 0;
            var closed = 0;
            foreach (var issue in issuesScoped)
            {
                if (IssueClassifier.ClassifyType(issue, settings) != IssueClassifier.TypeBug) continue;
                if (issue.CreatedAt >= start && issue.CreatedAt <= end) opened++;
                if (issue.ClosedAt is { } closedAt && closedAt >= start && closedAt <= end) closed++;
            }

            result.Add(new MultiCycleBugPointDto(cycle.Id, cycle.Name, opened, closed));
        }
        return result;
    }

    private static IReadOnlyList<TasksVsBugsRatioPointDto> ComputeRatio(IReadOnlyList<Issue> issuesScoped, IssueClassificationSettings settings, IReadOnlyList<Cycle> cycles)
    {
        var result = new List<TasksVsBugsRatioPointDto>(cycles.Count);
        foreach (var cycle in cycles)
        {
            var start = new DateTimeOffset(cycle.FeatureStartUtc, TimeSpan.Zero);
            var end = new DateTimeOffset(cycle.CooldownEndUtc, TimeSpan.Zero).AddDays(1).AddTicks(-1);

            var tasks = 0;
            var bugs = 0;
            foreach (var issue in issuesScoped)
            {
                if (issue.ClosedAt is null) continue;
                if (issue.ClosedAt < start || issue.ClosedAt > end) continue;

                var type = IssueClassifier.ClassifyType(issue, settings);
                if (type == IssueClassifier.TypeTask) tasks++;
                else if (type == IssueClassifier.TypeBug) bugs++;
            }

            result.Add(new TasksVsBugsRatioPointDto(cycle.Id, cycle.Name, tasks, bugs));
        }
        return result;
    }

    private static IReadOnlyList<DeliveryTrendPointDto> ComputeFlow(IReadOnlyList<Issue> issuesScoped, DateTimeOffset start, DateTimeOffset end)
    {
        var buckets = new SortedDictionary<DateTimeOffset, (int Opened, int Closed)>();
        var weekStart = MetricsHelpers.StartOfWeekUtc(start);
        while (weekStart <= end)
        {
            buckets[weekStart] = (0, 0);
            weekStart = weekStart.AddDays(7);
        }

        foreach (var issue in issuesScoped)
        {
            if (issue.CreatedAt >= start && issue.CreatedAt <= end)
            {
                var bucket = MetricsHelpers.StartOfWeekUtc(issue.CreatedAt);
                if (buckets.TryGetValue(bucket, out var v)) buckets[bucket] = (v.Opened + 1, v.Closed);
            }
            if (issue.ClosedAt is { } closed && closed >= start && closed <= end)
            {
                var bucket = MetricsHelpers.StartOfWeekUtc(closed);
                if (buckets.TryGetValue(bucket, out var v)) buckets[bucket] = (v.Opened, v.Closed + 1);
            }
        }

        return buckets.Select(kv => new DeliveryTrendPointDto(kv.Key, kv.Value.Opened, kv.Value.Closed)).ToList();
    }
}
