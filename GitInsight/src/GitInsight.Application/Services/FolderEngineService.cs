using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;
using GitInsight.Domain.ValueObjects;

namespace GitInsight.Application.Services;

public sealed class FolderEngineService(IDashboardFolderRepository folders, IIssueRepository issues) : IFolderEngineService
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
            Enum.TryParse<FilterOperator>(request.FilterOperator, true, out var filterOperator))
        {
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

        var allIssues = await issues.ListByRepositoryAsync(folder.DashboardId, 0, 500, cancellationToken);
        return allIssues.Select(x => new IssueDto(x.Id, x.Number, x.Title, x.State.ToString(), x.IsPullRequest, x.AuthorLogin, x.UpdatedAt)).ToList();
    }
}
