using GitInsight.Domain.Interfaces;

namespace GitInsight.Domain.Entities;

public sealed class GitHubProject : ITenantScopedEntity
{
    public Guid Id { get; set; }
    public Guid? RepositoryId { get; set; }
    public Guid TenantId { get; set; }
    public string GitHubNodeId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string Status { get; set; } = "active";

    public Repository? Repository { get; set; }
}
