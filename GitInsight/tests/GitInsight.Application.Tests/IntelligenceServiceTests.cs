using FluentAssertions;
using GitInsight.Application.Services;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Tests;

public sealed class IntelligenceServiceTests
{
    [Fact]
    public async Task DetectAnomaliesAsync_FiltersAlertsToRequestedRepositories()
    {
        var fixture = new IntelligenceServiceFixture();
        var includedRepository = fixture.AddRepository("team/included");
        var excludedRepository = fixture.AddRepository("team/excluded");

        fixture.Issues.Items.Add(CreateIssue(includedRepository.Id, 11, DateTimeOffset.UtcNow.AddDays(-4)));
        fixture.Issues.Items.Add(CreateIssue(excludedRepository.Id, 22, DateTimeOffset.UtcNow.AddDays(-45)));

        var alerts = await fixture.Service.DetectAnomaliesAsync(
            fixture.TenantId,
            DateTime.UtcNow.AddMonths(-3),
            DateTime.UtcNow,
            [includedRepository.Id]);

        alerts.Should().NotContain(alert => alert.Message.Contains(excludedRepository.FullName, StringComparison.Ordinal));
    }

    [Fact]
    public async Task DetectAnomaliesAsync_ReturnsScopedStaleRepositoryAlert()
    {
        var fixture = new IntelligenceServiceFixture();
        var repository = fixture.AddRepository("team/stale");

        fixture.Issues.Items.Add(CreateIssue(repository.Id, 77, DateTimeOffset.UtcNow.AddDays(-50)));

        var alerts = await fixture.Service.DetectAnomaliesAsync(
            fixture.TenantId,
            DateTime.UtcNow.AddMonths(-3),
            DateTime.UtcNow,
            [repository.Id]);

        alerts.Should().ContainSingle(alert =>
            alert.Type == "stale_repo" &&
            alert.Message.Contains(repository.FullName, StringComparison.Ordinal));
    }

    private static Issue CreateIssue(Guid repositoryId, int number, DateTimeOffset updatedAt)
        => new()
        {
            Id = Guid.NewGuid(),
            RepositoryId = repositoryId,
            GitHubId = number,
            Number = number,
            Title = $"Issue {number}",
            Body = $"Issue {number}",
            State = IssueState.Open,
            IsPullRequest = false,
            AuthorLogin = "octocat",
            CreatedAt = updatedAt.AddDays(-2),
            UpdatedAt = updatedAt,
            Labels = [],
        };

    private sealed class IntelligenceServiceFixture
    {
        public Guid TenantId { get; } = Guid.NewGuid();
        public FakeIssueRepository Issues { get; } = new();
        public FakeRepositoryRepository Repositories { get; } = new();
        public IntelligenceService Service => new(Issues, Repositories);

        public Repository AddRepository(string fullName)
        {
            var repository = new Repository
            {
                Id = Guid.NewGuid(),
                TenantId = TenantId,
                GitHubId = Random.Shared.NextInt64(1, long.MaxValue),
                Name = fullName.Split('/').Last(),
                FullName = fullName,
            };

            Repositories.Items.Add(repository);
            return repository;
        }
    }

    private sealed class FakeIssueRepository : IIssueRepository
    {
        public List<Issue> Items { get; } = [];

        public Task<Issue?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));

        public Task<IReadOnlyList<Issue>> ListByRepositoryAsync(Guid repositoryId, int skip, int take, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Issue>>(Items.Where(x => x.RepositoryId == repositoryId).Skip(skip).Take(take).ToList());

        public Task<IReadOnlyList<Issue>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Issue>>(Items.Where(x => repositoryIds.Contains(x.RepositoryId)).ToList());

        public Task<IReadOnlyDictionary<Guid, int>> CountByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyDictionary<Guid, int>>(Items
                .Where(x => repositoryIds.Contains(x.RepositoryId))
                .GroupBy(x => x.RepositoryId)
                .ToDictionary(group => group.Key, group => group.Count()));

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
}
