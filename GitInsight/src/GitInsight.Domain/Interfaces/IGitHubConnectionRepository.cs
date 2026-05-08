namespace GitInsight.Domain.Interfaces;

public interface IGitHubConnectionRepository
{
    Task<IReadOnlyList<GitHubConnection>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task<GitHubConnection?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<GitHubConnection>> ListByGitHubLoginAsync(string gitHubLogin, CancellationToken cancellationToken = default);
    Task AddAsync(GitHubConnection connection, CancellationToken cancellationToken = default);
    Task UpdateAsync(GitHubConnection connection, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);
}
