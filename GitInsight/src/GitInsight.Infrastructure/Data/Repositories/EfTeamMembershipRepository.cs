using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Data.Repositories;

public sealed class EfTeamMembershipRepository(GitInsightDbContext db) : ITeamMembershipRepository
{
    public async Task<IReadOnlyList<TeamMembership>> ListByTeamAndCycleAsync(Guid teamId, Guid cycleId, CancellationToken cancellationToken = default)
        => await db.TeamMemberships
            .Where(x => x.TeamId == teamId && x.CycleId == cycleId)
            .OrderBy(x => x.GitHubLogin)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<TeamMembership>> ListByTenantAndCycleAsync(Guid tenantId, Guid cycleId, CancellationToken cancellationToken = default)
        => await db.TeamMemberships
            .Where(x => x.TenantId == tenantId && x.CycleId == cycleId)
            .ToListAsync(cancellationToken);

    public async Task ReplaceForTeamAndCycleAsync(Guid teamId, Guid cycleId, IReadOnlyCollection<string> gitHubLogins, CancellationToken cancellationToken = default)
    {
        var existing = await db.TeamMemberships
            .Where(x => x.TeamId == teamId && x.CycleId == cycleId)
            .ToListAsync(cancellationToken);
        db.TeamMemberships.RemoveRange(existing);

        var team = await db.Teams.FirstOrDefaultAsync(x => x.Id == teamId, cancellationToken);
        if (team is null)
        {
            await db.SaveChangesAsync(cancellationToken);
            return;
        }

        foreach (var login in gitHubLogins
            .Select(x => (x ?? string.Empty).Trim().TrimStart('@').ToLowerInvariant())
            .Where(x => x.Length > 0)
            .Distinct())
        {
            db.TeamMemberships.Add(new TeamMembership
            {
                Id = Guid.NewGuid(),
                TenantId = team.TenantId,
                TeamId = teamId,
                CycleId = cycleId,
                GitHubLogin = login,
                CreatedAt = DateTimeOffset.UtcNow,
            });
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteByTeamAsync(Guid teamId, CancellationToken cancellationToken = default)
    {
        var items = await db.TeamMemberships
            .Where(x => x.TeamId == teamId)
            .ToListAsync(cancellationToken);
        if (items.Count == 0)
        {
            return;
        }

        db.TeamMemberships.RemoveRange(items);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteByCycleAsync(Guid cycleId, CancellationToken cancellationToken = default)
    {
        var items = await db.TeamMemberships
            .Where(x => x.CycleId == cycleId)
            .ToListAsync(cancellationToken);
        if (items.Count == 0)
        {
            return;
        }

        db.TeamMemberships.RemoveRange(items);
        await db.SaveChangesAsync(cancellationToken);
    }
}
