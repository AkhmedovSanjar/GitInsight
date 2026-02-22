namespace GitInsight.Domain.Interfaces;

public interface IMilestoneRepository
{
    Task UpsertAsync(Milestone milestone, CancellationToken cancellationToken = default);
    Task DeleteByGitHubIdAsync(Guid repositoryId, long gitHubId, CancellationToken cancellationToken = default);
}
