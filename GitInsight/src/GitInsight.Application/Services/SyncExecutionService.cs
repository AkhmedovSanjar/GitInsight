using GitInsight.Application.Interfaces;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Services;

public sealed class SyncExecutionService(
    ITenantContext tenantContext,
    ISyncJobRepository syncJobs,
    IGitHubConnectionRepository connections,
    IRepositoryRepository repositories,
    IIssueRepository issues,
    IGitHubApiClient gitHubApiClient,
    IEncryptionService encryptionService) : ISyncExecutionService
{
    public async Task ExecuteJobAsync(Guid tenantId, Guid jobId, CancellationToken cancellationToken = default)
    {
        tenantContext.SetTenant(tenantId);

        var job = await syncJobs.GetByIdAsync(jobId, cancellationToken)
            ?? throw new InvalidOperationException("Sync job not found.");

        if (job.Status is SyncStatus.Cancelled or SyncStatus.Completed)
        {
            return;
        }

        var connection = await connections.GetByIdAsync(job.ConnectionId, cancellationToken)
            ?? throw new InvalidOperationException("GitHub connection not found.");

        var since = connection.LastSyncAt;
        var token = encryptionService.Decrypt(connection.EncryptedToken);

        job.Status = SyncStatus.Running;
        job.StartedAt = DateTimeOffset.UtcNow;
        job.ErrorMessage = null;
        await syncJobs.UpdateAsync(job, cancellationToken);

        try
        {
            var remoteRepos = await gitHubApiClient.ListRepositoriesAsync(token, 1, 100, cancellationToken);
            var domainRepos = remoteRepos.Select(x => new Repository
            {
                Id = Guid.NewGuid(),
                TenantId = tenantId,
                GitHubId = x.Id,
                Name = x.Name,
                FullName = x.FullName,
                IsPrivate = x.IsPrivate,
                LastSyncAt = DateTimeOffset.UtcNow
            }).ToList();

            await repositories.UpsertRangeAsync(domainRepos, cancellationToken);
            var syncedRepos = await repositories.ListByTenantAsync(tenantId, cancellationToken);
            var byFullName = syncedRepos.ToDictionary(x => x.FullName, StringComparer.OrdinalIgnoreCase);

            var totalIssues = 0;
            foreach (var syncedRepo in syncedRepos)
            {
                var parts = syncedRepo.FullName.Split('/');
                if (parts.Length != 2)
                {
                    continue;
                }

                var remoteIssues = await gitHubApiClient.ListIssuesAsync(token, parts[0], parts[1], since, cancellationToken);
                if (remoteIssues.Count == 0)
                {
                    continue;
                }

                var mapped = remoteIssues.Select(x => new Issue
                {
                    Id = Guid.NewGuid(),
                    RepositoryId = syncedRepo.Id,
                    GitHubId = x.Id,
                    Number = x.Number,
                    Title = x.Title,
                    State = string.Equals(x.State, "open", StringComparison.OrdinalIgnoreCase) ? IssueState.Open : IssueState.Closed,
                    AuthorLogin = x.AuthorLogin,
                    UpdatedAt = x.UpdatedAt,
                    CreatedAt = x.UpdatedAt
                }).ToList();

                await issues.UpsertRangeAsync(mapped, cancellationToken);
                totalIssues += mapped.Count;
            }

            connection.LastSyncAt = DateTimeOffset.UtcNow;
            await connections.UpdateAsync(connection, cancellationToken);

            job.Status = SyncStatus.Completed;
            job.CompletedAt = DateTimeOffset.UtcNow;
            job.ItemsSynced = domainRepos.Count + totalIssues;
            await syncJobs.UpdateAsync(job, cancellationToken);
        }
        catch (Exception ex)
        {
            job.Status = SyncStatus.Failed;
            job.CompletedAt = DateTimeOffset.UtcNow;
            job.ErrorMessage = ex.Message;
            await syncJobs.UpdateAsync(job, cancellationToken);
            throw;
        }
    }
}
