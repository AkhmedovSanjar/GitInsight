using GitInsight.Application.DTOs;

namespace GitInsight.Application.Interfaces;

public interface IFolderEngineService
{
    Task<DashboardFolderDto> AddFolderAsync(Guid dashboardId, AddFolderRequest request, CancellationToken cancellationToken = default);
    Task MoveFolderAsync(Guid folderId, Guid newParentId, CancellationToken cancellationToken = default);
    Task DeleteFolderAsync(Guid folderId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<IssueDto>> ResolveIssuesForFolderAsync(Guid folderId, CancellationToken cancellationToken = default);
}
