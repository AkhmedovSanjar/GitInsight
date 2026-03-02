using FluentAssertions;
using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Application.Services;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Tests;

public sealed class DashboardServiceTests
{
    [Fact]
    public async Task CreateDashboardAsync_CreatesDashboard()
    {
        var dashboardRepo = new FakeDashboardRepository();
        var folderRepo = new FakeFolderRepository();
        var issueRepo = new FakeIssueRepository();
        var commitRepo = new FakeCommitActivityRepository();
        var repositoryRepo = new FakeRepositoryRepository();
        var projectRepo = new FakeProjectRepository();
        IDashboardService service = new DashboardService(dashboardRepo, folderRepo, issueRepo, commitRepo, repositoryRepo, projectRepo);

        var result = await service.CreateDashboardAsync(
            Guid.NewGuid(),
            new CreateDashboardRequest("Main", null, "Overview", "Bar", "All", "AllIssues", [], true, [], []));

        result.Name.Should().Be("Main");
    }

    private sealed class FakeDashboardRepository : IDashboardRepository
    {
        private readonly List<Dashboard> _items = [];

        public Task<Dashboard?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(_items.FirstOrDefault(x => x.Id == id));

        public Task<IReadOnlyList<Dashboard>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Dashboard>>(_items.Where(x => x.TenantId == tenantId).ToList());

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
        public Task<Issue?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult<Issue?>(null);

        public Task<IReadOnlyList<Issue>> ListByRepositoryAsync(Guid repositoryId, int skip, int take, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Issue>>([]);

        public Task<IReadOnlyList<Issue>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Issue>>([]);

        public Task<IReadOnlyDictionary<Guid, int>> CountByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyDictionary<Guid, int>>(new Dictionary<Guid, int>());

        public Task UpsertRangeAsync(IEnumerable<Issue> issues, CancellationToken cancellationToken = default)
            => Task.CompletedTask;
    }

    private sealed class FakeRepositoryRepository : IRepositoryRepository
    {
        public Task<Repository?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult<Repository?>(null);

        public Task<IReadOnlyList<Repository>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Repository>>([]);

        public Task UpsertRangeAsync(IEnumerable<Repository> repositories, CancellationToken cancellationToken = default)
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

    private sealed class FakeProjectRepository : IGitHubProjectRepository
    {
        public Task<IReadOnlyList<GitHubProject>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<GitHubProject>>([]);

        public Task<IReadOnlyList<GitHubProject>> ListByIdsAsync(Guid tenantId, IReadOnlyCollection<Guid> projectIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<GitHubProject>>([]);

        public Task<IReadOnlyDictionary<Guid, int>> CountByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyDictionary<Guid, int>>(new Dictionary<Guid, int>());

        public Task UpsertRangeAsync(IEnumerable<GitHubProject> projects, CancellationToken cancellationToken = default)
            => Task.CompletedTask;
    }
}
