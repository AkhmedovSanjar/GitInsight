using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfUserAccountRepository(GitInsightDbContext db) : IUserAccountRepository
{
    public Task<UserAccount?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => db.UserAccounts.IgnoreQueryFilters().FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

    public Task<UserAccount?> GetByUsernameAsync(string username, CancellationToken cancellationToken = default)
        => db.UserAccounts.IgnoreQueryFilters().FirstOrDefaultAsync(x => x.Username == username, cancellationToken);

    public async Task<IReadOnlyList<UserAccount>> ListAllAsync(CancellationToken cancellationToken = default)
        => await db.UserAccounts.IgnoreQueryFilters()
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<UserAccount>> ListPendingAdminRequestsAsync(CancellationToken cancellationToken = default)
        => await db.UserAccounts.IgnoreQueryFilters()
            .Where(x => !x.IsPlatformAdmin && !x.IsActive && x.RequestedAdmin)
            .OrderBy(x => x.CreatedAt)
            .ToListAsync(cancellationToken);

    public async Task AddAsync(UserAccount user, CancellationToken cancellationToken = default)
    {
        db.UserAccounts.Add(user);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateAsync(UserAccount user, CancellationToken cancellationToken = default)
    {
        db.UserAccounts.Update(user);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var user = await db.UserAccounts.IgnoreQueryFilters().FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (user is null)
        {
            return;
        }

        db.UserAccounts.Remove(user);
        await db.SaveChangesAsync(cancellationToken);
    }
}
