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
        IDashboardService service = new DashboardService(dashboardRepo, folderRepo);

        var result = await service.CreateDashboardAsync(Guid.NewGuid(), new CreateDashboardRequest("Main", null));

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
}
