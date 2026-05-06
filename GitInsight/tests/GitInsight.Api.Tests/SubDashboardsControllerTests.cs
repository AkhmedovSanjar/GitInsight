using FluentAssertions;
using GitInsight.Api.Controllers;
using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Tests;

public sealed class SubDashboardsControllerTests
{
    [Fact]
    public async Task Delete_ReturnsConflict_WhenServiceRejectsDeletingGeneral()
    {
        var service = new FakeSubDashboardService
        {
            DeleteException = new InvalidOperationException("The General subdashboard cannot be deleted."),
        };
        var controller = new SubDashboardsController(service, new FakeTenantContext());

        var result = await controller.Delete(Guid.NewGuid(), CancellationToken.None);

        var conflict = result.Should().BeOfType<ConflictObjectResult>().Subject;
        conflict.StatusCode.Should().Be(409);
        conflict.Value.Should().NotBeNull();
        conflict.Value!.GetType().GetProperty("message")!.GetValue(conflict.Value)!.Should().Be("The General subdashboard cannot be deleted.");
    }

    private sealed class FakeSubDashboardService : ISubDashboardService
    {
        public Exception? DeleteException { get; set; }

        public Task<IReadOnlyList<SubDashboardDto>> ListAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<SubDashboardDto>>([]);

        public Task<SubDashboardDto> CreateAsync(Guid tenantId, CreateSubDashboardRequest request, CancellationToken cancellationToken = default)
            => Task.FromResult(new SubDashboardDto(Guid.NewGuid(), request.Name, 0, false, DateTimeOffset.UtcNow, DateTimeOffset.UtcNow));

        public Task<SubDashboardDto?> UpdateAsync(Guid tenantId, Guid subDashboardId, UpdateSubDashboardRequest request, CancellationToken cancellationToken = default)
            => Task.FromResult<SubDashboardDto?>(null);

        public Task DeleteAsync(Guid tenantId, Guid subDashboardId, CancellationToken cancellationToken = default)
        {
            if (DeleteException is not null)
            {
                throw DeleteException;
            }

            return Task.CompletedTask;
        }

        public Task<IReadOnlyList<SubDashboardDto>> ReorderAsync(Guid tenantId, ReorderSubDashboardsRequest request, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<SubDashboardDto>>([]);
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
