using FluentAssertions;
using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Application.Services;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Tests;

public sealed class AnalyticsServiceTests
{
    [Fact]
    public async Task GetWorkloadAsync_ExcludesPullRequestsFromOpenIssueCounts()
    {
        var fixture = new AnalyticsServiceFixture();
        var repository = fixture.AddRepository("platform/api");

        fixture.Issues.Items.AddRange(
            CreateIssue(repository.Id, 1, "Normal issue", IssueState.Open, false, authorLogin: "alice"),
            CreateIssue(repository.Id, 2, "Feature PR", IssueState.Open, true, authorLogin: "alice"));

        var workload = await fixture.Service.GetWorkloadAsync(repository.Id);

        workload.Should().ContainSingle(x => x.Assignee == "alice" && x.OpenIssues == 1 && x.ClosedIssues == 0);
    }

    [Fact]
    public async Task GetBugDensityAsync_ExcludesPullRequestsFromBugCountsAndTotals()
    {
        var fixture = new AnalyticsServiceFixture();
        var repository = fixture.AddRepository("platform/web");

        fixture.Issues.Items.AddRange(
            CreateIssue(repository.Id, 11, "Bug in checkout", IssueState.Open, false, labelNames: ["bug"]),
            CreateIssue(repository.Id, 12, "Bug fix PR", IssueState.Open, true, labelNames: ["bug"]));

        var result = await fixture.Service.GetBugDensityAsync(repository.Id);

        result.BugCount.Should().Be(1);
        result.TotalCount.Should().Be(1);
        result.Ratio.Should().Be(1);
    }

    [Fact]
    public async Task GetBugDensityAsync_UsesConfiguredClassificationLabels()
    {
        var fixture = new AnalyticsServiceFixture();
        fixture.Settings.Record.BugLabels = ["defect"];
        var repository = fixture.AddRepository("platform/web");

        fixture.Issues.Items.AddRange(
            CreateIssue(repository.Id, 11, "Checkout fails", IssueState.Open, false, labelNames: ["defect"]),
            CreateIssue(repository.Id, 12, "Bug bash notes", IssueState.Open, false, labelNames: ["documentation"]));

        var result = await fixture.Service.GetBugDensityAsync(repository.Id);

        result.BugCount.Should().Be(1);
        result.TotalCount.Should().Be(2);
        result.Ratio.Should().Be(0.5);
    }

    [Fact]
    public async Task GetBugDensityAsync_PrefersNativeGitHubIssueTypeOverLabels()
    {
        var fixture = new AnalyticsServiceFixture();
        var repository = fixture.AddRepository("platform/web");

        fixture.Issues.Items.AddRange(
            CreateIssue(repository.Id, 11, "Actually a bug", IssueState.Open, false, labelNames: ["task"], gitHubIssueType: "Bug"),
            CreateIssue(repository.Id, 12, "Actually a task", IssueState.Open, false, labelNames: ["bug"], gitHubIssueType: "Task"));

        var result = await fixture.Service.GetBugDensityAsync(repository.Id);

        result.BugCount.Should().Be(1);
        result.TotalCount.Should().Be(2);
        result.Ratio.Should().Be(0.5);
    }

    private static Issue CreateIssue(
        Guid repositoryId,
        int number,
        string title,
        IssueState state,
        bool isPullRequest,
        string[]? labelNames = null,
        string? authorLogin = null,
        string? gitHubIssueType = null)
    {
        var labels = (labelNames ?? [])
            .Select(name => new Label
            {
                Id = Guid.NewGuid(),
                Name = name,
                Color = "ff0000",
                RepositoryId = repositoryId,
            })
            .ToList();

        return new Issue
        {
            Id = Guid.NewGuid(),
            RepositoryId = repositoryId,
            GitHubId = number,
            Number = number,
            Title = title,
            Body = title,
            State = state,
            IsPullRequest = isPullRequest,
            AuthorLogin = authorLogin ?? "octocat",
            CreatedAt = DateTimeOffset.UtcNow.AddDays(-5),
            ClosedAt = state == IssueState.Closed ? DateTimeOffset.UtcNow.AddDays(-1) : null,
            UpdatedAt = DateTimeOffset.UtcNow,
            Labels = labels,
            GitHubIssueType = gitHubIssueType,
            Repository = new Repository
            {
                Id = repositoryId,
                FullName = "platform/repo",
                Name = "repo",
                TenantId = Guid.Empty,
            },
        };
    }

    private sealed class AnalyticsServiceFixture
    {
        public FakeRepositoryRepository Repositories { get; } = new();
        public FakeIssueRepository Issues { get; } = new();
        public FakeCommitActivityRepository Commits { get; } = new();
        public FakeDashboardRepository Dashboards { get; } = new();
        public FakeSettingsRepository Settings { get; } = new();

        public IAnalyticsService Service => new AnalyticsService(Repositories, Issues, Commits, Dashboards, Settings);

        public Repository AddRepository(string fullName)
        {
            var name = fullName.Split('/').Last();
            var repository = new Repository
            {
                Id = Guid.NewGuid(),
                TenantId = Guid.NewGuid(),
                GitHubId = Random.Shared.NextInt64(1, long.MaxValue),
                Name = name,
                FullName = fullName,
                LastSyncAt = DateTimeOffset.UtcNow,
            };

            Repositories.Items.Add(repository);
            return repository;
        }
    }

    private sealed class FakeDashboardRepository : IDashboardRepository
    {
        public Task<Dashboard?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult<Dashboard?>(null);

        public Task<IReadOnlyList<Dashboard>> ListByTenantAsync(Guid tenantId, Guid? subDashboardId = null, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Dashboard>>([]);

        public Task AddAsync(Dashboard dashboard, CancellationToken cancellationToken = default)
            => Task.CompletedTask;

        public Task UpdateAsync(Dashboard dashboard, CancellationToken cancellationToken = default)
            => Task.CompletedTask;

        public Task DeleteAsync(Guid dashboardId, CancellationToken cancellationToken = default)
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
            => Task.FromResult<IReadOnlyList<Issue>>(Items.Where(x => repositoryIds.Contains(x.RepositoryId)).ToList());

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

        public Task UpdateLastSyncAtAsync(Guid repositoryId, DateTimeOffset lastSyncAt, CancellationToken cancellationToken = default)
            => Task.CompletedTask;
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

    private sealed class FakeSettingsRepository : IIssueClassificationSettingsRepository
    {
        public IssueClassificationSettings Record { get; } = new()
        {
            Id = Guid.NewGuid(),
            TenantId = Guid.NewGuid(),
            BugLabels = ["bug", "type:bug"],
            TaskLabels = ["task", "type:task"],
            FeatureLabels = ["feature", "type:feature"],
            BugFallbackEnabled = false,
            BugFallbackKeywords = [],
            PriorityP0Label = "p0",
            PriorityP1Label = "p1",
            PriorityP2Label = "p2",
        };

        public Task<IssueClassificationSettings> GetOrCreateAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult(Record);

        public Task UpdateAsync(IssueClassificationSettings settings, CancellationToken cancellationToken = default)
            => Task.CompletedTask;
    }
}
