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
        var byPriority = ComputeByPriority(teamFilteredIssues, settings, period);
        var trend = ComputeTrend(teamFilteredIssues, period);
        var aging = ComputeAging(teamFilteredIssues, DateTimeOffset.UtcNow);

        return new DeliveryMetricsDto(period, cards, byRepo, byTeam, byPriority, trend, aging);
    }

    private static AgingBucketsDto ComputeAging(IReadOnlyList<Issue> issuesScoped, DateTimeOffset asOf)
    {
        int b07 = 0, b830 = 0, b30plus = 0;
        foreach (var issue in issuesScoped)
        {
            if (issue.ClosedAt is not null) continue;
            var ageDays = (int)Math.Floor((asOf - issue.CreatedAt).TotalDays);
            if (ageDays <= 7) b07++;
            else if (ageDays <= 30) b830++;
            else b30plus++;
        }
        return new AgingBucketsDto(b07, b830, b30plus);
    }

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

    private static IReadOnlyList<DeliveryPriorityBreakdownDto> ComputeByPriority(
        IReadOnlyList<Issue> issuesScoped,
        IssueClassificationSettings settings,
        DeliveryPeriodDto period)
    {
        var keys = new[]
        {
            IssueClassifier.PriorityP0,
            IssueClassifier.PriorityP1,
            IssueClassifier.PriorityP2,
            IssueClassifier.PriorityUnset,
        };
        var rows = keys.ToDictionary(k => k, _ => new MutableBreakdown());

        foreach (var issue in issuesScoped)
        {
            var priority = IssueClassifier.ClassifyPriority(issue, settings);
            if (rows.TryGetValue(priority, out var row))
            {
                row.Apply(issue, settings, period);
            }
        }

        return keys
            .Select(k => new DeliveryPriorityBreakdownDto(k, rows[k].TasksOpen, rows[k].TasksClosed, rows[k].BugsOpen, rows[k].BugsClosed))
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
}
