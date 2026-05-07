using GitInsight.Domain.Interfaces;

namespace GitInsight.Domain.Entities;

public sealed class Label : ITenantScopedEntity
{
    public Guid Id { get; set; }
    public Guid TenantId { get; set; }
    public Guid RepositoryId { get; set; }
    public long GitHubId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Color { get; set; } = "000000";
    public string? Description { get; set; }

    public Repository? Repository { get; set; }
    public ICollection<Issue> Issues { get; set; } = new List<Issue>();
}
