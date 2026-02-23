using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using GitInsight.Domain.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;

namespace GitInsight.Infrastructure.Security;

public sealed class JwtTokenService(IConfiguration configuration) : IJwtTokenService
{
    public string CreateToken(Guid userId, Guid tenantId, string username, string role, bool isPlatformAdmin)
    {
        var key = configuration["Auth:Jwt:Key"] ?? "dev-only-change-me-key-with-at-least-32-chars";
        var issuer = configuration["Auth:Jwt:Issuer"] ?? "GitInsight";
        var audience = configuration["Auth:Jwt:Audience"] ?? "GitInsight.Client";
        var expiresMinutes = int.TryParse(configuration["Auth:Jwt:ExpiresMinutes"], out var parsed) ? parsed : 480;

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, userId.ToString()),
            new("tenant_id", tenantId.ToString()),
            new(ClaimTypes.Name, username),
            new(ClaimTypes.Role, role),
            new("is_platform_admin", isPlatformAdmin ? "true" : "false")
        };

        var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key));
        var credentials = new SigningCredentials(signingKey, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(expiresMinutes),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
