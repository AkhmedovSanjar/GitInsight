using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Domain.Entities;

public sealed class GitHubConnection : ITenantScopedEntity
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public AuthType AuthType { get; set; }
    public string EncryptedToken { get; set; } = string.Empty;
    public long GitHubUserId { get; set; }
    public string GitHubLogin { get; set; } = string.Empty;
    public string[] Scopes { get; set; } = [];
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? LastSyncAt { get; set; }
}
