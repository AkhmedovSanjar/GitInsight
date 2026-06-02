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

        var service = new PullRequestService(fakeRepo);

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

        var service = new PullRequestService(fakeRepo);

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

        var service = new PullRequestService(fakeRepo);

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

        var service = new PullRequestService(fakeRepo);
        var detail = await service.GetByIdAsync(pr.Id);

        detail.Should().NotBeNull();
        detail!.Checks[0].Name.Should().Be("ci/tests", because: "failing checks lead so they're easy to spot");
        detail.PullRequest.FailingChecksCount.Should().Be(1);
    }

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
}
