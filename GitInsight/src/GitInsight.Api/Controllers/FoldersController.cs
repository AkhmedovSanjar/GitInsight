using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api")]
public sealed class FoldersController(IFolderEngineService folderEngine) : ControllerBase
{
    [HttpPost("dashboards/{dashboardId:guid}/folders")]
    public async Task<ActionResult<DashboardFolderDto>> AddFolder(Guid dashboardId, [FromBody] AddFolderRequest request, CancellationToken cancellationToken)
    {
        var folder = await folderEngine.AddFolderAsync(dashboardId, request, cancellationToken);
        return Ok(folder);
    }

    [HttpPut("folders/{folderId:guid}/move")]
    public async Task<IActionResult> Move(Guid folderId, [FromBody] MoveFolderRequest request, CancellationToken cancellationToken)
    {
        await folderEngine.MoveFolderAsync(folderId, request.NewParentFolderId, cancellationToken);
        return NoContent();
    }

    [HttpDelete("folders/{folderId:guid}")]
    public async Task<IActionResult> Delete(Guid folderId, CancellationToken cancellationToken)
    {
        await folderEngine.DeleteFolderAsync(folderId, cancellationToken);
        return NoContent();
    }

    [HttpGet("folders/{folderId:guid}/issues")]
    public async Task<ActionResult<IReadOnlyList<IssueDto>>> ResolveIssues(Guid folderId, CancellationToken cancellationToken)
    {
        var issues = await folderEngine.ResolveIssuesForFolderAsync(folderId, cancellationToken);
        return Ok(issues);
    }
}


