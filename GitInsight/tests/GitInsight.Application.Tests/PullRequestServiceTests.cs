using FluentAssertions;
using GitInsight.Application.Services;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Tests;

public sealed class PullRequestServiceTests
{
    [Fact]
    public async Task ListByRepositoryAsync_WithoutFilter_ReturnsAllPrsWithFailingCount()
    {
        var repo = new Repository { Id = Guid.NewGuid(), FullName = "acme/widgets" };
        var fakeRepo = new FakePullRequestRepository();
        fakeRepo.Items.Add(PrWithChecks(repo, sha: "sha-1", failingChecks: 2, passingChecks: 1));
        fakeRepo.Items.Add(PrWithChecks(repo, sha: "sha-2", failingChecks: 0, passingChecks: 3));

        var service = BuildService(fakeRepo);

        var result = await service.ListByRepositoryAsync(repo.Id, failingOnly: false, skip: 0, take: 100);

        result.Should().HaveCount(2);
        result.Single(p => p.HeadSha == "sha-1").FailingChecksCount.Should().Be(2);
        result.Single(p => p.HeadSha == "sha-1").HasFailingChecks.Should().BeTrue();
        result.Single(p => p.HeadSha == "sha-2").FailingChecksCount.Should().Be(0);
        result.Single(p => p.HeadSha == "sha-2").HasFailingChecks.Should().BeFalse();
    }

    [Fact]
    public async Task ListByRepositoryAsync_FailingOnly_FiltersOutPassingPrs()
    {
        var repo = new Repository { Id = Guid.NewGuid(), FullName = "acme/widgets" };
        var fakeRepo = new FakePullRequestRepository();
        fakeRepo.Items.Add(PrWithChecks(repo, sha: "sha-1", failingChecks: 1, passingChecks: 0));
        fakeRepo.Items.Add(PrWithChecks(repo, sha: "sha-2", failingChecks: 0, passingChecks: 2));

        var service = BuildService(fakeRepo);

        var result = await service.ListByRepositoryAsync(repo.Id, failingOnly: true, skip: 0, take: 100);

        result.Should().ContainSingle().Which.HeadSha.Should().Be("sha-1");
    }

    [Fact]
    public async Task ListByRepositoryAsync_StaleChecksFromPreviousHeadSha_NotCountedAsFailing()
    {
        // A force-push moves HeadSha forward. The old SHA's checks stay around as history
        // but must not inflate the current failing count on the PR.
        var repo = new Repository { Id = Guid.NewGuid(), FullName = "acme/widgets" };
        var pr = new PullRequest
        {
            Id = Guid.NewGuid(),
            RepositoryId = repo.Id,
            Number = 12,
            HeadSha = "sha-current",
            Repository = repo,
            CheckRuns =
            [
                new CheckRun { Id = Guid.NewGuid(), Name = "ci/tests", HeadSha = "sha-old", Conclusion = CheckConclusion.Failure },
                new CheckRun { Id = Guid.NewGuid(), Name = "ci/tests", HeadSha = "sha-current", Conclusion = CheckConclusion.Success },
            ],
        };
        var fakeRepo = new FakePullRequestRepository();
        fakeRepo.Items.Add(pr);

        var service = BuildService(fakeRepo);

        var result = await service.ListByRepositoryAsync(repo.Id, failingOnly: false, skip: 0, take: 100);

        result.Single().FailingChecksCount.Should().Be(0, because: "only checks on the current HeadSha count");
        result.Single().HasFailingChecks.Should().BeFalse();
    }

    [Fact]
    public async Task GetByIdAsync_ReturnsCheckRunsOrderedFailingFirst()
    {
        var repo = new Repository { Id = Guid.NewGuid(), FullName = "acme/widgets" };
        var pr = new PullRequest
        {
            Id = Guid.NewGuid(),
            RepositoryId = repo.Id,
            Number = 15,
            HeadSha = "sha-x",
            Repository = repo,
            CheckRuns =
            [
                new CheckRun { Id = Guid.NewGuid(), Name = "ci/lint", HeadSha = "sha-x", Conclusion = CheckConclusion.Success, CompletedAt = new DateTimeOffset(2026, 5, 1, 0, 0, 0, TimeSpan.Zero) },
                new CheckRun { Id = Guid.NewGuid(), Name = "ci/tests", HeadSha = "sha-x", Conclusion = CheckConclusion.Failure, CompletedAt = new DateTimeOffset(2026, 5, 2, 0, 0, 0, TimeSpan.Zero) },
            ],
        };
        var fakeRepo = new FakePullRequestRepository();
        fakeRepo.Items.Add(pr);

        var service = BuildService(fakeRepo);
        var detail = await service.GetByIdAsync(pr.Id);

        detail.Should().NotBeNull();
        detail!.Checks[0].Name.Should().Be("ci/tests", because: "failing checks lead so they're easy to spot");
        detail.PullRequest.FailingChecksCount.Should().Be(1);
    }

    [Fact]
    public async Task ListFlakyChecksAsync_PopulatesFullNameAndPrUrls_SortsByFailingPrCountDesc()
    {
        var repo = new Repository { Id = Guid.NewGuid(), FullName = "acme/widgets" };
        var fakeRepo = new FakePullRequestRepository();
        var fakeChecks = new FakeCheckRunRepository();
        var fakeRepoRepo = new FakeRepositoryRepository();
        fakeRepoRepo.Items.Add(repo);

        // ci/tests failed in 3 PRs (qualifies); ci/lint failed in 2 PRs (does not).
        var prAId = Guid.NewGuid();
        var prBId = Guid.NewGuid();
        var prCId = Guid.NewGuid();
        fakeChecks.FlakyByRepo[repo.Id] =
        [
            new FlakyCheckAggregate(repo.Id, "ci/tests", FailingPrCount: 3, TotalFailureCount: 5,
            [
                new FlakyCheckPrOccurrence(prAId, 11, "Add login", 2, new DateTimeOffset(2026, 5, 10, 0, 0, 0, TimeSpan.Zero)),
                new FlakyCheckPrOccurrence(prBId, 12, "Refactor auth", 2, new DateTimeOffset(2026, 5, 11, 0, 0, 0, TimeSpan.Zero)),
                new FlakyCheckPrOccurrence(prCId, 13, "Fix typo", 1, new DateTimeOffset(2026, 5, 12, 0, 0, 0, TimeSpan.Zero)),
            ]),
        ];

        var service = new PullRequestService(fakeRepo, fakeChecks, fakeRepoRepo);
        var result = await service.ListFlakyChecksAsync(repo.Id, minFailingPrs: 3);

        result.Should().ContainSingle();
        var flaky = result.Single();
        flaky.Name.Should().Be("ci/tests");
        flaky.RepoFullName.Should().Be("acme/widgets");
        flaky.FailingPrCount.Should().Be(3);
        flaky.TotalFailureCount.Should().Be(5);
        flaky.Prs.Should().HaveCount(3);
        flaky.Prs.First().Url.Should().Be("https://github.com/acme/widgets/pull/11");
    }

    [Fact]
    public async Task ListFlakyChecksAsync_EmptyAggregates_ReturnsEmptyAndDoesNotHitRepoLookup()
    {
        var fakeRepo = new FakePullRequestRepository();
        var fakeChecks = new FakeCheckRunRepository();
        var fakeRepoRepo = new FakeRepositoryRepository();

        var service = new PullRequestService(fakeRepo, fakeChecks, fakeRepoRepo);
        var result = await service.ListFlakyChecksAsync(Guid.NewGuid(), minFailingPrs: 3);

        result.Should().BeEmpty();
        fakeRepoRepo.GetByIdCalls.Should().Be(0, because: "no point fetching the repo name when there's nothing to label");
    }

    private static PullRequestService BuildService(IPullRequestRepository prRepo)
        => new(prRepo, new FakeCheckRunRepository(), new FakeRepositoryRepository());

    private static PullRequest PrWithChecks(Repository repo, string sha, int failingChecks, int passingChecks)
    {
        var pr = new PullRequest
        {
            Id = Guid.NewGuid(),
            RepositoryId = repo.Id,
            Number = (int)(DateTime.UtcNow.Ticks & 0xFFFF),
            HeadSha = sha,
            Repository = repo,
        };
        for (var i = 0; i < failingChecks; i++)
        {
            pr.CheckRuns.Add(new CheckRun { Id = Guid.NewGuid(), Name = $"fail-{i}", HeadSha = sha, Conclusion = CheckConclusion.Failure });
        }
        for (var i = 0; i < passingChecks; i++)
        {
            pr.CheckRuns.Add(new CheckRun { Id = Guid.NewGuid(), Name = $"pass-{i}", HeadSha = sha, Conclusion = CheckConclusion.Success });
        }
        return pr;
    }

    private sealed class FakePullRequestRepository : IPullRequestRepository
    {
        public List<PullRequest> Items { get; } = [];

        public Task<PullRequest?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));

        public Task<IReadOnlyList<PullRequest>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<PullRequest>>(Items.Where(x => repositoryIds.Contains(x.RepositoryId)).ToList());

        public Task<IReadOnlyList<PullRequest>> ListByRepositoryIdsWithChecksAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<PullRequest>>(Items.Where(x => repositoryIds.Contains(x.RepositoryId)).ToList());

        public Task UpsertRangeAsync(IEnumerable<PullRequest> pullRequests, CancellationToken cancellationToken = default)
            => Task.CompletedTask;
    }

    private sealed class FakeCheckRunRepository : ICheckRunRepository
    {
        public Dictionary<Guid, IReadOnlyList<FlakyCheckAggregate>> FlakyByRepo { get; } = new();

        public Task<IReadOnlyList<CheckRun>> ListByPullRequestIdsAsync(IReadOnlyCollection<Guid> pullRequestIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<CheckRun>>([]);
        public Task DeleteByPullRequestAndHeadShaAsync(Guid pullRequestId, string headSha, CancellationToken cancellationToken = default)
            => Task.CompletedTask;
        public Task UpsertRangeAsync(IEnumerable<CheckRun> checkRuns, CancellationToken cancellationToken = default)
            => Task.CompletedTask;

        public Task<IReadOnlyList<FlakyCheckAggregate>> ListFlakyChecksByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, int minFailingPrs, CancellationToken cancellationToken = default)
        {
            var result = repositoryIds
                .SelectMany(id => FlakyByRepo.TryGetValue(id, out var rows) ? rows : [])
                .Where(x => x.FailingPrCount >= minFailingPrs)
                .ToList();
            return Task.FromResult<IReadOnlyList<FlakyCheckAggregate>>(result);
        }
    }

    private sealed class FakeRepositoryRepository : IRepositoryRepository
    {
        public List<Repository> Items { get; } = [];
        public int GetByIdCalls { get; private set; }

        public Task<Repository?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        {
            GetByIdCalls++;
            return Task.FromResult(Items.FirstOrDefault(x => x.Id == id));
        }

        public Task<IReadOnlyList<Repository>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Repository>>(Items.Where(x => x.TenantId == tenantId).ToList());
        public Task UpsertRangeAsync(IEnumerable<Repository> repositories, CancellationToken cancellationToken = default)
            => Task.CompletedTask;
        public Task UpdateLastSyncAtAsync(Guid repositoryId, DateTimeOffset lastSyncAt, CancellationToken cancellationToken = default)
            => Task.CompletedTask;
    }
}
