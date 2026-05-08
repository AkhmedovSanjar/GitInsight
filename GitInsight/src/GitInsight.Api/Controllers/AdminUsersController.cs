using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "Admin")]
public sealed class AdminUsersController(IUserAccountRepository users, GitInsightDbContext db, ITenantContext tenantContext) : ControllerBase
{
    private bool CallerCanManage(Guid targetTenantId)
    {
        // Platform admin (Guid.Empty context) can manage any tenant; regular
        // tenant admins can only manage users in their own tenant.
        var callerTenant = tenantContext.TenantId;
        return callerTenant == Guid.Empty || callerTenant == targetTenantId;
    }

    [HttpGet("users")]
    public async Task<IActionResult> ListAll(CancellationToken cancellationToken)
    {
        var items = await users.ListAllAsync(cancellationToken);
        return Ok(items.Select(x => new AdminUserDto(
            x.Id,
            x.TenantId,
            x.Username,
            x.Role.ToString(),
            x.IsActive,
            x.RequestedAdmin,
            x.IsPlatformAdmin,
            x.CreatedAt)).ToList());
    }

    [HttpGet("pending-users")]
    public async Task<IActionResult> ListPending(CancellationToken cancellationToken)
    {
        var pending = await users.ListPendingAdminRequestsAsync(cancellationToken);
        return Ok(pending.Select(x => new PendingUserDto(x.Id, x.TenantId, x.Username, x.RequestedAdmin, x.CreatedAt)).ToList());
    }

    [HttpPost("pending-users/{id:guid}/activate")]
    public async Task<IActionResult> Activate(Guid id, CancellationToken cancellationToken)
    {
        var user = await users.GetByIdAsync(id, cancellationToken);
        if (user is null)
        {
            return NotFound();
        }

        if (!CallerCanManage(user.TenantId))
        {
            return Forbid();
        }

        user.IsActive = true;
        user.Role = user.RequestedAdmin ? UserRole.Admin : UserRole.User;
        await users.UpdateAsync(user, cancellationToken);

        return Ok(new { Message = "User activated.", UserId = user.Id, Role = user.Role.ToString() });
    }

    [HttpPost("users/{id:guid}/deactivate")]
    public async Task<IActionResult> Deactivate(Guid id, CancellationToken cancellationToken)
    {
        var user = await users.GetByIdAsync(id, cancellationToken);
        if (user is null)
        {
            return NotFound();
        }

        if (!CallerCanManage(user.TenantId))
        {
            return Forbid();
        }

        if (user.IsPlatformAdmin)
        {
            return BadRequest("Platform admin cannot be deactivated.");
        }

        user.IsActive = false;
        await users.UpdateAsync(user, cancellationToken);
        return Ok(new { Message = "User deactivated.", UserId = user.Id });
    }

    [HttpDelete("users/{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var user = await users.GetByIdAsync(id, cancellationToken);
        if (user is null)
        {
            return NotFound();
        }

        if (!CallerCanManage(user.TenantId))
        {
            return Forbid();
        }

        if (user.IsPlatformAdmin)
        {
            return BadRequest("Platform admin cannot be deleted.");
        }

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);

        var tenantId = user.TenantId;
        var repoIds = await db.Repositories.IgnoreQueryFilters()
            .Where(x => x.TenantId == tenantId)
            .Select(x => x.Id)
            .ToListAsync(cancellationToken);

        var dashboardIds = await db.Dashboards.IgnoreQueryFilters()
            .Where(x => x.TenantId == tenantId)
            .Select(x => x.Id)
            .ToListAsync(cancellationToken);

        await db.AuditLogs.IgnoreQueryFilters().Where(x => x.TenantId == tenantId).ExecuteDeleteAsync(cancellationToken);
        await db.SyncJobs.IgnoreQueryFilters().Where(x => x.TenantId == tenantId).ExecuteDeleteAsync(cancellationToken);
        await db.DashboardFolders.IgnoreQueryFilters().Where(x => dashboardIds.Contains(x.DashboardId)).ExecuteDeleteAsync(cancellationToken);
        await db.Dashboards.IgnoreQueryFilters().Where(x => x.TenantId == tenantId).ExecuteDeleteAsync(cancellationToken);
        await db.GitHubProjects.IgnoreQueryFilters().Where(x => x.TenantId == tenantId).ExecuteDeleteAsync(cancellationToken);
        await db.Issues.IgnoreQueryFilters().Where(x => repoIds.Contains(x.RepositoryId)).ExecuteDeleteAsync(cancellationToken);
        await db.Labels.IgnoreQueryFilters().Where(x => repoIds.Contains(x.RepositoryId)).ExecuteDeleteAsync(cancellationToken);
        await db.Milestones.IgnoreQueryFilters().Where(x => repoIds.Contains(x.RepositoryId)).ExecuteDeleteAsync(cancellationToken);
        await db.Repositories.IgnoreQueryFilters().Where(x => x.TenantId == tenantId).ExecuteDeleteAsync(cancellationToken);
        await db.GitHubConnections.IgnoreQueryFilters().Where(x => x.TenantId == tenantId).ExecuteDeleteAsync(cancellationToken);
        await db.UserAccounts.IgnoreQueryFilters().Where(x => x.TenantId == tenantId && !x.IsPlatformAdmin).ExecuteDeleteAsync(cancellationToken);
        await db.Tenants.IgnoreQueryFilters().Where(x => x.Id == tenantId).ExecuteDeleteAsync(cancellationToken);

        await transaction.CommitAsync(cancellationToken);

        return Ok(new { Message = "User and tenant data deleted.", UserId = id, TenantId = tenantId });
    }

    public sealed record AdminUserDto(Guid Id, Guid TenantId, string Username, string Role, bool IsActive, bool RequestedAdmin, bool IsPlatformAdmin, DateTimeOffset CreatedAt);
    public sealed record PendingUserDto(Guid Id, Guid TenantId, string Username, bool RequestedAdmin, DateTimeOffset RequestedAt);
}

