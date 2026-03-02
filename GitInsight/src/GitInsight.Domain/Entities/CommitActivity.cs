using GitInsight.Domain.Interfaces;

namespace GitInsight.Domain.Entities;

public sealed class CommitActivity : ITenantScopedEntity
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public Guid RepositoryId { get; set; }
    public string Sha { get; set; } = string.Empty;
    public string AuthorLogin { get; set; } = string.Empty;
    public DateTimeOffset CommittedAt { get; set; }
    public int Additions { get; set; }
    public int Deletions { get; set; }

    public Repository? Repository { get; set; }
}
