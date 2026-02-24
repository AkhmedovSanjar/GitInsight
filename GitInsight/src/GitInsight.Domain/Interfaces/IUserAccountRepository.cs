using GitInsight.Domain.Enums;

namespace GitInsight.Domain.Interfaces;

public interface IUserAccountRepository
{
    Task<UserAccount?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<UserAccount?> GetByUsernameAsync(string username, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<UserAccount>> ListAllAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<UserAccount>> ListPendingAdminRequestsAsync(CancellationToken cancellationToken = default);
    Task AddAsync(UserAccount user, CancellationToken cancellationToken = default);
    Task UpdateAsync(UserAccount user, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);
}
