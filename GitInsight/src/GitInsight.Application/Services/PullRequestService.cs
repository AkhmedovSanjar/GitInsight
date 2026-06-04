using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Services;

public sealed class PullRequestService(
    IPullRequestRepository pullRequests,
    ICheckRunRepository checkRuns,
    IRepositoryRepository repositories) : IPullRequestService
{
    public async Task<IReadOnlyList<FlakyCheckDto>> ListFlakyChecksAsync(Guid repositoryId, int minFailingPrs, CancellationToken cancellationToken = default)
    {
        var aggregates = await checkRuns.ListFlakyChecksByRepositoryIdsAsync([repositoryId], minFailingPrs, cancellationToken);
        if (aggregates.Count == 0)
        {
            return [];
        }

        var repo = await repositories.GetByIdAsync(repositoryId, cancellationToken);
        var fullName = repo?.FullName ?? string.Empty;

        return aggregates.Select(a => new FlakyCheckDto(
            a.CheckName,
            a.RepositoryId,
            fullName,
            a.FailingPrCount,
            a.TotalFailureCount,
            a.Prs.Select(p => new FlakyCheckPrDto(
                p.PullRequestId,
                p.PullRequestNumber,
                p.PullRequestTitle,
                BuildUrl(fullName, p.PullRequestNumber),
                p.FailureCount,
                p.LastFailureAt)).ToList())).ToList();
    }


    public async Task<IReadOnlyList<PullRequestDto>> ListByRepositoryAsync(Guid repositoryId, bool failingOnly, int skip, int take, CancellationToken cancellationToken = default)
    {
        var entities = await pullRequests.ListByRepositoryIdsWithChecksAsync([repositoryId], cancellationToken);

        var projected = entities.Select(ToDto);

        if (failingOnly)
        {
            projected = projected.Where(x => x.HasFailingChecks);
        }

        return projected
            .Skip(skip)
            .Take(take)
            .ToList();
    }

    public async Task<PullRequestDetailDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var pr = await pullRequests.GetByIdAsync(id, cancellationToken);
        if (pr is null)
        {
            return null;
        }

        var dto = ToDto(pr);
        var checks = pr.CheckRuns
            // Stable order: failing first (so the worst news leads), then by completed time desc.
            .OrderBy(c => c.Conclusion == CheckConclusion.Failure ? 0 : 1)
            .ThenByDescending(c => c.CompletedAt ?? DateTimeOffset.MinValue)
            .Select(c => new CheckRunDto(
                c.Id,
                c.Name,
                c.Status.ToString(),
                c.Conclusion.ToString(),
                c.StartedAt,
                c.CompletedAt,
                c.DetailsUrl))
            .ToList();

        return new PullRequestDetailDto(dto, checks);
    }

    private static PullRequestDto ToDto(PullRequest pr)
    {
        // Latest run per check name on the PR's current HeadSha. Re-running CI on the same SHA
        // would over-count if we just summed; the delete-then-upsert in sync keeps this clean
        // for the same SHA, but a force-push leaves prior SHA history behind that we ignore here.
        var currentShaChecks = pr.CheckRuns.Where(c => c.HeadSha == pr.HeadSha).ToList();
        var failingCount = currentShaChecks.Count(c => c.Conclusion == CheckConclusion.Failure);
        return new PullRequestDto(
            pr.Id,
            pr.Number,
            pr.Title,
            pr.RepositoryId,
            pr.Repository?.FullName ?? string.Empty,
            pr.AuthorLogin,
            pr.State.ToString(),
            pr.IsDraft,
            pr.HeadSha,
            pr.HeadRef,
            pr.BaseRef,
            BuildUrl(pr.Repository?.FullName, pr.Number),
            pr.CreatedAt,
            pr.UpdatedAt,
            pr.MergedAt,
            failingCount,
            failingCount > 0);
    }

    private static string? BuildUrl(string? fullName, int number)
        => string.IsNullOrWhiteSpace(fullName) ? null : $"https://github.com/{fullName}/pull/{number}";
}
