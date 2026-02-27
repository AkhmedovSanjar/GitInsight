using GitInsight.Application.DTOs;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/connections")]
public sealed class ConnectionsController(
    IGitHubConnectionRepository connections,
    ISyncJobRepository syncJobs,
    ITenantContext tenantContext,
    IEncryptionService encryptionService) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<ConnectionDto>> Create([FromBody] CreateConnectionRequest request, CancellationToken cancellationToken)
    {
        if (tenantContext.TenantId == Guid.Empty)
        {
            return BadRequest("Missing tenant context. Provide X-Tenant-Id header.");
        }

        var authType = Enum.TryParse<AuthType>(request.AuthType, true, out var parsed)
            ? parsed
            : AuthType.PersonalAccessToken;

        var entity = new GitHubConnection
        {
            Id = Guid.NewGuid(),
            TenantId = tenantContext.TenantId,
            AuthType = authType,
            EncryptedToken = encryptionService.Encrypt(request.Token),
            GitHubUserId = request.GitHubUserId ?? DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
            GitHubLogin = string.IsNullOrWhiteSpace(request.GitHubLogin) ? "token-user" : request.GitHubLogin,
            Scopes = request.Scopes ?? ["repo"],
            CreatedAt = DateTimeOffset.UtcNow
        };

        await connections.AddAsync(entity, cancellationToken);

        var dto = new ConnectionDto(entity.Id, entity.TenantId, entity.AuthType.ToString(), entity.GitHubLogin, entity.Scopes, entity.CreatedAt, entity.LastSyncAt);
        return CreatedAtAction(nameof(List), dto);
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<ConnectionDto>>> List(CancellationToken cancellationToken)
    {
        if (tenantContext.TenantId == Guid.Empty)
        {
            return BadRequest("Missing tenant context. Provide X-Tenant-Id header.");
        }

        var items = await connections.ListByTenantAsync(tenantContext.TenantId, cancellationToken);
        return Ok(items.Select(x => new ConnectionDto(x.Id, x.TenantId, x.AuthType.ToString(), x.GitHubLogin, x.Scopes, x.CreatedAt, x.LastSyncAt)).ToList());
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        if (tenantContext.TenantId == Guid.Empty)
        {
            return BadRequest("Missing tenant context. Provide X-Tenant-Id header.");
        }

        await CancelActiveJobsAsync(id, cancellationToken);
        await connections.DeleteAsync(id, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/deactivate")]
    public async Task<IActionResult> Deactivate(Guid id, CancellationToken cancellationToken)
    {
        if (tenantContext.TenantId == Guid.Empty)
        {
            return BadRequest("Missing tenant context. Provide X-Tenant-Id header.");
        }

        var connection = await connections.GetByIdAsync(id, cancellationToken);
        if (connection is null)
        {
            return NotFound("Connection not found.");
        }

        var cancelledJobs = await CancelActiveJobsAsync(id, cancellationToken);
        await connections.DeleteAsync(id, cancellationToken);

        return Ok(new
        {
            Message = "Sync deactivated. Connection removed and active jobs cancelled.",
            ConnectionId = id,
            CancelledJobs = cancelledJobs
        });
    }

    private async Task<int> CancelActiveJobsAsync(Guid connectionId, CancellationToken cancellationToken)
    {
        var jobs = await syncJobs.ListByTenantAsync(tenantContext.TenantId, cancellationToken);
        var active = jobs
            .Where(x => x.ConnectionId == connectionId && (x.Status == SyncStatus.Pending || x.Status == SyncStatus.Running))
            .ToList();

        foreach (var job in active)
        {
            job.Status = SyncStatus.Cancelled;
            job.CompletedAt = DateTimeOffset.UtcNow;
            job.ErrorMessage = "Cancelled because the sync connection was deactivated.";
            await syncJobs.UpdateAsync(job, cancellationToken);
        }

        return active.Count;
    }
}


