using GitInsight.Application.DTOs;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/projects")]
public sealed class ProjectsController(
    IGitHubProjectRepository projects,
    IRepositoryRepository repositories,
    IIssueRepository issues,
    ITenantContext tenantContext) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<ProjectDto>>> List(CancellationToken cancellationToken)
    {
        var tenantProjects = await projects.ListByTenantAsync(tenantContext.TenantId, cancellationToken);
        var tenantRepositories = await repositories.ListByTenantAsync(tenantContext.TenantId, cancellationToken);
        var repositoriesById = tenantRepositories.ToDictionary(x => x.Id, x => x.FullName);
        var issueCounts = await issues.CountByRepositoryIdsAsync(tenantRepositories.Select(x => x.Id).ToArray(), cancellationToken);

        var result = tenantProjects.Select(x =>
        {
            var issuesCount = x.RepositoryId.HasValue && issueCounts.TryGetValue(x.RepositoryId.Value, out var count)
                ? count
                : 0;

            var repositoryName = x.RepositoryId.HasValue && repositoriesById.TryGetValue(x.RepositoryId.Value, out var fullName)
                ? fullName
                : null;

            return new ProjectDto(
                x.Id,
                x.GitHubNodeId,
                x.Title,
                x.Description,
                x.Status,
                x.RepositoryId,
                repositoryName,
                issuesCount);
        }).ToList();

        return Ok(result);
    }
}
