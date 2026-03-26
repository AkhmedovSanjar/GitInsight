using FluentAssertions;
using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Application.Services;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Tests;

public sealed class DashboardServiceTests
{
    [Fact]
    public async Task CreateDashboardAsync_CreatesDashboard()
    {
        var fixture = new DashboardServiceFixture();

        var result = await fixture.Service.CreateDashboardAsync(
            fixture.TenantId,
            new CreateDashboardRequest(null, "Main", null, "Overview", "Bar", "All", "AllIssues", [], true, [], []));

        result.Name.Should().Be("Main");
        result.SubDashboardId.Should().NotBeEmpty();
    }

    [Fact]
    public async Task CreateDashboardAsync_AssignsDashboardToSystemDefaultSubDashboard_WhenNoSubDashboardProvided()
    {
        var fixture = new DashboardServiceFixture();

        var dashboard = await fixture.Service.CreateDashboardAsync(
            fixture.TenantId,
            new CreateDashboardRequest(null, "Main", null, "Overview", "Bar", "All", "AllIssues", [], true, [], []));

        dashboard.SubDashboardId.Should().NotBeEmpty();
        fixture.SubDashboards.Items.Should().ContainSingle(item => item.IsSystemDefault && item.Id == dashboard.SubDashboardId);
    }

    [Fact]
    public async Task ListDashboardsAsync_FiltersBySubDashboardId()
    {
        var fixture = new DashboardServiceFixture();
        var alpha = fixture.AddSubDashboard("Alpha");
        var beta = fixture.AddSubDashboard("Beta");

        await fixture.Service.CreateDashboardAsync(
            fixture.TenantId,
            new CreateDashboardRequest(alpha.Id, "Alpha Board", null, "Overview", "Bar", "All", "AllIssues", [], true, [], []));
        await fixture.Service.CreateDashboardAsync(
            fixture.TenantId,
            new CreateDashboardRequest(beta.Id, "Beta Board", null, "Overview", "Bar", "All", "AllIssues", [], true, [], []));

        var dashboards = await fixture.Service.ListDashboardsAsync(fixture.TenantId, alpha.Id);

        dashboards.Should().ContainSingle();
        dashboards[0].Name.Should().Be("Alpha Board");
        dashboards[0].SubDashboardId.Should().Be(alpha.Id);
    }

    [Fact]
    public async Task GetDashboardMetricsAsync_ExcludesPullRequestsFromIssueCounts()
    {
        var fixture = new DashboardServiceFixture();
        var repository = fixture.AddRepository("platform/api");

        fixture.Issues.Items.AddRange(
            CreateIssue(repository.Id, 1, "Open bug", IssueState.Open, false, labelNames: ["bug"]),
            CreateIssue(repository.Id, 2, "Closed task", IssueState.Closed, false),
            CreateIssue(repository.Id, 3, "Open task", IssueState.Open, false),
            CreateIssue(repository.Id, 4, "Fix branch", IssueState.Open, true, labelNames: ["bug"]),
            CreateIssue(repository.Id, 5, "Release PR", IssueState.Closed, true));

        var dashboard = await fixture.Service.CreateDashboardAsync(
            fixture.TenantId,
            new CreateDashboardRequest(null, "Overview", null, "Overview", "Bar", "All", "AllIssues", [], true, [repository.Id], []));

        var metrics = await fixture.Service.GetDashboardMetricsAsync(dashboard.Id);

        metrics.Should().NotBeNull();
        metrics!.IssueCounts.Total.Should().Be(3);
        metrics.IssueCounts.Open.Should().Be(2);
        metrics.IssueCounts.Closed.Should().Be(1);
        metrics.IssueCounts.PullRequests.Should().Be(2);
    }

    [Fact]
    public async Task GetDashboardIssuesAsync_BugType_ExcludesPullRequests()
    {
        var fixture = new DashboardServiceFixture();
        var repository = fixture.AddRepository("platform/web");

        fixture.Issues.Items.AddRange(
            CreateIssue(repository.Id, 7, "Bug in dashboard", IssueState.Open, false, labelNames: ["bug"]),
            CreateIssue(repository.Id, 8, "Bug fix PR", IssueState.Open, true, labelNames: ["bug"]));

        var dashboard = await fixture.Service.CreateDashboardAsync(
            fixture.TenantId,
            new CreateDashboardRequest(null, "Bugs", null, "Overview", "Issues", "Bug", "AllIssues", [], true, [repository.Id], []));

        var result = await fixture.Service.GetDashboardIssuesAsync(dashboard.Id);

        result.Should().NotBeNull();
        result!.Total.Should().Be(1);
        result.Items.Should().ContainSingle();
        result.Items[0].IsPullRequest.Should().BeFalse();
        result.Items[0].Url.Should().EndWith("/issues/7");
    }

    [Fact]
    public async Task GetDashboardIssuesAsync_PullRequestType_ReturnsOnlyPullRequests()
    {
        var fixture = new DashboardServiceFixture();
        var repository = fixture.AddRepository("platform/mobile");

        fixture.Issues.Items.AddRange(
            CreateIssue(repository.Id, 11, "Normal issue", IssueState.Open, false),
            CreateIssue(repository.Id, 12, "Feature PR", IssueState.Open, true));

        var dashboard = await fixture.Service.CreateDashboardAsync(
            fixture.TenantId,
            new CreateDashboardRequest(null, "PRs", null, "Overview", "Issues", "PullRequest", "AllIssues", [], true, [repository.Id], []));

        var result = await fixture.Service.GetDashboardIssuesAsync(dashboard.Id);

        result.Should().NotBeNull();
        result!.Total.Should().Be(1);
        result.Items.Should().ContainSingle();
        result.Items[0].IsPullRequest.Should().BeTrue();
        result.Items[0].Url.Should().EndWith("/pull/12");
    }

    [Fact]
    public async Task GetDashboardIssuesAsync_OpenBugAndClosedTaskTypes_ReturnExpectedFilteredIssues()
    {
        var fixture = new DashboardServiceFixture();
        var repository = fixture.AddRepository("platform/tasks");

        fixture.Issues.Items.AddRange(
            CreateIssue(repository.Id, 31, "Open production bug", IssueState.Open, false, labelNames: ["bug"]),
            CreateIssue(repository.Id, 32, "Closed backlog task", IssueState.Closed, false, labelNames: ["task"]),
            CreateIssue(repository.Id, 33, "Open chore item", IssueState.Open, false, body: "todo: refresh docs"),
            CreateIssue(repository.Id, 34, "Task PR", IssueState.Closed, true, labelNames: ["task"]));

        var openBugDashboard = await fixture.Service.CreateDashboardAsync(
            fixture.TenantId,
            new CreateDashboardRequest(null, "Open Bugs", null, "Quality", "Issues", "OpenBug", "AllIssues", [], true, [repository.Id], []));
        var closedTaskDashboard = await fixture.Service.CreateDashboardAsync(
            fixture.TenantId,
            new CreateDashboardRequest(null, "Closed Tasks", null, "Team", "Issues", "ClosedTask", "AllIssues", [], true, [repository.Id], []));

        var openBugResult = await fixture.Service.GetDashboardIssuesAsync(openBugDashboard.Id);
        var closedTaskResult = await fixture.Service.GetDashboardIssuesAsync(closedTaskDashboard.Id);

        openBugResult.Should().NotBeNull();
        openBugResult!.Total.Should().Be(1);
        openBugResult.Items.Single().Number.Should().Be(31);

        closedTaskResult.Should().NotBeNull();
        closedTaskResult!.Total.Should().Be(1);
        closedTaskResult.Items.Single().Number.Should().Be(32);
    }

    [Fact]
    public async Task GetDashboardMetricsAsync_TaskType_ExcludesPullRequestsAndUsesTaskLikeFallbackMatching()
    {
        var fixture = new DashboardServiceFixture();
        var repository = fixture.AddRepository("platform/ops");

        fixture.Issues.Items.AddRange(
            CreateIssue(repository.Id, 41, "Chore: clean alerts", IssueState.Open, false),
            CreateIssue(repository.Id, 42, "Task label item", IssueState.Closed, false, labelNames: ["task"]),
            CreateIssue(repository.Id, 43, "Task pull request", IssueState.Open, true, labelNames: ["task"]));

        var dashboard = await fixture.Service.CreateDashboardAsync(
            fixture.TenantId,
            new CreateDashboardRequest(null, "Tasks", null, "Overview", "Bar", "Task", "AllIssues", [], true, [repository.Id], []));

        var metrics = await fixture.Service.GetDashboardMetricsAsync(dashboard.Id);

        metrics.Should().NotBeNull();
        metrics!.IssueCounts.Total.Should().Be(2);
        metrics.IssueCounts.Open.Should().Be(1);
        metrics.IssueCounts.Closed.Should().Be(1);
        metrics.IssueCounts.PullRequests.Should().Be(1);
    }

    [Fact]
    public async Task GetDashboardMetricsAsync_IssueMatrix_BuildsFixedBugTaskWindowsWithBugPrecedence()
    {
        var fixture = new DashboardServiceFixture();
        var repository = fixture.AddRepository("platform/matrix");
        var now = DateTimeOffset.UtcNow;
        var matrixLabelId = Guid.NewGuid();

        fixture.Issues.Items.AddRange(
            CreateIssue(repository.Id, 51, "Payment bug", IssueState.Open, false, labelNames: ["bug", "matrix"], createdAt: now.AddDays(-5), labelIds: [Guid.NewGuid(), matrixLabelId]),
            CreateIssue(repository.Id, 52, "Create follow-up task", IssueState.Open, false, labelNames: ["task", "matrix"], createdAt: now.AddDays(-10), labelIds: [Guid.NewGuid(), matrixLabelId]),
            CreateIssue(repository.Id, 53, "Resolved regression bug", IssueState.Closed, false, labelNames: ["bug", "matrix"], createdAt: now.AddDays(-12), closedAt: now.AddDays(-3), labelIds: [Guid.NewGuid(), matrixLabelId]),
            CreateIssue(repository.Id, 54, "Closed docs task", IssueState.Closed, false, labelNames: ["task", "matrix"], createdAt: now.AddDays(-25), closedAt: now.AddDays(-8), labelIds: [Guid.NewGuid(), matrixLabelId]),
            CreateIssue(repository.Id, 55, "Bug and task overlap", IssueState.Open, false, labelNames: ["bug", "task", "matrix"], createdAt: now.AddDays(-20), labelIds: [Guid.NewGuid(), Guid.NewGuid(), matrixLabelId]),
            CreateIssue(repository.Id, 56, "Chore backlog", IssueState.Open, false, body: "todo: refresh onboarding", labelNames: ["matrix"], createdAt: now.AddDays(-40), labelIds: [matrixLabelId]),
            CreateIssue(repository.Id, 57, "Matrix PR", IssueState.Closed, true, labelNames: ["bug", "matrix"], createdAt: now.AddDays(-3), closedAt: now.AddDays(-2), labelIds: [Guid.NewGuid(), matrixLabelId]),
            CreateIssue(repository.Id, 58, "Legacy production bug", IssueState.Closed, false, labelNames: ["bug", "matrix"], createdAt: now.AddDays(-70), closedAt: now.AddDays(-6), labelIds: [Guid.NewGuid(), matrixLabelId]),
            CreateIssue(repository.Id, 59, "Recent docs task", IssueState.Closed, false, labelNames: ["task", "matrix"], createdAt: now.AddDays(-2), closedAt: now.AddDays(-1), labelIds: [Guid.NewGuid(), matrixLabelId]));

        var dashboard = await fixture.Service.CreateDashboardAsync(
            fixture.TenantId,
            new CreateDashboardRequest(null, "Issue Matrix", null, "Metrics", "IssueMatrix", "OpenTask", "AnySelectedLabel", [matrixLabelId], false, [repository.Id], []));

        var metrics = await fixture.Service.GetDashboardMetricsAsync(dashboard.Id);

        metrics.Should().NotBeNull();
        metrics!.IssueMatrix.Should().HaveCount(3);

        var twoWeeks = metrics.IssueMatrix.Single(item => item.PeriodKey == "2w");
        twoWeeks.BugOpenCount.Should().Be(2);
        twoWeeks.BugClosedCount.Should().Be(2);
        twoWeeks.TaskOpenCount.Should().Be(2);
        twoWeeks.TaskClosedCount.Should().Be(2);
        twoWeeks.OpenTotal.Should().Be(4);
        twoWeeks.ClosedTotal.Should().Be(4);
        twoWeeks.BugOpenPercentage.Should().BeApproximately(0.5, 0.001);
        twoWeeks.TaskOpenPercentage.Should().BeApproximately(0.5, 0.001);
        twoWeeks.BugClosedPercentage.Should().BeApproximately(0.5, 0.001);
        twoWeeks.TaskClosedPercentage.Should().BeApproximately(0.5, 0.001);

        var oneMonth = metrics.IssueMatrix.Single(item => item.PeriodKey == "1m");
        oneMonth.BugOpenCount.Should().Be(3);
        oneMonth.BugClosedCount.Should().Be(2);
        oneMonth.TaskOpenCount.Should().Be(3);
        oneMonth.TaskClosedCount.Should().Be(2);
        oneMonth.OpenTotal.Should().Be(6);
        oneMonth.ClosedTotal.Should().Be(4);
        oneMonth.BugOpenPercentage.Should().BeApproximately(0.5, 0.001);
        oneMonth.TaskOpenPercentage.Should().BeApproximately(0.5, 0.001);
        oneMonth.BugClosedPercentage.Should().BeApproximately(0.5, 0.001);
        oneMonth.TaskClosedPercentage.Should().BeApproximately(0.5, 0.001);

        var threeMonths = metrics.IssueMatrix.Single(item => item.PeriodKey == "3m");
        threeMonths.BugOpenCount.Should().Be(4);
        threeMonths.BugClosedCount.Should().Be(2);
        threeMonths.TaskOpenCount.Should().Be(4);
        threeMonths.TaskClosedCount.Should().Be(2);
        threeMonths.OpenTotal.Should().Be(8);
        threeMonths.ClosedTotal.Should().Be(4);
        threeMonths.BugOpenPercentage.Should().BeApproximately(0.5, 0.001);
        threeMonths.TaskOpenPercentage.Should().BeApproximately(0.5, 0.001);
        threeMonths.BugClosedPercentage.Should().BeApproximately(0.5, 0.001);
        threeMonths.TaskClosedPercentage.Should().BeApproximately(0.5, 0.001);
    }

    [Fact]
    public async Task GetDashboardMetricsAsync_IssueMatrix_CountsOlderIssuesThatCloseInsideTheWindow()
    {
        var fixture = new DashboardServiceFixture();
        var repository = fixture.AddRepository("platform/matrix-older-close");
        var now = DateTimeOffset.UtcNow;

        fixture.Issues.Items.Add(
            CreateIssue(repository.Id, 71, "Historic bug", IssueState.Closed, false, labelNames: ["bug"], createdAt: now.AddDays(-120), closedAt: now.AddDays(-4)));

        var dashboard = await fixture.Service.CreateDashboardAsync(
            fixture.TenantId,
            new CreateDashboardRequest(null, "Issue Matrix", null, "Metrics", "IssueMatrix", "All", "AllIssues", [], false, [repository.Id], []));

        var metrics = await fixture.Service.GetDashboardMetricsAsync(dashboard.Id);

        metrics.Should().NotBeNull();

        var twoWeeks = metrics!.IssueMatrix.Single(item => item.PeriodKey == "2w");
        twoWeeks.BugOpenCount.Should().Be(0);
        twoWeeks.BugClosedCount.Should().Be(1);
        twoWeeks.OpenTotal.Should().Be(0);
        twoWeeks.ClosedTotal.Should().Be(1);
    }

    [Fact]
    public async Task GetDashboardMetricsAsync_IssueMatrix_ReturnsZeroPercentagesWhenOneStatusGroupIsEmpty()
    {
        var fixture = new DashboardServiceFixture();
        var repository = fixture.AddRepository("platform/matrix-zero");

        fixture.Issues.Items.AddRange(
            CreateIssue(repository.Id, 61, "Fresh bug", IssueState.Open, false, labelNames: ["bug"]),
            CreateIssue(repository.Id, 62, "Fresh task", IssueState.Open, false, labelNames: ["task"]));

        var dashboard = await fixture.Service.CreateDashboardAsync(
            fixture.TenantId,
            new CreateDashboardRequest(null, "Issue Matrix Empty Closed", null, "Metrics", "IssueMatrix", "All", "AllIssues", [], false, [repository.Id], []));

        var metrics = await fixture.Service.GetDashboardMetricsAsync(dashboard.Id);

        metrics.Should().NotBeNull();

        var twoWeeks = metrics!.IssueMatrix.Single(item => item.PeriodKey == "2w");
        twoWeeks.ClosedTotal.Should().Be(0);
        twoWeeks.BugClosedPercentage.Should().Be(0);
        twoWeeks.TaskClosedPercentage.Should().Be(0);
    }

    [Fact]
    public async Task GetDashboardMetricsAsync_UsesRepositoriesFromSelectedProjects()
    {
        var fixture = new DashboardServiceFixture();
        var scopedRepository = fixture.AddRepository("platform/erp");
        var unscopedRepository = fixture.AddRepository("platform/ops");
        var project = fixture.AddProject(scopedRepository.Id, "ERP Roadmap");

        fixture.Issues.Items.AddRange(
            CreateIssue(scopedRepository.Id, 21, "Scoped issue", IssueState.Open, false),
            CreateIssue(unscopedRepository.Id, 22, "Unscoped issue", IssueState.Open, false));

        var dashboard = await fixture.Service.CreateDashboardAsync(
            fixture.TenantId,
            new CreateDashboardRequest(null, "Delivery", null, "Delivery", "Bar", "All", "AllIssues", [], true, [], [project.Id]));

        var metrics = await fixture.Service.GetDashboardMetricsAsync(dashboard.Id);

        metrics.Should().NotBeNull();
        metrics!.RepositoryCount.Should().Be(1);
        metrics.ProjectCount.Should().Be(1);
        metrics.IssueCounts.Total.Should().Be(1);
    }

    private static Issue CreateIssue(
        Guid repositoryId,
        int number,
        string title,
        IssueState state,
        bool isPullRequest,
        string[]? labelNames = null,
        string? body = null,
        DateTimeOffset? createdAt = null,
        DateTimeOffset? closedAt = null,
        Guid[]? labelIds = null)
    {
        var issueId = Guid.NewGuid();
        var names = labelNames ?? [];
        var ids = labelIds ?? [];
        var labels = names
            .Select((name, index) => new Label
            {
                Id = index < ids.Length ? ids[index] : Guid.NewGuid(),
                Name = name,
                Color = "ff0000",
                RepositoryId = repositoryId,
            })
            .ToList();

        return new Issue
        {
            Id = issueId,
            RepositoryId = repositoryId,
            GitHubId = number,
            Number = number,
            Title = title,
            Body = body ?? title,
            State = state,
            IsPullRequest = isPullRequest,
            AuthorLogin = "octocat",
            CreatedAt = createdAt ?? DateTimeOffset.UtcNow.AddDays(-7),
            ClosedAt = state == IssueState.Closed ? (closedAt ?? DateTimeOffset.UtcNow.AddDays(-1)) : null,
            UpdatedAt = DateTimeOffset.UtcNow,
            Labels = labels,
            Repository = new Repository
            {
                Id = repositoryId,
                FullName = "platform/repo",
                Name = "repo",
                TenantId = Guid.Empty,
            },
        };
    }

    private sealed class DashboardServiceFixture
    {
        public Guid TenantId { get; } = Guid.NewGuid();
        public FakeDashboardRepository Dashboards { get; } = new();
        public FakeSubDashboardRepository SubDashboards { get; } = new();
        public FakeFolderRepository Folders { get; } = new();
        public FakeIssueRepository Issues { get; } = new();
        public FakeCommitActivityRepository Commits { get; } = new();
        public FakeRepositoryRepository Repositories { get; } = new();
        public FakeProjectRepository Projects { get; } = new();

        public IDashboardService Service => new DashboardService(Dashboards, SubDashboards, Folders, Issues, Commits, Repositories, Projects);

        public Repository AddRepository(string fullName)
        {
            var name = fullName.Split('/').Last();
            var repository = new Repository
            {
                Id = Guid.NewGuid(),
                TenantId = TenantId,
                GitHubId = Random.Shared.NextInt64(1, long.MaxValue),
                Name = name,
                FullName = fullName,
                LastSyncAt = DateTimeOffset.UtcNow,
            };

            Repositories.Items.Add(repository);
            return repository;
        }

        public GitHubProject AddProject(Guid repositoryId, string title)
        {
            var project = new GitHubProject
            {
                Id = Guid.NewGuid(),
                TenantId = TenantId,
                GitHubNodeId = $"PVT_{Guid.NewGuid():N}",
                Title = title,
                Status = "active",
                RepositoryId = repositoryId,
            };

            Projects.Items.Add(project);
            return project;
        }

        public SubDashboard AddSubDashboard(string name, bool isSystemDefault = false)
        {
            var subDashboard = new SubDashboard
            {
                Id = Guid.NewGuid(),
                TenantId = TenantId,
                Name = name,
                SortOrder = SubDashboards.Items.Count,
                IsSystemDefault = isSystemDefault,
                CreatedAt = DateTimeOffset.UtcNow,
                UpdatedAt = DateTimeOffset.UtcNow,
            };

            SubDashboards.Items.Add(subDashboard);
            return subDashboard;
        }
    }

    private sealed class FakeDashboardRepository : IDashboardRepository
    {
        private readonly List<Dashboard> _items = [];

        public Task<Dashboard?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(_items.FirstOrDefault(x => x.Id == id));

        public Task<IReadOnlyList<Dashboard>> ListByTenantAsync(Guid tenantId, Guid? subDashboardId = null, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Dashboard>>(_items.Where(x => x.TenantId == tenantId && (!subDashboardId.HasValue || x.SubDashboardId == subDashboardId.Value)).ToList());

        public Task AddAsync(Dashboard dashboard, CancellationToken cancellationToken = default)
        {
            _items.Add(dashboard);
            return Task.CompletedTask;
        }

        public Task UpdateAsync(Dashboard dashboard, CancellationToken cancellationToken = default)
            => Task.CompletedTask;

        public Task DeleteAsync(Guid dashboardId, CancellationToken cancellationToken = default)
        {
            _items.RemoveAll(x => x.Id == dashboardId);
            return Task.CompletedTask;
        }
    }

    private sealed class FakeSubDashboardRepository : ISubDashboardRepository
    {
        public List<SubDashboard> Items { get; } = [];

        public Task<SubDashboard?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));

        public Task<SubDashboard?> GetSystemDefaultAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.FirstOrDefault(x => x.TenantId == tenantId && x.IsSystemDefault));

        public Task<IReadOnlyList<SubDashboard>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<SubDashboard>>(Items.Where(x => x.TenantId == tenantId).OrderBy(x => x.SortOrder).ToList());

        public Task<int> GetNextSortOrderAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult((Items.Where(x => x.TenantId == tenantId).Select(x => (int?)x.SortOrder).Max() ?? 0) + 1);

        public Task AddAsync(SubDashboard subDashboard, CancellationToken cancellationToken = default)
        {
            Items.Add(subDashboard);
            return Task.CompletedTask;
        }

        public Task UpdateAsync(SubDashboard subDashboard, CancellationToken cancellationToken = default)
            => Task.CompletedTask;

        public Task DeleteAsync(Guid subDashboardId, CancellationToken cancellationToken = default)
        {
            Items.RemoveAll(x => x.Id == subDashboardId);
            return Task.CompletedTask;
        }
    }

    private sealed class FakeFolderRepository : IDashboardFolderRepository
    {
        public Task<DashboardFolder?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult<DashboardFolder?>(null);

        public Task<IReadOnlyList<DashboardFolder>> ListByDashboardAsync(Guid dashboardId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<DashboardFolder>>([]);

        public Task AddAsync(DashboardFolder folder, CancellationToken cancellationToken = default)
            => Task.CompletedTask;

        public Task UpdateAsync(DashboardFolder folder, CancellationToken cancellationToken = default)
            => Task.CompletedTask;

        public Task DeleteAsync(Guid folderId, CancellationToken cancellationToken = default)
            => Task.CompletedTask;
    }

    private sealed class FakeIssueRepository : IIssueRepository
    {
        public List<Issue> Items { get; } = [];

        public Task<Issue?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));

        public Task<IReadOnlyList<Issue>> ListByRepositoryAsync(Guid repositoryId, int skip, int take, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Issue>>(Items
                .Where(x => x.RepositoryId == repositoryId)
                .Skip(skip)
                .Take(take)
                .ToList());

        public Task<IReadOnlyList<Issue>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Issue>>(Items
                .Where(x => repositoryIds.Contains(x.RepositoryId))
                .ToList());

        public Task<IReadOnlyDictionary<Guid, int>> CountByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyDictionary<Guid, int>>(Items
                .Where(x => repositoryIds.Contains(x.RepositoryId))
                .GroupBy(x => x.RepositoryId)
                .ToDictionary(x => x.Key, x => x.Count()));

        public Task UpsertRangeAsync(IEnumerable<Issue> issues, CancellationToken cancellationToken = default)
        {
            Items.Clear();
            Items.AddRange(issues);
            return Task.CompletedTask;
        }
    }

    private sealed class FakeRepositoryRepository : IRepositoryRepository
    {
        public List<Repository> Items { get; } = [];

        public Task<Repository?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));

        public Task<IReadOnlyList<Repository>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Repository>>(Items.Where(x => x.TenantId == tenantId).ToList());

        public Task UpsertRangeAsync(IEnumerable<Repository> repositories, CancellationToken cancellationToken = default)
        {
            Items.Clear();
            Items.AddRange(repositories);
            return Task.CompletedTask;
        }
    }

    private sealed class FakeCommitActivityRepository : ICommitActivityRepository
    {
        public Task<IReadOnlyList<CommitActivity>> ListByRepositoryAsync(Guid repositoryId, DateTime from, DateTime to, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<CommitActivity>>([]);

        public Task<IReadOnlyList<CommitActivity>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, DateTime from, DateTime to, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<CommitActivity>>([]);

        public Task UpsertRangeAsync(IEnumerable<CommitActivity> commits, CancellationToken cancellationToken = default)
            => Task.CompletedTask;
    }

    private sealed class FakeProjectRepository : IGitHubProjectRepository
    {
        public List<GitHubProject> Items { get; } = [];

        public Task<IReadOnlyList<GitHubProject>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<GitHubProject>>(Items.Where(x => x.TenantId == tenantId).ToList());

        public Task<IReadOnlyList<GitHubProject>> ListByIdsAsync(Guid tenantId, IReadOnlyCollection<Guid> projectIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<GitHubProject>>(Items
                .Where(x => x.TenantId == tenantId && projectIds.Contains(x.Id))
                .ToList());

        public Task<IReadOnlyDictionary<Guid, int>> CountByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyDictionary<Guid, int>>(Items
                .Where(x => x.RepositoryId.HasValue && repositoryIds.Contains(x.RepositoryId.Value))
                .GroupBy(x => x.RepositoryId!.Value)
                .ToDictionary(x => x.Key, x => x.Count()));

        public Task UpsertRangeAsync(IEnumerable<GitHubProject> projects, CancellationToken cancellationToken = default)
        {
            Items.Clear();
            Items.AddRange(projects);
            return Task.CompletedTask;
        }
    }
}
