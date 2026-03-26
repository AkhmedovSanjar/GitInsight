using FluentAssertions;
using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Application.Services;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Tests;

public sealed class SubDashboardServiceTests
{
    [Fact]
    public async Task ListAsync_CreatesGeneralSubDashboard_WhenMissing()
    {
        var fixture = new SubDashboardServiceFixture();

        var items = await fixture.Service.ListAsync(fixture.TenantId);

        items.Should().ContainSingle();
        items[0].Name.Should().Be("General");
        items[0].IsSystemDefault.Should().BeTrue();
    }

    [Fact]
    public async Task CreateAsync_AppendsAfterExistingSubDashboards()
    {
        var fixture = new SubDashboardServiceFixture();
        await fixture.Service.ListAsync(fixture.TenantId);

        var created = await fixture.Service.CreateAsync(fixture.TenantId, new CreateSubDashboardRequest("Bugs"));

        created.Name.Should().Be("Bugs");
        created.SortOrder.Should().Be(1);
    }

    [Fact]
    public async Task DeleteAsync_ThrowsForSystemDefault()
    {
        var fixture = new SubDashboardServiceFixture();
        var general = (await fixture.Service.ListAsync(fixture.TenantId)).Single();

        var action = async () => await fixture.Service.DeleteAsync(fixture.TenantId, general.Id);

        await action.Should().ThrowAsync<InvalidOperationException>();
    }

    private sealed class SubDashboardServiceFixture
    {
        public Guid TenantId { get; } = Guid.NewGuid();
        public FakeSubDashboardRepository SubDashboards { get; } = new();
        public FakeDashboardRepository Dashboards { get; } = new();

        public ISubDashboardService Service => new SubDashboardService(SubDashboards, Dashboards);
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

    private sealed class FakeDashboardRepository : IDashboardRepository
    {
        public List<Dashboard> Items { get; } = [];

        public Task<Dashboard?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));

        public Task<IReadOnlyList<Dashboard>> ListByTenantAsync(Guid tenantId, Guid? subDashboardId = null, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Dashboard>>(Items.Where(x => x.TenantId == tenantId && (!subDashboardId.HasValue || x.SubDashboardId == subDashboardId.Value)).ToList());

        public Task AddAsync(Dashboard dashboard, CancellationToken cancellationToken = default)
        {
            Items.Add(dashboard);
            return Task.CompletedTask;
        }

        public Task UpdateAsync(Dashboard dashboard, CancellationToken cancellationToken = default)
            => Task.CompletedTask;

        public Task DeleteAsync(Guid dashboardId, CancellationToken cancellationToken = default)
        {
            Items.RemoveAll(x => x.Id == dashboardId);
            return Task.CompletedTask;
        }
    }
}
