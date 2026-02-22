namespace GitInsight.Domain.Interfaces;

public interface IGitHubProjectRepository
{
    Task UpsertRangeAsync(IEnumerable<GitHubProject> projects, CancellationToken cancellationToken = default);
}
