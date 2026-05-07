using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Services;

public sealed class OrganizationScopeService(
    IOrganizationScopeSettingsRepository settingsRepo,
    IGitHubConnectionRepository connections,
    IGitHubApiClient gitHubApiClient,
    IEncryptionService encryptionService) : IOrganizationScopeService
{
    public async Task<IReadOnlyList<string>> ListAvailableAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        var connection = (await connections.ListByTenantAsync(tenantId, cancellationToken)).FirstOrDefault();
        if (connection is null)
        {
            return [];
        }

        string token;
        try
        {
            token = encryptionService.Decrypt(connection.EncryptedToken);
        }
        catch
        {
            return [];
        }

        var orgs = new List<string>();
        const int pageSize = 100;
        var page = 1;
        while (true)
        {
            var batch = await gitHubApiClient.ListUserOrganizationsAsync(token, page, pageSize, cancellationToken);
            if (batch.Count == 0) break;
            foreach (var o in batch)
            {
                if (!string.IsNullOrWhiteSpace(o.Login)) orgs.Add(o.Login);
            }
            if (batch.Count < pageSize) break;
            page++;
        }

        return orgs.Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(x => x, StringComparer.OrdinalIgnoreCase).ToList();
    }

    public async Task<OrganizationScopeDto> GetAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        var settings = await settingsRepo.GetOrCreateAsync(tenantId, cancellationToken);
        return ToDto(settings);
    }

    public async Task<OrganizationScopeDto> UpdateAsync(Guid tenantId, UpdateOrganizationScopeRequest request, CancellationToken cancellationToken = default)
    {
        var settings = await settingsRepo.GetOrCreateAsync(tenantId, cancellationToken);

        var normalized = (request.SelectedOrganizations ?? [])
            .Select(s => s?.Trim())
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .Select(s => s!)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(s => s, StringComparer.OrdinalIgnoreCase)
            .ToArray();

        settings.SelectedOrganizations = normalized;
        await settingsRepo.UpdateAsync(settings, cancellationToken);
        return ToDto(settings);
    }

    private static OrganizationScopeDto ToDto(OrganizationScopeSettings settings)
        => new(settings.SelectedOrganizations ?? [], settings.UpdatedAt);
}
