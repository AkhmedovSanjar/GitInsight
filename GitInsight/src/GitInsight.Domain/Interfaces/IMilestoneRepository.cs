namespace GitInsight.Domain.Interfaces;

public interface IMilestoneRepository
{
    Task UpsertAsync(Milestone milestone, CancellationToken cancellationToken = default);
    Task UpsertRangeAsync(IEnumerable<Milestone> milestones, CancellationToken cancellationToken = default);
    Task DeleteByGitHubIdAsync(Guid repositoryId, long gitHubId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Milestone>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default);
}
