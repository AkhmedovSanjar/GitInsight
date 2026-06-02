using FluentAssertions;
using GitInsight.Application.Interfaces;
using GitInsight.Application.Services;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Tests;

public sealed class DeliveryMetricsServiceTests
{
    private static readonly Guid TenantId = Guid.Parse("11111111-1111-1111-1111-111111111111");

    [Fact]
    public async Task GetMetricsAsync_LastThirty_AppliesCountingModel()
    {
        var fixture = new Fixture();
        var repo = fixture.AddRepository("benevia/erp");

        // open before period, still open at end - counts as open-at-end
        fixture.AddIssue(repo.Id, IssueState.Open, createdDaysAgo: 60, labelNames: ["type:bug"]);

        // closed inside period - counts as closed-in-period
        fixture.AddIssue(repo.Id, IssueState.Closed, createdDaysAgo: 50, closedDaysAgo: 5, labelNames: ["type:bug"]);

        // closed before period - excluded
        fixture.AddIssue(repo.Id, IssueState.Closed, createdDaysAgo: 90, closedDaysAgo: 60, labelNames: ["type:bug"]);

        // open task created within period
        fixture.AddIssue(repo.Id, IssueState.Open, createdDaysAgo: 10, labelNames: ["type:task"]);

        // pull request - excluded entirely
        fixture.AddIssue(repo.Id, IssueState.Open, createdDaysAgo: 10, labelNames: ["type:task"], isPullRequest: true);

        var result = await fixture.Service.GetMetricsAsync(TenantId, new DeliveryMetricsQuery("last_30", null, null, null, null, null));

        result.Cards.BugsOpen.Should().Be(1);
        result.Cards.BugsClosed.Should().Be(1);
        result.Cards.BugsTotal.Should().Be(2);
        result.Cards.TasksOpen.Should().Be(1);
        result.Cards.TasksClosed.Should().Be(0);
        result.Cards.TasksTotal.Should().Be(1);
    }

    [Fact]
    public async Task GetMetricsAsync_Custom_FiltersByDateRange()
    {
        var fixture = new Fixture();
        var repo = fixture.AddRepository("benevia/core");

        var anchor = DateTimeOffset.UtcNow.AddDays(-100);
        fixture.AddIssue(repo.Id, IssueState.Closed, createdAt: anchor, closedAt: anchor.AddDays(5), labelNames: ["type:bug"]);
        fixture.AddIssue(repo.Id, IssueState.Closed, createdAt: anchor, closedAt: anchor.AddDays(50), labelNames: ["type:bug"]);

        var query = new DeliveryMetricsQuery(
            "custom",
            null,
            anchor.AddDays(-1),
            anchor.AddDays(10),
            null,
            null);

        var result = await fixture.Service.GetMetricsAsync(TenantId, query);

        result.Cards.BugsClosed.Should().Be(1);
    }

    [Fact]
    public async Task GetMetricsAsync_RepoFilter_RestrictsToSelectedRepos()
    {
        var fixture = new Fixture();
        var core = fixture.AddRepository("benevia/core");
        var erp = fixture.AddRepository("benevia/erp");

        fixture.AddIssue(core.Id, IssueState.Open, createdDaysAgo: 5, labelNames: ["type:bug"]);
        fixture.AddIssue(erp.Id, IssueState.Open, createdDaysAgo: 5, labelNames: ["type:bug"]);

        var query = new DeliveryMetricsQuery("last_30", null, null, null, [core.Id], null);
        var result = await fixture.Service.GetMetricsAsync(TenantId, query);

        result.Cards.BugsOpen.Should().Be(1);
        result.ByRepo.Should().ContainSingle();
        result.ByRepo[0].RepositoryFullName.Should().Be("benevia/core");
    }

    [Fact]
    public async Task GetMetricsAsync_GroupsByTeamUsingCycleMembership()
    {
        var fixture = new Fixture();
        var repo = fixture.AddRepository("benevia/erp");
        var cycle = fixture.AddCycle("Pitch 26-1", DateTime.UtcNow.AddDays(-30), DateTime.UtcNow.AddDays(30));
        var mobile = fixture.AddTeam("Mobile");
        fixture.AddMembership(mobile.Id, cycle.Id, "alice");

        fixture.AddIssue(repo.Id, IssueState.Open, createdDaysAgo: 5, labelNames: ["type:bug"], assignee: "alice");
        fixture.AddIssue(repo.Id, IssueState.Open, createdDaysAgo: 5, labelNames: ["type:task"], assignee: "bob");

        var result = await fixture.Service.GetMetricsAsync(TenantId, new DeliveryMetricsQuery("cycle", cycle.Id, null, null, null, null));

        result.ByTeam.Should().Contain(t => t.TeamName == "Mobile" && t.BugsOpen == 1);
        result.ByTeam.Should().Contain(t => t.TeamName == "Unassigned" && t.TasksOpen == 1);
    }

    [Fact]
    public async Task GetMetricsAsync_LabelBreakdownIncludesLabelsSortedByVolume()
    {
        var fixture = new Fixture();
        var repo = fixture.AddRepository("benevia/core");

        fixture.AddIssue(repo.Id, IssueState.Open, createdDaysAgo: 5, labelNames: ["type:bug", "customer"]);
        fixture.AddIssue(repo.Id, IssueState.Open, createdDaysAgo: 5, labelNames: ["type:task", "customer"]);
        fixture.AddIssue(repo.Id, IssueState.Open, createdDaysAgo: 5, labelNames: ["team:core"]);

        var result = await fixture.Service.GetMetricsAsync(TenantId, new DeliveryMetricsQuery("last_30", null, null, null, null, null));

        result.ByLabel.Select(x => x.LabelName).Should().ContainInOrder("customer", "team:core");
        result.ByLabel.First(x => x.LabelName == "customer").Total.Should().Be(2);
    }

    [Fact]
    public async Task GetMetricsAsync_LabelBreakdownCountsEveryIssueLabelWithinPeriod()
    {
        var fixture = new Fixture();
        var repo = fixture.AddRepository("benevia/core");

        fixture.AddIssue(repo.Id, IssueState.Open, createdDaysAgo: 5, labelNames: ["type:bug", "customer"]);
        fixture.AddIssue(repo.Id, IssueState.Closed, createdDaysAgo: 20, closedDaysAgo: 2, labelNames: ["type:task", "customer"]);
        fixture.AddIssue(repo.Id, IssueState.Closed, createdDaysAgo: 60, closedDaysAgo: 45, labelNames: ["stale"]);
        fixture.AddIssue(repo.Id, IssueState.Open, createdDaysAgo: 5, labelNames: ["customer"], isPullRequest: true);

        var result = await fixture.Service.GetMetricsAsync(TenantId, new DeliveryMetricsQuery("last_30", null, null, null, null, null));

        result.ByLabel.Should().Contain(row =>
            row.LabelName == "customer" &&
            row.Open == 1 &&
            row.Closed == 1 &&
            row.Total == 2);
        result.ByLabel.Should().NotContain(row => row.LabelName == "stale");
    }

    [Fact]
    public async Task GetMetricsAsync_AgingBuckets_AreCumulativeAndExcludeClosed()
    {
        var fixture = new Fixture();
        var repo = fixture.AddRepository("benevia/core");

        fixture.AddIssue(repo.Id, IssueState.Open, createdDaysAgo: 3, labelNames: ["type:task"]);
        fixture.AddIssue(repo.Id, IssueState.Open, createdDaysAgo: 10, labelNames: ["type:task"]);
        fixture.AddIssue(repo.Id, IssueState.Open, createdDaysAgo: 20, labelNames: ["type:bug"]);
        fixture.AddIssue(repo.Id, IssueState.Open, createdDaysAgo: 35, labelNames: ["type:bug"]);
        fixture.AddIssue(repo.Id, IssueState.Open, createdDaysAgo: 50, labelNames: ["type:bug"]);
        fixture.AddIssue(repo.Id, IssueState.Open, createdDaysAgo: 100, labelNames: ["type:bug"]);
        fixture.AddIssue(repo.Id, IssueState.Closed, createdDaysAgo: 60, closedDaysAgo: 5, labelNames: ["type:bug"]);

        var result = await fixture.Service.GetMetricsAsync(TenantId, new DeliveryMetricsQuery("last_30", null, null, null, null, null));

        result.Aging.Days7.Should().Be(1);
        result.Aging.Days14.Should().Be(2);
        result.Aging.Days28.Should().Be(3);
        result.Aging.Days42.Should().Be(4);
        result.Aging.Days56.Should().Be(5);
        result.Aging.TotalOpen.Should().Be(6);
    }

    [Fact]
    public async Task GetMetricsAsync_CardBuckets_CountTasksAndBugsByCumulativeWindow()
    {
        var fixture = new Fixture();
        var repo = fixture.AddRepository("benevia/erp");

        fixture.AddIssue(repo.Id, IssueState.Open, createdDaysAgo: 3, labelNames: ["type:task"]);
        fixture.AddIssue(repo.Id, IssueState.Closed, createdDaysAgo: 30, closedDaysAgo: 10, labelNames: ["type:task"]);
        fixture.AddIssue(repo.Id, IssueState.Closed, createdDaysAgo: 70, closedDaysAgo: 50, labelNames: ["type:bug"]);

        var result = await fixture.Service.GetMetricsAsync(TenantId, new DeliveryMetricsQuery("last_30", null, null, null, null, null));

        result.CardBuckets.TasksOpen.Days7.Should().Be(1);
        result.CardBuckets.TasksOpen.Days56.Should().Be(1);
        result.CardBuckets.TasksClosed.Days7.Should().Be(0);
        result.CardBuckets.TasksClosed.Days14.Should().Be(1);
        result.CardBuckets.TasksTotal.Days14.Should().Be(2);
        result.CardBuckets.BugsClosed.Days42.Should().Be(0);
        result.CardBuckets.BugsClosed.Days56.Should().Be(1);
    }

    private sealed class Fixture
    {
        public FakeCycleRepository Cycles { get; } = new();
        public FakeTeamRepository Teams { get; } = new();
        public FakeTeamMembershipRepository Memberships { get; } = new();
        public FakeRepoRepository Repositories { get; } = new();
        public FakeIssueRepo Issues { get; } = new();
        public FakeSettingsRepo Settings { get; } = new();

        public IDeliveryMetricsService Service => new DeliveryMetricsService(
            Cycles, Teams, Memberships, Repositories, Issues, Settings);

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

        public Team AddTeam(string name)
        {
            var team = new Team
            {
                Id = Guid.NewGuid(),
                TenantId = TenantId,
                Name = name,
                ColorHex = "#3B82F6",
                SortOrder = Teams.Items.Count + 1,
            };
            Teams.Items.Add(team);
            return team;
        }

        public void AddMembership(Guid teamId, Guid cycleId, string login)
            => Memberships.Items.Add(new TeamMembership
            {
                Id = Guid.NewGuid(),
                TenantId = TenantId,
                TeamId = teamId,
                CycleId = cycleId,
                GitHubLogin = login,
            });

        public Issue AddIssue(
            Guid repoId,
            IssueState state,
            int? createdDaysAgo = null,
            int? closedDaysAgo = null,
            DateTimeOffset? createdAt = null,
            DateTimeOffset? closedAt = null,
            string[]? labelNames = null,
            string? assignee = null,
            bool isPullRequest = false)
        {
            var created = createdAt ?? DateTimeOffset.UtcNow.AddDays(-(createdDaysAgo ?? 5));
            DateTimeOffset? closed = closedAt;
            if (closed is null && state == IssueState.Closed)
            {
                closed = DateTimeOffset.UtcNow.AddDays(-(closedDaysAgo ?? 1));
            }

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
                AssigneeLogins = assignee is null ? [] : [assignee],
                CreatedAt = created,
                ClosedAt = closed,
                UpdatedAt = closed ?? created,
                Labels = labels,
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

    private sealed class FakeTeamRepository : ITeamRepository
    {
        public List<Team> Items { get; } = new();
        public Task<Team?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));
        public Task<IReadOnlyList<Team>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Team>>(Items.Where(x => x.TenantId == tenantId).OrderBy(x => x.SortOrder).ToList());
        public Task<int> GetNextSortOrderAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.Count + 1);
        public Task AddAsync(Team team, CancellationToken cancellationToken = default) { Items.Add(team); return Task.CompletedTask; }
        public Task UpdateAsync(Team team, CancellationToken cancellationToken = default) => Task.CompletedTask;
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
