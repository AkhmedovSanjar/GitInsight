using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Services;

public sealed class TeamService(ITeamRepository teams, ITeamMembershipRepository memberships) : ITeamService
{
    public async Task<IReadOnlyList<TeamDto>> ListAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        var items = await teams.ListByTenantAsync(tenantId, cancellationToken);
        return items.Select(ToDto).ToList();
    }

    public async Task<TeamDto> CreateAsync(Guid tenantId, CreateTeamRequest request, CancellationToken cancellationToken = default)
    {
        var team = new Team
        {
            Id = Guid.NewGuid(),
            TenantId = tenantId,
            Name = NormalizeName(request.Name),
            ColorHex = NormalizeColor(request.ColorHex),
            SortOrder = await teams.GetNextSortOrderAsync(tenantId, cancellationToken),
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };
        await teams.AddAsync(team, cancellationToken);
        return ToDto(team);
    }

    public async Task<TeamDto?> UpdateAsync(Guid tenantId, Guid teamId, UpdateTeamRequest request, CancellationToken cancellationToken = default)
    {
        var team = await teams.GetByIdAsync(teamId, cancellationToken);
        if (team is null || team.TenantId != tenantId)
        {
            return null;
        }

        team.Name = NormalizeName(request.Name);
        team.ColorHex = NormalizeColor(request.ColorHex);
        if (request.SortOrder.HasValue)
        {
            team.SortOrder = request.SortOrder.Value;
        }
        team.UpdatedAt = DateTimeOffset.UtcNow;
        await teams.UpdateAsync(team, cancellationToken);
        return ToDto(team);
    }

    public async Task DeleteAsync(Guid tenantId, Guid teamId, CancellationToken cancellationToken = default)
    {
        var team = await teams.GetByIdAsync(teamId, cancellationToken);
        if (team is null || team.TenantId != tenantId)
        {
            return;
        }

        await memberships.DeleteByTeamAsync(teamId, cancellationToken);
        await teams.DeleteAsync(teamId, cancellationToken);
    }

    public async Task<IReadOnlyList<TeamMembershipDto>> ListMembershipsAsync(Guid tenantId, Guid teamId, Guid cycleId, CancellationToken cancellationToken = default)
    {
        var team = await teams.GetByIdAsync(teamId, cancellationToken);
        if (team is null || team.TenantId != tenantId)
        {
            return [];
        }

        var items = await memberships.ListByTeamAndCycleAsync(teamId, cycleId, cancellationToken);
        return items.Select(x => new TeamMembershipDto(x.GitHubLogin)).ToList();
    }

    public async Task<IReadOnlyList<TeamMembershipDto>> ReplaceMembershipsAsync(Guid tenantId, Guid teamId, Guid cycleId, ReplaceTeamMembershipsRequest request, CancellationToken cancellationToken = default)
    {
        var team = await teams.GetByIdAsync(teamId, cancellationToken);
        if (team is null || team.TenantId != tenantId)
        {
            return [];
        }

        await memberships.ReplaceForTeamAndCycleAsync(teamId, cycleId, request.GitHubLogins ?? [], cancellationToken);
        return await ListMembershipsAsync(tenantId, teamId, cycleId, cancellationToken);
    }

    private static TeamDto ToDto(Team t)
        => new(t.Id, t.Name, t.ColorHex, t.SortOrder, t.CreatedAt, t.UpdatedAt);

    private static string NormalizeName(string? value)
        => string.IsNullOrWhiteSpace(value) ? "Untitled team" : value.Trim();

    private static string NormalizeColor(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return "#6B7280";
        var trimmed = value.Trim();
        if (!trimmed.StartsWith('#')) trimmed = "#" + trimmed;
        return trimmed.Length is 4 or 7 ? trimmed : "#6B7280";
    }
}
