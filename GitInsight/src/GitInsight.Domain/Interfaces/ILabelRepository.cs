namespace GitInsight.Domain.Interfaces;

public interface ILabelRepository
{
    Task UpsertAsync(Label label, CancellationToken cancellationToken = default);
    Task DeleteByGitHubIdAsync(Guid repositoryId, long gitHubId, CancellationToken cancellationToken = default);
}
