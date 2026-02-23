using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "Admin")]
public sealed class AdminUsersController(IUserAccountRepository users) : ControllerBase
{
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

        user.IsActive = true;
        user.Role = user.RequestedAdmin ? UserRole.Admin : UserRole.User;
        await users.UpdateAsync(user, cancellationToken);

        return Ok(new { Message = "User activated.", UserId = user.Id, Role = user.Role.ToString() });
    }

    public sealed record PendingUserDto(Guid Id, Guid TenantId, string Username, bool RequestedAdmin, DateTimeOffset RequestedAt);
}

