namespace GitInsight.Domain.Interfaces;

public interface ILabelRepository
{
    Task UpsertAsync(Label label, CancellationToken cancellationToken = default);
    Task UpsertRangeAsync(IEnumerable<Label> labels, CancellationToken cancellationToken = default);
    Task DeleteByGitHubIdAsync(Guid repositoryId, long gitHubId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Label>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Label>> ListByTenantAsync(Guid tenantId, string? search = null, CancellationToken cancellationToken = default);
}
