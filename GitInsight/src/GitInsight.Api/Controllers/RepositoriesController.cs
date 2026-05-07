using GitInsight.Application.DTOs;
using GitInsight.Application.Services;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/repositories")]
public sealed class RepositoriesController(
    IRepositoryRepository repositories,
    IIssueRepository issues,
    IGitHubProjectRepository projects,
    IIssueClassificationSettingsRepository classificationSettings,
    ITenantContext tenantContext) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<RepositoryDto>>> List(CancellationToken cancellationToken)
    {
        var items = await repositories.ListByTenantAsync(tenantContext.TenantId, cancellationToken);
        var repositoryIds = items.Select(x => x.Id).ToArray();
        var issueCounts = await issues.CountByRepositoryIdsAsync(repositoryIds, cancellationToken);
        var projectCounts = await projects.CountByRepositoryIdsAsync(repositoryIds, cancellationToken);

        var result = items.Select(x => new RepositoryDto(
            x.Id,
            x.GitHubId,
            x.Name,
            x.FullName,
            x.IsPrivate,
            x.StarCount,
            x.ForkCount,
            x.Language,
            issueCounts.TryGetValue(x.Id, out var issuesForRepository) ? issuesForRepository : 0,
            projectCounts.TryGetValue(x.Id, out var projectsForRepository) ? projectsForRepository : 0,
            x.LastSyncAt)).ToList();
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<RepositoryDto>> Get(Guid id, CancellationToken cancellationToken)
    {
        var entity = await repositories.GetByIdAsync(id, cancellationToken);
        if (entity is null)
        {
            return NotFound();
        }

        var issueCounts = await issues.CountByRepositoryIdsAsync([entity.Id], cancellationToken);
        var projectCounts = await projects.CountByRepositoryIdsAsync([entity.Id], cancellationToken);

        return Ok(new RepositoryDto(
            entity.Id,
            entity.GitHubId,
            entity.Name,
            entity.FullName,
            entity.IsPrivate,
            entity.StarCount,
            entity.ForkCount,
            entity.Language,
            issueCounts.TryGetValue(entity.Id, out var issuesForRepository) ? issuesForRepository : 0,
            projectCounts.TryGetValue(entity.Id, out var projectsForRepository) ? projectsForRepository : 0,
            entity.LastSyncAt));
    }

    [HttpPost("{id:guid}/sync")]
    public IActionResult TriggerSync(Guid id)
        => Accepted(new { RepositoryId = id, Status = "Queued" });

    [HttpGet("{repoId:guid}/issues")]
    public async Task<ActionResult<IReadOnlyList<IssueDto>>> ListIssues(Guid repoId, [FromQuery] int skip = 0, [FromQuery] int take = 100, CancellationToken cancellationToken = default)
    {
        var settings = await classificationSettings.GetOrCreateAsync(tenantContext.TenantId, cancellationToken);
        var entities = (await issues.ListByRepositoryAsync(repoId, skip, take, cancellationToken))
            .Where(x => !x.IsPullRequest)
            .ToList();

        return Ok(entities.Select(x => new IssueDto(
            x.Id,
            x.Number,
            x.Title,
            x.State.ToString(),
            x.IsPullRequest,
            x.AuthorLogin,
            x.UpdatedAt,
            x.Labels.Select(y => y.Name).OrderBy(y => y).ToList(),
            IssueClassifier.ClassifyType(x, settings),
            BuildGitHubWorkItemUrl(x.Repository?.FullName, x.Number, x.IsPullRequest))).ToList());
    }

    private static string? BuildGitHubWorkItemUrl(string? fullName, int number, bool isPullRequest)
        => string.IsNullOrWhiteSpace(fullName)
            ? null
            : $"https://github.com/{fullName}/{(isPullRequest ? "pull" : "issues")}/{number}";
}


