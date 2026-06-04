using FluentAssertions;
using GitInsight.Application.Interfaces;
using GitInsight.Application.Services;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Tests;

public sealed class CycleInsightsServiceTests
{
    private static readonly Guid TenantId = Guid.Parse("22222222-2222-2222-2222-222222222222");

    [Fact]
    public async Task Burnup_AccumulatesScopeAndClosed_TasksOnly()
    {
        var fixture = new Fixture();
        var repo = fixture.AddRepository("benevia/core");
        var cycle = fixture.AddCycle("Pitch 26-1", new DateTime(2026, 1, 5, 0, 0, 0, DateTimeKind.Utc), new DateTime(2026, 2, 28, 0, 0, 0, DateTimeKind.Utc));

        // Day 0: scope=1, closed=0
        fixture.AddIssue(repo.Id, IssueState.Open, createdAt: new DateTimeOffset(2026, 1, 5, 12, 0, 0, TimeSpan.Zero), labelNames: ["type:task"]);
        // Day 7: scope=2 (cumulative), closed=1
        fixture.AddIssue(repo.Id, IssueState.Closed,
            createdAt: new DateTimeOffset(2026, 1, 12, 8, 0, 0, TimeSpan.Zero),
            closedAt: new DateTimeOffset(2026, 1, 14, 9, 0, 0, TimeSpan.Zero),
            labelNames: ["type:task"]);
        // bug — excluded from burnup
        fixture.AddIssue(repo.Id, IssueState.Closed,
            createdAt: new DateTimeOffset(2026, 1, 6, 0, 0, 0, TimeSpan.Zero),
            closedAt: new DateTimeOffset(2026, 1, 8, 0, 0, 0, TimeSpan.Zero),
            labelNames: ["type:bug"]);

        var result = await fixture.Service.GetInsightsAsync(TenantId, new CycleInsightsQuery(cycle.Id, 6, "cycle", null, null, null, null));

        result.Should().NotBeNull();
        var days = result!.Burnup.Days;
        days[0].ScopeCumulative.Should().Be(1);
        days[0].ClosedCumulative.Should().Be(0);
        days[7].ScopeCumulative.Should().Be(2);
        days[9].ClosedCumulative.Should().Be(1);

        // monotonic non-decreasing
        for (int i = 1; i < days.Count; i++)
        {
            days[i].ScopeCumulative.Should().BeGreaterThanOrEqualTo(days[i - 1].ScopeCumulative);
            days[i].ClosedCumulative.Should().BeGreaterThanOrEqualTo(days[i - 1].ClosedCumulative);
            days[i].ClosedCumulative.Should().BeLessThanOrEqualTo(days[i].ScopeCumulative);
        }
    }

    [Fact]
    public async Task Burnup_CooldownStartIndex_PointsAfterFeatureEnd()
    {
        var fixture = new Fixture();
        fixture.AddRepository("benevia/core");
        var cycle = fixture.AddCycle("Pitch 26-1",
            new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc),
            new DateTime(2026, 1, 31, 0, 0, 0, DateTimeKind.Utc));
        // FeatureEnd is set by AddCycle to cooldownEnd-7d → Jan 24. Cooldown index should be day-after = 24.

        var result = await fixture.Service.GetInsightsAsync(TenantId, new CycleInsightsQuery(cycle.Id, 6, "cycle", null, null, null, null));

        result!.Burnup.CooldownStartDayIndex.Should().Be(24);
    }

    [Fact]
    public async Task BugsIncoming_BucketsByWeekFromFeatureStart()
    {
        var fixture = new Fixture();
        var repo = fixture.AddRepository("benevia/core");
        var cycle = fixture.AddCycle("Pitch 26-1",
            new DateTime(2026, 1, 5, 0, 0, 0, DateTimeKind.Utc),
            new DateTime(2026, 2, 28, 0, 0, 0, DateTimeKind.Utc));

        // bug created on FeatureStart → Week 1
        fixture.AddIssue(repo.Id, IssueState.Open, createdAt: new DateTimeOffset(2026, 1, 5, 9, 0, 0, TimeSpan.Zero), labelNames: ["type:bug"]);
        // bug created on day 6 (still Week 1, since week-index = day/7 = 0)
        fixture.AddIssue(repo.Id, IssueState.Open, createdAt: new DateTimeOffset(2026, 1, 11, 8, 0, 0, TimeSpan.Zero), labelNames: ["type:bug"]);
        // bug created on day 7 (Week 2)
        fixture.AddIssue(repo.Id, IssueState.Open, createdAt: new DateTimeOffset(2026, 1, 12, 0, 0, 0, TimeSpan.Zero), labelNames: ["type:bug"]);
        // task — excluded
        fixture.AddIssue(repo.Id, IssueState.Open, createdAt: new DateTimeOffset(2026, 1, 5, 0, 0, 0, TimeSpan.Zero), labelNames: ["type:task"]);

        var result = await fixture.Service.GetInsightsAsync(TenantId, new CycleInsightsQuery(cycle.Id, 6, "cycle", null, null, null, null));

        var week1 = result!.BugsIncoming.First(p => p.WeekIndex == 1);
        var week2 = result.BugsIncoming.First(p => p.WeekIndex == 2);
        week1.BugsCreated.Should().Be(2);
        week2.BugsCreated.Should().Be(1);
    }

    [Fact]
    public async Task BugTrend_AssignsOpenedAndClosedToCorrectCycle()
    {
        var fixture = new Fixture();
        var repo = fixture.AddRepository("benevia/core");
        var cycleA = fixture.AddCycle("Pitch 26-1",
            new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc),
            new DateTime(2026, 2, 28, 0, 0, 0, DateTimeKind.Utc));
        var cycleB = fixture.AddCycle("Pitch 26-2",
            new DateTime(2026, 3, 1, 0, 0, 0, DateTimeKind.Utc),
            new DateTime(2026, 4, 30, 0, 0, 0, DateTimeKind.Utc));

        // bug created in A, closed in B → A.Opened++, B.Closed++
        fixture.AddIssue(repo.Id, IssueState.Closed,
            createdAt: new DateTimeOffset(2026, 1, 20, 0, 0, 0, TimeSpan.Zero),
            closedAt: new DateTimeOffset(2026, 3, 15, 0, 0, 0, TimeSpan.Zero),
            labelNames: ["type:bug"]);

        var result = await fixture.Service.GetInsightsAsync(TenantId, new CycleInsightsQuery(cycleB.Id, 6, "cycle", null, null, null, null));

        var pointA = result!.BugTrend.First(p => p.CycleId == cycleA.Id);
        var pointB = result.BugTrend.First(p => p.CycleId == cycleB.Id);
        pointA.BugsOpened.Should().Be(1);
        pointA.BugsClosed.Should().Be(0);
        pointB.BugsOpened.Should().Be(0);
        pointB.BugsClosed.Should().Be(1);
    }

    [Fact]
    public async Task Ratio_CountsClosedTasksAndBugsPerCycle_FeaturesExcluded()
    {
        var fixture = new Fixture();
        var repo = fixture.AddRepository("benevia/core");
        var cycle = fixture.AddCycle("Pitch 26-1",
            new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc),
            new DateTime(2026, 2, 28, 0, 0, 0, DateTimeKind.Utc));

        fixture.AddIssue(repo.Id, IssueState.Closed,
            createdAt: new DateTimeOffset(2026, 1, 5, 0, 0, 0, TimeSpan.Zero),
            closedAt: new DateTimeOffset(2026, 1, 20, 0, 0, 0, TimeSpan.Zero),
            labelNames: ["type:task"]);
        fixture.AddIssue(repo.Id, IssueState.Closed,
            createdAt: new DateTimeOffset(2026, 1, 5, 0, 0, 0, TimeSpan.Zero),
            closedAt: new DateTimeOffset(2026, 1, 20, 0, 0, 0, TimeSpan.Zero),
            labelNames: ["type:bug"]);
        fixture.AddIssue(repo.Id, IssueState.Closed,
            createdAt: new DateTimeOffset(2026, 1, 5, 0, 0, 0, TimeSpan.Zero),
            closedAt: new DateTimeOffset(2026, 1, 20, 0, 0, 0, TimeSpan.Zero),
            labelNames: ["type:feature"]);

        var result = await fixture.Service.GetInsightsAsync(TenantId, new CycleInsightsQuery(cycle.Id, 6, "cycle", null, null, null, null));

        var point = result!.Ratio.Single();
        point.TasksClosed.Should().Be(1);
        point.BugsClosed.Should().Be(1);
    }

    [Fact]
    public async Task GetInsights_ReturnsNull_WhenNoCyclesConfigured()
    {
        var fixture = new Fixture();
        fixture.AddRepository("benevia/core");

        var result = await fixture.Service.GetInsightsAsync(TenantId, new CycleInsightsQuery(null, 6, "cycle", null, null, null, null));

        result.Should().BeNull();
    }

    [Fact]
    public async Task GetInsightsAsync_ByRepo_CountsCurrentlyOpenAndClosedWithinPeriod()
    {
        var fixture = new Fixture();
        var now = DateTimeOffset.UtcNow;
        var cycle = fixture.AddCycle("Pitch 26-2", now.UtcDateTime.AddDays(-30), now.UtcDateTime.AddDays(20));
        var core = fixture.AddRepository("benevia/core");
        var erp = fixture.AddRepository("benevia/erp");

        // core: 1 task closed within period → T·C only (not open)
        //       1 bug currently open → B·O only
        //       1 task created BEFORE period start → excluded by eligibility
        fixture.AddIssue(core.Id, IssueState.Closed, createdAt: now.AddDays(-25), closedAt: now.AddDays(-5), labelNames: ["type:task"]);
        fixture.AddIssue(core.Id, IssueState.Open, createdAt: now.AddDays(-10), labelNames: ["type:bug"]);
        fixture.AddIssue(core.Id, IssueState.Open, createdAt: now.AddDays(-45), labelNames: ["type:task"]);
        // erp: 2 tasks currently open → T·O
        fixture.AddIssue(erp.Id, IssueState.Open, createdAt: now.AddDays(-8), labelNames: ["type:task"]);
        fixture.AddIssue(erp.Id, IssueState.Open, createdAt: now.AddDays(-2), labelNames: ["type:task"]);

        var result = await fixture.Service.GetInsightsAsync(TenantId, new CycleInsightsQuery(cycle.Id, 6, "cycle", null, null, null, null));

        result.Should().NotBeNull();
        var coreRow = result!.ByRepo.Single(r => r.RepositoryFullName == "benevia/core");
        coreRow.TasksOpen.Should().Be(0);   // task was closed
        coreRow.TasksClosed.Should().Be(1);
        coreRow.BugsOpen.Should().Be(1);    // bug still open
        coreRow.BugsClosed.Should().Be(0);

        var erpRow = result!.ByRepo.Single(r => r.RepositoryFullName == "benevia/erp");
        erpRow.TasksOpen.Should().Be(2);
        erpRow.TasksClosed.Should().Be(0);
        erpRow.BugsOpen.Should().Be(0);
        erpRow.BugsClosed.Should().Be(0);
    }

    [Fact]
    public async Task GetInsightsAsync_ByRepo_IsOpenSemantic_ClosedAfterPeriodEndCountsInNeither()
    {
        var fixture = new Fixture();
        var now = DateTimeOffset.UtcNow;
        // Past cycle: ended already
        var cycle = fixture.AddCycle("Pitch 26-1", now.UtcDateTime.AddDays(-60), now.UtcDateTime.AddDays(-10));
        var repo = fixture.AddRepository("benevia/core");

        // Created in period, closed AFTER period end → neither T·O (not open now) nor T·C (closedAt > end)
        fixture.AddIssue(repo.Id, IssueState.Closed,
            createdAt: now.AddDays(-50),
            closedAt: now.AddDays(-5),
            labelNames: ["type:task"]);
        // Created in period, still open → T·O
        fixture.AddIssue(repo.Id, IssueState.Open,
            createdAt: now.AddDays(-40),
            labelNames: ["type:task"]);
        // Created in period, closed within period → T·C
        fixture.AddIssue(repo.Id, IssueState.Closed,
            createdAt: now.AddDays(-55),
            closedAt: now.AddDays(-30),
            labelNames: ["type:task"]);

        var result = await fixture.Service.GetInsightsAsync(TenantId, new CycleInsightsQuery(cycle.Id, 6, "cycle", null, null, null, null));

        result.Should().NotBeNull();
        var row = result!.ByRepo.Single();
        row.TasksOpen.Should().Be(1);   // only the still-open one
        row.TasksClosed.Should().Be(1); // only the closed-within-period one
        // the closed-after-period-end issue is in neither
    }

    [Fact]
    public async Task GetInsightsAsync_TypeSummary_ExcludesFeatures()
    {
        var fixture = new Fixture();
        var now = DateTimeOffset.UtcNow;
        var cycle = fixture.AddCycle("Pitch 26-2", now.UtcDateTime.AddDays(-30), now.UtcDateTime.AddDays(20));
        var repo = fixture.AddRepository("benevia/core");

        // 1 task open, 1 bug closed in period, 1 feature open (should be ignored)
        fixture.AddIssue(repo.Id, IssueState.Open, createdAt: now.AddDays(-5), labelNames: ["type:task"]);
        fixture.AddIssue(repo.Id, IssueState.Closed, createdAt: now.AddDays(-20), closedAt: now.AddDays(-3), labelNames: ["type:bug"]);
        fixture.AddIssue(repo.Id, IssueState.Open, createdAt: now.AddDays(-5), labelNames: ["type:feature"]);
        fixture.AddIssue(repo.Id, IssueState.Open, createdAt: now.AddDays(-40), labelNames: ["type:task"]);
        fixture.AddIssue(repo.Id, IssueState.Open, createdAt: now.AddDays(2), labelNames: ["type:bug"]);

        var result = await fixture.Service.GetInsightsAsync(TenantId, new CycleInsightsQuery(cycle.Id, 6, "cycle", null, null, null, null));

        result.Should().NotBeNull();
        result!.Type.TasksTotal.Should().Be(1);
        result!.Type.BugsTotal.Should().Be(1);
    }

    [Fact]
    public async Task GetInsightsAsync_ActiveCycle_UsesAsOfUtcInsteadOfFutureCooldownEnd()
    {
        var fixture = new Fixture();
        var now = DateTimeOffset.UtcNow;
        var cycle = fixture.AddCycle("Pitch 26-2", now.UtcDateTime.AddDays(-30), now.UtcDateTime.AddDays(20));
        var repo = fixture.AddRepository("benevia/core");

        fixture.AddIssue(repo.Id, IssueState.Open, createdAt: now.AddDays(-1), labelNames: ["type:task"]);
        fixture.AddIssue(repo.Id, IssueState.Open, createdAt: now.AddDays(2), labelNames: ["type:task"]);

        var result = await fixture.Service.GetInsightsAsync(TenantId, new CycleInsightsQuery(cycle.Id, 6, "cycle", null, null, null, null));

        result.Should().NotBeNull();
        result!.AsOfUtc.Should().BeBefore(new DateTimeOffset(cycle.CooldownEndUtc, TimeSpan.Zero).AddDays(1));
        result.Type.TasksTotal.Should().Be(1);
    }

    [Fact]
    public async Task GetInsightsAsync_RepositoryScope_OnlyReturnsSelectedRepos()
    {
        var fixture = new Fixture();
        var now = DateTimeOffset.UtcNow;
        var cycle = fixture.AddCycle("Pitch 26-2", now.UtcDateTime.AddDays(-30), now.UtcDateTime.AddDays(20));
        var core = fixture.AddRepository("benevia/core");
        var erp = fixture.AddRepository("benevia/erp");

        fixture.AddIssue(core.Id, IssueState.Open, createdAt: now.AddDays(-5), labelNames: ["type:task"]);
        fixture.AddIssue(erp.Id, IssueState.Open, createdAt: now.AddDays(-5), labelNames: ["type:task"]);

        var result = await fixture.Service.GetInsightsAsync(TenantId, new CycleInsightsQuery(cycle.Id, 6, "cycle", null, null, [core.Id], null));

        result.Should().NotBeNull();
        result!.ByRepo.Should().ContainSingle();
        result.ByRepo[0].RepositoryId.Should().Be(core.Id);
    }

    [Fact]
    public async Task GetInsightsAsync_ByRepo_PrefersNativeGitHubIssueTypeOverLabels()
    {
        var fixture = new Fixture();
        var now = DateTimeOffset.UtcNow;
        var cycle = fixture.AddCycle("Pitch 26-2", now.UtcDateTime.AddDays(-30), now.UtcDateTime.AddDays(20));
        var core = fixture.AddRepository("benevia/core");

        fixture.AddIssue(
            core.Id,
            IssueState.Open,
            createdAt: now.AddDays(-5),
            labelNames: ["type:task"],
            gitHubIssueType: "Bug");

        var result = await fixture.Service.GetInsightsAsync(TenantId, new CycleInsightsQuery(cycle.Id, 6, "cycle", null, null, null, null));

        result.Should().NotBeNull();
        var coreRow = result!.ByRepo.Single(r => r.RepositoryFullName == "benevia/core");
        coreRow.TasksOpen.Should().Be(0);
        coreRow.BugsOpen.Should().Be(1);
        result.Type.TasksTotal.Should().Be(0);
        result.Type.BugsTotal.Should().Be(1);
    }

    [Fact]
    public async Task GetInsightsAsync_ByRepoFeatureAndCooldown_SplitsByPeriod()
    {
        var fixture = new Fixture();
        var now = DateTimeOffset.UtcNow;
        // FeatureStart = now-60d, FeatureEnd = now-17d (cooldownEnd-7), CooldownEnd = now-10d
        var cycle = fixture.AddCycle("Pitch 26-3", now.UtcDateTime.AddDays(-60), now.UtcDateTime.AddDays(-10));
        var repo = fixture.AddRepository("benevia/core");

        // Issue in feature period (created before FeatureEnd)
        fixture.AddIssue(repo.Id, IssueState.Closed,
            createdAt: now.AddDays(-40),
            closedAt: now.AddDays(-30),
            labelNames: ["type:task"]);

        // Issue exactly at FeatureEnd boundary → belongs to feature
        fixture.AddIssue(repo.Id, IssueState.Open,
            createdAt: new DateTimeOffset(cycle.FeatureEndUtc, TimeSpan.Zero),
            labelNames: ["type:bug"]);

        // Issue in cooldown period (created day after FeatureEnd)
        fixture.AddIssue(repo.Id, IssueState.Closed,
            createdAt: new DateTimeOffset(cycle.FeatureEndUtc, TimeSpan.Zero).AddDays(1).AddHours(1),
            closedAt: now.AddDays(-11),
            labelNames: ["type:bug"]);

        var result = await fixture.Service.GetInsightsAsync(TenantId, new CycleInsightsQuery(cycle.Id, 6, "cycle", null, null, null, null));

        result.Should().NotBeNull();

        // Feature: 1 task closed within period (T·C) + 1 bug still open (T·O on feature bug)
        var featureRow = result!.ByRepoFeature.Single(r => r.RepositoryFullName == "benevia/core");
        featureRow.TasksOpen.Should().Be(0);   // task was closed
        featureRow.TasksClosed.Should().Be(1);
        featureRow.BugsOpen.Should().Be(1);    // bug still open today
        featureRow.BugsClosed.Should().Be(0);

        // Cooldown: 1 bug closed in cooldown (T·C), not currently open
        var cooldownRow = result.ByRepoCooldown.Single(r => r.RepositoryFullName == "benevia/core");
        cooldownRow.TasksClosed.Should().Be(0);
        cooldownRow.TasksOpen.Should().Be(0);
        cooldownRow.BugsOpen.Should().Be(0);   // bug was closed before now
        cooldownRow.BugsClosed.Should().Be(1);

        // Full cycle: 1 task T·C + 1 bug T·O (feature) + 1 bug T·C (cooldown)
        var fullRow = result.ByRepo.Single(r => r.RepositoryFullName == "benevia/core");
        fullRow.TasksOpen.Should().Be(0);
        fullRow.TasksClosed.Should().Be(1);
        fullRow.BugsOpen.Should().Be(1);
        fullRow.BugsClosed.Should().Be(1);
    }

    private sealed class Fixture
    {
        public FakeCycleRepository Cycles { get; } = new();
        public FakeTeamMembershipRepository Memberships { get; } = new();
        public FakeRepoRepository Repositories { get; } = new();
        public FakeIssueRepo Issues { get; } = new();
        public FakeSettingsRepo Settings { get; } = new();

        public ICycleInsightsService Service => new CycleInsightsService(
            Cycles, Memberships, Repositories, Issues, Settings);

        public Repository AddRepository(string fullName)
        {
            var repository = new Repository
            {
                Id = Guid.NewGuid(),
                TenantId = TenantId,
                FullName = fullName,
                Name = fullName.Split('/').Last(),
                GitHubId = Random.Shared.NextInt64(1, long.MaxValue),
            };
            Repositories.Items.Add(repository);
            return repository;
        }

        public Cycle AddCycle(string name, DateTime startUtc, DateTime cooldownEndUtc)
        {
            var cycle = new Cycle
            {
                Id = Guid.NewGuid(),
                TenantId = TenantId,
                Name = name,
                CycleKey = name.ToLowerInvariant().Replace(' ', '-'),
                FeatureStartUtc = startUtc,
                FeatureEndUtc = cooldownEndUtc.AddDays(-7),
                CooldownEndUtc = cooldownEndUtc,
            };
            Cycles.Items.Add(cycle);
            return cycle;
        }

        public Issue AddIssue(
            Guid repoId,
            IssueState state,
            DateTimeOffset createdAt,
            DateTimeOffset? closedAt = null,
            string[]? labelNames = null,
            bool isPullRequest = false,
            string? gitHubIssueType = null)
        {
            var labels = (labelNames ?? [])
                .Select(name => new Label
                {
                    Id = Guid.NewGuid(),
                    Name = name,
                    Color = "888888",
                    RepositoryId = repoId,
                }).ToList();

            var issue = new Issue
            {
                Id = Guid.NewGuid(),
                RepositoryId = repoId,
                Title = "issue",
                State = state,
                IsPullRequest = isPullRequest,
                AuthorLogin = "octocat",
                AssigneeLogins = [],
                CreatedAt = createdAt,
                ClosedAt = closedAt,
                UpdatedAt = closedAt ?? createdAt,
                Labels = labels,
                GitHubIssueType = gitHubIssueType,
            };
            Issues.Items.Add(issue);
            return issue;
        }
    }

    private sealed class FakeCycleRepository : ICycleRepository
    {
        public List<Cycle> Items { get; } = new();
        public Task<Cycle?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));
        public Task<IReadOnlyList<Cycle>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Cycle>>(Items.Where(x => x.TenantId == tenantId).ToList());
        public Task<Cycle?> GetCurrentAsync(Guid tenantId, DateTime asOfUtc, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.FirstOrDefault(x => x.TenantId == tenantId && x.FeatureStartUtc <= asOfUtc && asOfUtc <= x.CooldownEndUtc));
        public Task<Cycle?> GetEnclosingAsync(Guid tenantId, DateTime asOfUtc, CancellationToken cancellationToken = default)
            => GetCurrentAsync(tenantId, asOfUtc, cancellationToken);
        public Task AddAsync(Cycle cycle, CancellationToken cancellationToken = default) { Items.Add(cycle); return Task.CompletedTask; }
        public Task UpdateAsync(Cycle cycle, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task DeleteAsync(Guid id, CancellationToken cancellationToken = default) { Items.RemoveAll(x => x.Id == id); return Task.CompletedTask; }
    }

    private sealed class FakeTeamMembershipRepository : ITeamMembershipRepository
    {
        public List<TeamMembership> Items { get; } = new();
        public Task<IReadOnlyList<TeamMembership>> ListByTeamAndCycleAsync(Guid teamId, Guid cycleId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<TeamMembership>>(Items.Where(x => x.TeamId == teamId && x.CycleId == cycleId).ToList());
        public Task<IReadOnlyList<TeamMembership>> ListByTenantAndCycleAsync(Guid tenantId, Guid cycleId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<TeamMembership>>(Items.Where(x => x.TenantId == tenantId && x.CycleId == cycleId).ToList());
        public Task ReplaceForTeamAndCycleAsync(Guid teamId, Guid cycleId, IReadOnlyCollection<string> gitHubLogins, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task DeleteByTeamAsync(Guid teamId, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task DeleteByCycleAsync(Guid cycleId, CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    private sealed class FakeRepoRepository : IRepositoryRepository
    {
        public List<Repository> Items { get; } = new();
        public Task<Repository?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));
        public Task<IReadOnlyList<Repository>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Repository>>(Items.Where(x => x.TenantId == tenantId).ToList());
        public Task UpsertRangeAsync(IEnumerable<Repository> repositories, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task UpdateLastSyncAtAsync(Guid repositoryId, DateTimeOffset lastSyncAt, CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    private sealed class FakeIssueRepo : IIssueRepository
    {
        public List<Issue> Items { get; } = new();
        public Task<Issue?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));
        public Task<IReadOnlyList<Issue>> ListByRepositoryAsync(Guid repositoryId, int skip, int take, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Issue>>(Items.Where(x => x.RepositoryId == repositoryId).Skip(skip).Take(take).ToList());
        public Task<IReadOnlyList<Issue>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Issue>>(Items.Where(x => repositoryIds.Contains(x.RepositoryId)).ToList());
        public Task<IReadOnlyDictionary<Guid, int>> CountByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyDictionary<Guid, int>>(Items.GroupBy(x => x.RepositoryId).ToDictionary(g => g.Key, g => g.Count()));
        public Task UpsertRangeAsync(IEnumerable<Issue> issues, CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    private sealed class FakeSettingsRepo : IIssueClassificationSettingsRepository
    {
        private IssueClassificationSettings? _record;
        public Task<IssueClassificationSettings> GetOrCreateAsync(Guid tenantId, CancellationToken cancellationToken = default)
        {
            _record ??= new IssueClassificationSettings
            {
                Id = Guid.NewGuid(),
                TenantId = tenantId,
                BugLabels = ["type:bug"],
                TaskLabels = ["type:task"],
                FeatureLabels = ["type:feature"],
                BugFallbackEnabled = true,
                BugFallbackKeywords = ["regression", "customer-reported", "error-log"],
                PriorityP0Label = "p0",
                PriorityP1Label = "p1",
                PriorityP2Label = "p2",
            };
            return Task.FromResult(_record);
        }
        public Task UpdateAsync(IssueClassificationSettings settings, CancellationToken cancellationToken = default) => Task.CompletedTask;
    }
}
