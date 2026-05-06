using GitInsight.Domain.Entities;

namespace GitInsight.Domain.Interfaces;

public interface ITeamMembershipRepository
{
    Task<IReadOnlyList<TeamMembership>> ListByTeamAndCycleAsync(Guid teamId, Guid cycleId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<TeamMembership>> ListByTenantAndCycleAsync(Guid tenantId, Guid cycleId, CancellationToken cancellationToken = default);
    Task ReplaceForTeamAndCycleAsync(Guid teamId, Guid cycleId, IReadOnlyCollection<string> gitHubLogins, CancellationToken cancellationToken = default);
    Task DeleteByTeamAsync(Guid teamId, CancellationToken cancellationToken = default);
    Task DeleteByCycleAsync(Guid cycleId, CancellationToken cancellationToken = default);
}
