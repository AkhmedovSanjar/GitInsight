namespace GitInsight.Domain.Interfaces;

public interface IJwtTokenService
{
    string CreateToken(Guid userId, Guid tenantId, string username, string role, bool isPlatformAdmin);
}
