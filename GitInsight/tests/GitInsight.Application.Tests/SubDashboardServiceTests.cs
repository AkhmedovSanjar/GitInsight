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
    public async Task ListAsync_CreatesGeneralAndIssueMetricsSubDashboards_WhenMissing()
    {
        var fixture = new SubDashboardServiceFixture();

        var items = await fixture.Service.ListAsync(fixture.TenantId);

        items.Should().HaveCount(2);
        items.Should().Contain(item => item.Name == "General" && item.IsSystemDefault);
        items.Should().Contain(item => item.Name == "Issue Metrics" && !item.IsSystemDefault);
        fixture.Tenants.Items.Single().HasSeededIssueMetricsStarter.Should().BeTrue();
        fixture.Dashboards.Items.Should().HaveCount(10);
        fixture.Dashboards.Items.Select(x => x.Name).Should().BeEquivalentTo([
            "Backlog Pressure",
            "Bug Intake",
            "Task Intake",
            "Bug Resolution",
            "Closure Efficiency",
            "Task Throughput",
            "Open Bugs",
            "Open Tasks",
            "Opened Bugs",
            "Closed Bugs",
        ]);
    }

    [Fact]
    public async Task CreateAsync_AppendsAfterExistingSubDashboards()
    {
        var fixture = new SubDashboardServiceFixture();
        await fixture.Service.ListAsync(fixture.TenantId);

        var created = await fixture.Service.CreateAsync(fixture.TenantId, new CreateSubDashboardRequest("Bugs"));

        created.Name.Should().Be("Bugs");
        created.SortOrder.Should().Be(2);
    }

    [Fact]
    public async Task DeleteAsync_ThrowsForSystemDefault()
    {
        var fixture = new SubDashboardServiceFixture();
        var general = (await fixture.Service.ListAsync(fixture.TenantId)).Single(item => item.IsSystemDefault);

        var action = async () => await fixture.Service.DeleteAsync(fixture.TenantId, general.Id);

        await action.Should().ThrowAsync<InvalidOperationException>();
    }

    [Fact]
    public async Task DeleteAsync_RemovesNonDefaultSubDashboardAndItsDashboards()
    {
        var fixture = new SubDashboardServiceFixture();
        var seeded = await fixture.Service.ListAsync(fixture.TenantId);
        var issueMetrics = seeded.Single(item => item.Name == "Issue Metrics");

        await fixture.Service.DeleteAsync(fixture.TenantId, issueMetrics.Id);

        fixture.SubDashboards.Items.Should().ContainSingle(item => item.IsSystemDefault);
        fixture.Dashboards.Items.Should().BeEmpty();
    }

    [Fact]
    public async Task ListAsync_DoesNotRecreateIssueMetricsStarterAfterDeletion()
    {
        var fixture = new SubDashboardServiceFixture();
        var seeded = await fixture.Service.ListAsync(fixture.TenantId);
        var issueMetrics = seeded.Single(item => item.Name == "Issue Metrics");

        await fixture.Service.DeleteAsync(fixture.TenantId, issueMetrics.Id);
        var secondList = await fixture.Service.ListAsync(fixture.TenantId);

        secondList.Should().ContainSingle(item => item.Name == "General");
        secondList.Should().NotContain(item => item.Name == "Issue Metrics");
    }

    [Fact]
    public async Task ListAsync_RecreatesMissingTenantRecordAndSeedsStarterWorkspace()
    {
        var fixture = new SubDashboardServiceFixture(includeTenant: false);

        var items = await fixture.Service.ListAsync(fixture.TenantId);

        items.Should().Contain(item => item.Name == "Issue Metrics");
        fixture.Tenants.Items.Should().ContainSingle(x => x.Id == fixture.TenantId && x.HasSeededIssueMetricsStarter);
        fixture.Dashboards.Items.Should().HaveCount(10);
    }

    [Fact]
    public async Task ListAsync_NormalizesUntouchedLegacyIssueMetricsStarter()
    {
        var fixture = new SubDashboardServiceFixture();
        var general = fixture.AddSubDashboard("General", isSystemDefault: true, sortOrder: 0);
        var issueMetrics = fixture.AddSubDashboard("Issue Metrics", isSystemDefault: false, sortOrder: 1);
        fixture.Tenants.Items.Single().HasSeededIssueMetricsStarter = true;
        fixture.AddDashboard(issueMetrics.Id, "Issues Breakdown", "Overview", "Bar", "All");
        fixture.AddDashboard(issueMetrics.Id, "Issue Composition", "Overview", "Pie", "All");
        fixture.AddDashboard(issueMetrics.Id, "Issue Velocity", "Delivery", "Velocity", "All");
        fixture.AddDashboard(issueMetrics.Id, "Bugs Alive", "Metrics", "IssueMetric", "All", "BugTotal");
        fixture.AddDashboard(issueMetrics.Id, "Opened Bugs", "Metrics", "IssueMetric", "All", "BugOpened");
        fixture.AddDashboard(issueMetrics.Id, "Closed Bugs", "Metrics", "IssueMetric", "All", "BugClosed");
        fixture.AddDashboard(issueMetrics.Id, "Opened Tasks", "Metrics", "IssueMetric", "All", "TaskOpened");
        fixture.AddDashboard(issueMetrics.Id, "Closed Tasks", "Metrics", "IssueMetric", "All", "TaskClosed");

        var items = await fixture.Service.ListAsync(fixture.TenantId);

        items.Should().Contain(x => x.Name == "Issue Metrics");
        fixture.SubDashboards.Items.Should().ContainSingle(x => x.Id == issueMetrics.Id);
        fixture.Dashboards.Items.Should().HaveCount(10);
        fixture.Dashboards.Items.Select(x => x.Name).Should().Contain([
            "Backlog Pressure",
            "Bug Intake",
            "Task Intake",
            "Bug Resolution",
            "Closure Efficiency",
            "Task Throughput",
            "Open Bugs",
            "Open Tasks",
            "Opened Bugs",
            "Closed Bugs",
        ]);
        fixture.Dashboards.Items.Select(x => x.Name).Should().NotContain([
            "Issues Breakdown",
            "Issue Composition",
            "Issue Velocity",
            "Bugs Alive",
            "Opened Tasks",
            "Closed Tasks",
        ]);
    }

    [Fact]
    public async Task ListAsync_DoesNotRewriteCustomizedIssueMetricsWorkspace()
    {
        var fixture = new SubDashboardServiceFixture();
        fixture.AddSubDashboard("General", isSystemDefault: true, sortOrder: 0);
        var issueMetrics = fixture.AddSubDashboard("Issue Metrics", isSystemDefault: false, sortOrder: 1);
        fixture.Tenants.Items.Single().HasSeededIssueMetricsStarter = true;
        fixture.AddDashboard(issueMetrics.Id, "Custom Team Board", "Overview", "Bar", "All");

        await fixture.Service.ListAsync(fixture.TenantId);

        fixture.Dashboards.Items.Should().ContainSingle(x => x.Name == "Custom Team Board");
        fixture.Dashboards.Items.Should().HaveCount(1);
    }

    private sealed class SubDashboardServiceFixture
    {
        public Guid TenantId { get; } = Guid.NewGuid();
        public FakeTenantRepository Tenants { get; } = new();
        public FakeSubDashboardRepository SubDashboards { get; } = new();
        public FakeDashboardRepository Dashboards { get; } = new();

        public SubDashboardServiceFixture(bool includeTenant = true)
        {
            if (!includeTenant)
            {
                return;
            }

            Tenants.Items.Add(new Tenant
            {
                Id = TenantId,
                Name = "Tenant",
                Slug = "tenant",
                IsActive = true,
            });
        }

        public ISubDashboardService Service => new SubDashboardService(SubDashboards, Dashboards, Tenants);

        public SubDashboard AddSubDashboard(string name, bool isSystemDefault, int sortOrder)
        {
            var subDashboard = new SubDashboard
            {
                Id = Guid.NewGuid(),
                TenantId = TenantId,
                Name = name,
                IsSystemDefault = isSystemDefault,
                SortOrder = sortOrder,
                CreatedAt = DateTimeOffset.UtcNow,
                UpdatedAt = DateTimeOffset.UtcNow,
            };

            SubDashboards.Items.Add(subDashboard);
            return subDashboard;
        }

        public Dashboard AddDashboard(
            Guid subDashboardId,
            string name,
            string dashboardType,
            string chartType,
            string issueType,
            string issueMetricKey = "BugTotal",
            string issueMetricDisplayMode = "DailyChart")
        {
            var dashboard = new Dashboard
            {
                Id = Guid.NewGuid(),
                TenantId = TenantId,
                SubDashboardId = subDashboardId,
                Name = name,
                DashboardType = dashboardType,
                ChartType = chartType,
                IssueType = issueType,
                LabelFilterMode = "AllIssues",
                IssueMetricKey = issueMetricKey,
                IssueMetricDisplayMode = issueMetricDisplayMode,
                CreatedAt = DateTimeOffset.UtcNow,
                UpdatedAt = DateTimeOffset.UtcNow,
            };

            Dashboards.Items.Add(dashboard);
            return dashboard;
        }
    }

    private sealed class FakeTenantRepository : ITenantRepository
    {
        public List<Tenant> Items { get; } = [];

        public Task<Tenant?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));

        public Task<IReadOnlyList<Tenant>> ListAsync(CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Tenant>>(Items);

        public Task AddAsync(Tenant tenant, CancellationToken cancellationToken = default)
        {
            Items.Add(tenant);
            return Task.CompletedTask;
        }

        public Task UpdateAsync(Tenant tenant, CancellationToken cancellationToken = default)
            => Task.CompletedTask;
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
