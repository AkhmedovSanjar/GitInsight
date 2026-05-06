using GitInsight.Application.DTOs;

namespace GitInsight.Application.Interfaces;

public interface ITeamService
{
    Task<IReadOnlyList<TeamDto>> ListAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task<TeamDto> CreateAsync(Guid tenantId, CreateTeamRequest request, CancellationToken cancellationToken = default);
    Task<TeamDto?> UpdateAsync(Guid tenantId, Guid teamId, UpdateTeamRequest request, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid tenantId, Guid teamId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<TeamMembershipDto>> ListMembershipsAsync(Guid tenantId, Guid teamId, Guid cycleId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<TeamMembershipDto>> ReplaceMembershipsAsync(Guid tenantId, Guid teamId, Guid cycleId, ReplaceTeamMembershipsRequest request, CancellationToken cancellationToken = default);
}
