using GitInsight.Application.DTOs;
using GitInsight.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/labels")]
public sealed class LabelsController(ILabelRepository labels, ITenantContext tenantContext) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<LabelDto>>> List(
        [FromQuery] string? repositoryIds = null,
        [FromQuery] string? search = null,
        CancellationToken cancellationToken = default)
    {
        var parsedRepositoryIds = (repositoryIds ?? string.Empty)
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(x => Guid.TryParse(x, out var id) ? id : Guid.Empty)
            .Where(x => x != Guid.Empty)
            .Distinct()
            .ToArray();

        var items = parsedRepositoryIds.Length > 0
            ? await labels.ListByRepositoryIdsAsync(parsedRepositoryIds, cancellationToken)
            : await labels.ListByTenantAsync(tenantContext.TenantId, search, cancellationToken);

        var filtered = string.IsNullOrWhiteSpace(search)
            ? items
            : items.Where(x => x.Name.Contains(search.Trim(), StringComparison.OrdinalIgnoreCase)).ToList();

        return Ok(filtered
            .OrderBy(x => x.Name)
            .Select(x => new LabelDto(x.Id, x.Name, x.Color, x.Description, x.RepositoryId))
            .ToList());
    }
}
