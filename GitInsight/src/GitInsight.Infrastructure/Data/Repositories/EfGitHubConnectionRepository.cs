using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfGitHubConnectionRepository(GitInsightDbContext db) : IGitHubConnectionRepository
{
    public async Task<IReadOnlyList<GitHubConnection>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        db.AssertTenantMatches(tenantId);
        return await db.GitHubConnections.Where(x => x.TenantId == tenantId).ToListAsync(cancellationToken);
    }

    public Task<GitHubConnection?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => db.GitHubConnections.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

    public async Task<IReadOnlyList<GitHubConnection>> ListByGitHubLoginAsync(string gitHubLogin, CancellationToken cancellationToken = default)
        => await db.GitHubConnections
            .IgnoreQueryFilters()
            .Where(x => x.GitHubLogin.ToLower() == gitHubLogin.ToLower())
            .ToListAsync(cancellationToken);

    public async Task AddAsync(GitHubConnection connection, CancellationToken cancellationToken = default)
    {
        db.GitHubConnections.Add(connection);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateAsync(GitHubConnection connection, CancellationToken cancellationToken = default)
    {
        db.GitHubConnections.Update(connection);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await db.GitHubConnections.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (entity is null)
        {
            return;
        }

        db.GitHubConnections.Remove(entity);
        await db.SaveChangesAsync(cancellationToken);
    }
}
