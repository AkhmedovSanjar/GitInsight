using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfDashboardFolderRepository(GitInsightDbContext db) : IDashboardFolderRepository
{
    public Task<DashboardFolder?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => db.DashboardFolders.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

    public async Task<IReadOnlyList<DashboardFolder>> ListByDashboardAsync(Guid dashboardId, CancellationToken cancellationToken = default)
        => await db.DashboardFolders.Where(x => x.DashboardId == dashboardId).OrderBy(x => x.SortOrder).ToListAsync(cancellationToken);

    public async Task AddAsync(DashboardFolder folder, CancellationToken cancellationToken = default)
    {
        db.DashboardFolders.Add(folder);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateAsync(DashboardFolder folder, CancellationToken cancellationToken = default)
    {
        db.DashboardFolders.Update(folder);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(Guid folderId, CancellationToken cancellationToken = default)
    {
        var folder = await db.DashboardFolders.FirstOrDefaultAsync(x => x.Id == folderId, cancellationToken);
        if (folder is null)
        {
            return;
        }

        db.DashboardFolders.Remove(folder);
        await db.SaveChangesAsync(cancellationToken);
    }
}
