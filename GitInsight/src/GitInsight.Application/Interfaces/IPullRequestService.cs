using GitInsight.Application.DTOs;

namespace GitInsight.Application.Interfaces;

public interface IPullRequestService
{
    Task<IReadOnlyList<PullRequestDto>> ListByRepositoryAsync(Guid repositoryId, bool failingOnly, int skip, int take, CancellationToken cancellationToken = default);
    Task<PullRequestDetailDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<FlakyCheckDto>> ListFlakyChecksAsync(Guid repositoryId, int minFailingPrs, CancellationToken cancellationToken = default);
}
