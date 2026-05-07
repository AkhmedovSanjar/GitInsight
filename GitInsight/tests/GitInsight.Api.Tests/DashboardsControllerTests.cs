using FluentAssertions;
using GitInsight.Api.Controllers;
using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Tests;

public sealed class DashboardsControllerTests
{
    [Fact]
    public async Task GetIssues_ForwardsIssueMetricRangeParameters()
    {
        var expected = new DashboardIssuesDto(Guid.NewGuid(), 1, [
                new IssueDto(Guid.NewGuid(), 42, "Recent bug", "Open", false, "octocat", DateTimeOffset.UtcNow, ["bug"], "bug", "https://github.com/example/repo/issues/42"),
        ]);
        var service = new FakeDashboardService
        {
            IssuesResponse = expected,
        };
        var controller = new DashboardsController(service, new FakeTenantContext());
        var from = new DateTime(2026, 04, 01);
        var to = new DateTime(2026, 04, 30);

        var result = await controller.GetIssues(expected.DashboardId, "all", null, 0, 12, from, to, "BugOpened", CancellationToken.None);

        var ok = result.Result.Should().BeOfType<OkObjectResult>().Subject;
        ok.Value.Should().BeEquivalentTo(expected);
        service.LastIssuesCall.Should().BeEquivalentTo(new DashboardIssuesCall(expected.DashboardId, "all", null, 0, 12, from, to, "BugOpened"));
    }

    private sealed record DashboardIssuesCall(
        Guid DashboardId,
        string Mode,
        Guid? LabelId,
        int Skip,
        int Take,
        DateTime? From,
        DateTime? To,
        string? IssueMetricKey);

    private sealed class FakeDashboardService : IDashboardService
    {
        public DashboardIssuesDto? IssuesResponse { get; set; }
        public DashboardIssuesCall? LastIssuesCall { get; private set; }

        public Task<DashboardDto> CreateDashboardAsync(Guid tenantId, CreateDashboardRequest request, CancellationToken cancellationToken = default)
            => throw new NotSupportedException();

        public Task<DashboardDto?> UpdateDashboardAsync(Guid dashboardId, UpdateDashboardRequest request, CancellationToken cancellationToken = default)
            => throw new NotSupportedException();

        public Task<DashboardDto?> GetDashboardAsync(Guid dashboardId, CancellationToken cancellationToken = default)
            => throw new NotSupportedException();

        public Task<DashboardDynamicMetricsDto?> GetDashboardMetricsAsync(Guid dashboardId, DateTime? from = null, DateTime? to = null, CancellationToken cancellationToken = default)
            => throw new NotSupportedException();

        public Task<DashboardIssuesDto?> GetDashboardIssuesAsync(Guid dashboardId, string mode = "configured", Guid? labelId = null, int skip = 0, int take = 100, DateTime? from = null, DateTime? to = null, string? issueMetricKey = null, CancellationToken cancellationToken = default)
        {
            LastIssuesCall = new DashboardIssuesCall(dashboardId, mode, labelId, skip, take, from, to, issueMetricKey);
            return Task.FromResult(IssuesResponse);
        }

        public Task<IReadOnlyList<DashboardSummaryDto>> ListDashboardsAsync(Guid tenantId, Guid? subDashboardId = null, CancellationToken cancellationToken = default)
            => throw new NotSupportedException();

        public Task DeleteDashboardAsync(Guid dashboardId, CancellationToken cancellationToken = default)
            => throw new NotSupportedException();
    }

    private sealed class FakeTenantContext : ITenantContext
    {
        public Guid TenantId { get; private set; } = Guid.NewGuid();
        public string? TenantSlug { get; private set; } = "tenant";

        public void SetTenant(Guid tenantId, string? tenantSlug = null)
        {
            TenantId = tenantId;
            TenantSlug = tenantSlug;
        }
    }
}
