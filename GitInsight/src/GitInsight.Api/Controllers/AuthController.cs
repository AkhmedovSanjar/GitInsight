using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace GitInsight.Api.Controllers;

[ApiController]
[Route("api/auth")]
[EnableRateLimiting("auth-sensitive")]
public sealed class AuthController(
    ITenantRepository tenants,
    IUserAccountRepository users,
    IPasswordHasher passwordHasher,
    IJwtTokenService jwtTokenService) : ControllerBase
{
    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request, CancellationToken cancellationToken)
    {
        if (!IsPasswordStrongEnough(request.Password, out var passwordError))
        {
            return BadRequest(passwordError);
        }

        var existing = await users.GetByUsernameAsync(request.Username, cancellationToken);
        if (existing is not null)
        {
            return Conflict("Username already exists.");
        }

        var tenant = new Tenant
        {
            Id = Guid.NewGuid(),
            Name = request.CompanyName,
            Slug = request.CompanySlug,
            CreatedAt = DateTimeOffset.UtcNow,
            IsActive = true
        };

        await tenants.AddAsync(tenant, cancellationToken);

        var user = new UserAccount
        {
            Id = Guid.NewGuid(),
            TenantId = tenant.Id,
            Username = request.Username,
            PasswordHash = passwordHasher.Hash(request.Password),
            Role = UserRole.User,
            RequestedAdmin = true,
            IsActive = false,
            IsPlatformAdmin = false,
            CreatedAt = DateTimeOffset.UtcNow
        };

        await users.AddAsync(user, cancellationToken);
        return Accepted(new { Message = "Registration submitted. Waiting for admin activation.", UserId = user.Id, TenantId = tenant.Id });
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken cancellationToken)
    {
        var user = await users.GetByUsernameAsync(request.Username, cancellationToken);
        if (user is null || !passwordHasher.Verify(request.Password, user.PasswordHash))
        {
            return Unauthorized("Invalid username or password.");
        }

        if (!user.IsActive)
        {
            return StatusCode(StatusCodes.Status403Forbidden, "User is pending activation.");
        }

        var role = user.IsPlatformAdmin ? "Admin" : user.Role.ToString();
        var token = jwtTokenService.CreateToken(user.Id, user.TenantId, user.Username, role, user.IsPlatformAdmin);

        return Ok(new LoginResponse(token, user.Id, user.TenantId, user.Username, role, user.IsPlatformAdmin));
    }

    private static bool IsPasswordStrongEnough(string? password, out string error)
    {
        if (string.IsNullOrEmpty(password) || password.Length < 12)
        {
            error = "Password must be at least 12 characters.";
            return false;
        }
        if (!password.Any(char.IsUpper) || !password.Any(char.IsLower)
            || !password.Any(char.IsDigit) || !password.Any(c => !char.IsLetterOrDigit(c)))
        {
            error = "Password must contain uppercase, lowercase, digit, and a non-alphanumeric character.";
            return false;
        }
        error = string.Empty;
        return true;
    }

    // ASP.NET Core's model validator requires validation attributes on a positional
    // record's *parameter* (not the synthesized property). Unprefixed attributes
    // target the parameter on positional records — using `[property: ...]` causes
    // ModelMetadata.ThrowIfRecordTypeHasValidationOnProperties() to throw.
    public sealed record RegisterRequest(
        [System.ComponentModel.DataAnnotations.Required, System.ComponentModel.DataAnnotations.StringLength(120, MinimumLength = 1)] string CompanyName,
        [System.ComponentModel.DataAnnotations.Required, System.ComponentModel.DataAnnotations.StringLength(60, MinimumLength = 1), System.ComponentModel.DataAnnotations.RegularExpression("^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$")] string CompanySlug,
        [System.ComponentModel.DataAnnotations.Required, System.ComponentModel.DataAnnotations.StringLength(80, MinimumLength = 1)] string Username,
        [System.ComponentModel.DataAnnotations.Required, System.ComponentModel.DataAnnotations.StringLength(256, MinimumLength = 12)] string Password);
    public sealed record LoginRequest(
        [System.ComponentModel.DataAnnotations.Required, System.ComponentModel.DataAnnotations.StringLength(80, MinimumLength = 1)] string Username,
        [System.ComponentModel.DataAnnotations.Required, System.ComponentModel.DataAnnotations.StringLength(256, MinimumLength = 1)] string Password);
    public sealed record LoginResponse(string AccessToken, Guid UserId, Guid TenantId, string Username, string Role, bool IsPlatformAdmin);
}

