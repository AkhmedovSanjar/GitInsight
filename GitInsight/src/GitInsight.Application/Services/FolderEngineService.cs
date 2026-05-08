using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;
using GitInsight.Domain.ValueObjects;

namespace GitInsight.Application.Services;

public sealed class FolderEngineService(
    IDashboardFolderRepository folders,
    IIssueRepository issues,
    IRepositoryRepository repositories,
    IIssueClassificationSettingsRepository classificationSettings,
    ITenantContext tenantContext) : IFolderEngineService
{
    public async Task<DashboardFolderDto> AddFolderAsync(Guid dashboardId, AddFolderRequest request, CancellationToken cancellationToken = default)
    {
        var parsedType = Enum.TryParse<FolderType>(request.FolderType, true, out var folderType)
            ? folderType
            : FolderType.Custom;

        FolderFilterRule? rule = null;
        if (!string.IsNullOrWhiteSpace(request.FilterField) &&
            !string.IsNullOrWhiteSpace(request.FilterOperator) &&
            !string.IsNullOrWhiteSpace(request.FilterValue) &&
            Enum.TryParse<FilterOperator>(request.FilterOperator, true, out var filterOperator) &&
            Enum.IsDefined(filterOperator))
        {
            // Enum.TryParse accepts numeric strings even when no member is
            // defined for that value; IsDefined rejects "999" -> (FilterOperator)999.
            rule = new FolderFilterRule(request.FilterField, filterOperator, request.FilterValue);
        }

        var folder = new DashboardFolder
        {
            Id = Guid.NewGuid(),
            DashboardId = dashboardId,
            ParentFolderId = request.ParentFolderId,
            Name = request.Name,
            FolderType = parsedType,
            FilterRule = rule,
            SortOrder = 0
        };

        await folders.AddAsync(folder, cancellationToken);
        return new DashboardFolderDto(folder.Id, folder.Name, folder.FolderType.ToString(), folder.SortOrder, []);
    }

    public async Task MoveFolderAsync(Guid folderId, Guid newParentId, CancellationToken cancellationToken = default)
    {
        var folder = await folders.GetByIdAsync(folderId, cancellationToken)
            ?? throw new InvalidOperationException("Folder not found.");

        folder.ParentFolderId = newParentId;
        await folders.UpdateAsync(folder, cancellationToken);
    }

    public Task DeleteFolderAsync(Guid folderId, CancellationToken cancellationToken = default)
        => folders.DeleteAsync(folderId, cancellationToken);

    public async Task<IReadOnlyList<IssueDto>> ResolveIssuesForFolderAsync(Guid folderId, CancellationToken cancellationToken = default)
    {
        var folder = await folders.GetByIdAsync(folderId, cancellationToken)
            ?? throw new InvalidOperationException("Folder not found.");

        var dashboardFolders = await folders.ListByDashboardAsync(folder.DashboardId, cancellationToken);
        var repositoryFolder = ResolveRepositoryFolder(folder, dashboardFolders);
        if (repositoryFolder is null)
        {
            return [];
        }

        var tenantRepositories = await repositories.ListByTenantAsync(tenantContext.TenantId, cancellationToken);
        var repo = tenantRepositories.FirstOrDefault(x =>
            string.Equals(x.Name, repositoryFolder.Name, StringComparison.OrdinalIgnoreCase) ||
            string.Equals(x.FullName, repositoryFolder.Name, StringComparison.OrdinalIgnoreCase));

        if (repo is null)
        {
            return [];
        }

        var allIssues = await issues.ListByRepositoryAsync(repo.Id, 0, 1000, cancellationToken);
        var filtered = ApplyFolderFilter(folder, allIssues);
        var settings = await classificationSettings.GetOrCreateAsync(tenantContext.TenantId, cancellationToken);

        return filtered
            .Select(x => new IssueDto(
                x.Id,
                x.Number,
                x.Title,
                x.State.ToString(),
                x.IsPullRequest,
                x.AuthorLogin,
                x.UpdatedAt,
                x.Labels.Select(y => y.Name).OrderBy(y => y).ToList(),
                IssueClassifier.ClassifyType(x, settings),
                BuildGitHubIssueUrl(x.Repository?.FullName, x.Number)))
            .ToList();
    }

    private static string? BuildGitHubIssueUrl(string? fullName, int number)
        => string.IsNullOrWhiteSpace(fullName) ? null : $"https://github.com/{fullName}/issues/{number}";

    private static DashboardFolder? ResolveRepositoryFolder(DashboardFolder folder, IReadOnlyList<DashboardFolder> dashboardFolders)
    {
        var map = dashboardFolders.ToDictionary(x => x.Id);
        var current = folder;

        while (true)
        {
            if (current.FolderType == FolderType.Repository)
            {
                return current;
            }

            if (current.ParentFolderId is not Guid parentId || !map.TryGetValue(parentId, out current))
            {
                return null;
            }
        }
    }

    private static IEnumerable<Issue> ApplyFolderFilter(DashboardFolder folder, IEnumerable<Issue> source)
    {
        var items = source;

        if (folder.FolderType == FolderType.Status)
        {
            if (string.Equals(folder.Name, "open", StringComparison.OrdinalIgnoreCase))
            {
                items = items.Where(x => x.State == IssueState.Open);
            }
            else if (string.Equals(folder.Name, "closed", StringComparison.OrdinalIgnoreCase))
            {
                items = items.Where(x => x.State == IssueState.Closed);
            }
        }

        if (folder.FilterRule is { } filter)
        {
            if (string.Equals(filter.FieldName, "label", StringComparison.OrdinalIgnoreCase))
            {
                items = items.Where(x => x.Labels.Any(l => string.Equals(l.Name, filter.Value, StringComparison.OrdinalIgnoreCase)));
            }
            else if (string.Equals(filter.FieldName, "state", StringComparison.OrdinalIgnoreCase))
            {
                var desired = string.Equals(filter.Value, "open", StringComparison.OrdinalIgnoreCase) ? IssueState.Open : IssueState.Closed;
                items = items.Where(x => x.State == desired);
            }
        }

        return items;
    }
}
