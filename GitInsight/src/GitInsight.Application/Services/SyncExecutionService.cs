using GitInsight.Application.Interfaces;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;
using System.Security.Cryptography;

namespace GitInsight.Application.Services;

public sealed class SyncExecutionService(
    ITenantContext tenantContext,
    ISyncJobRepository syncJobs,
    IGitHubConnectionRepository connections,
    IRepositoryRepository repositories,
    ILabelRepository labels,
    IIssueRepository issues,
    ICommitActivityRepository commitActivities,
    IGitHubApiClient gitHubApiClient,
    IEncryptionService encryptionService,
    IGitHubProjectRepository gitHubProjects) : ISyncExecutionService
{
    public async Task ExecuteJobAsync(Guid tenantId, Guid jobId, CancellationToken cancellationToken = default)
    {
        tenantContext.SetTenant(tenantId);

        var job = await syncJobs.GetByIdAsync(jobId, cancellationToken)
            ?? throw new InvalidOperationException("Sync job not found.");

        if (job.Status is SyncStatus.Cancelled or SyncStatus.Completed or SyncStatus.Running)
        {
            return;
        }

        var connection = await connections.GetByIdAsync(job.ConnectionId, cancellationToken);
        if (connection is null)
        {
            job.Status = SyncStatus.Cancelled;
            job.CompletedAt = DateTimeOffset.UtcNow;
            job.ErrorMessage = "Sync connection is inactive or deleted.";
            await syncJobs.UpdateAsync(job, cancellationToken);
            return;
        }

        string token;
        try
        {
            token = encryptionService.Decrypt(connection.EncryptedToken);
        }
        catch (AuthenticationTagMismatchException ex)
        {
            throw new InvalidOperationException("Unable to decrypt GitHub token. Re-save the token in Settings/Connections and run sync again.", ex);
        }

        job.Status = SyncStatus.Running;
        job.StartedAt = DateTimeOffset.UtcNow;
        job.ErrorMessage = null;
        await syncJobs.UpdateAsync(job, cancellationToken);

        try
        {
            var remoteRepos = await FetchAllRepositoriesAsync(token, cancellationToken);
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

            var owners = syncedRepos
                .Select(x => x.FullName.Split('/'))
                .Where(x => x.Length == 2)
                .Select(x => x[0])
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            var totalIssues = 0;
            var totalProjects = 0;
            var totalCommits = 0;
            job.ItemsSynced = 0;
            await syncJobs.UpdateAsync(job, cancellationToken);

            foreach (var owner in owners)
            {
                var projects = await gitHubApiClient.ListProjectsV2Async(token, owner, cancellationToken);
                if (projects.Count > 0)
                {
                    var mappedProjects = projects.Select(x => new GitHubProject
                    {
                        Id = Guid.NewGuid(),
                        TenantId = tenantId,
                        RepositoryId = null,
                        GitHubNodeId = x.NodeId,
                        Title = x.Title,
                        Description = x.Description,
                        Status = x.Status
                    }).ToList();

                    await gitHubProjects.UpsertRangeAsync(mappedProjects, cancellationToken);
                    totalProjects += mappedProjects.Count;
                    job.ItemsSynced = domainRepos.Count + totalIssues + totalProjects + totalCommits;
                    await syncJobs.UpdateAsync(job, cancellationToken);
                }
            }

            foreach (var syncedRepo in syncedRepos)
            {
                var parts = syncedRepo.FullName.Split('/');
                if (parts.Length != 2)
                {
                    continue;
                }

                var remoteIssues = await FetchAllIssuesAsync(token, parts[0], parts[1], cancellationToken);
                if (remoteIssues.Count == 0)
                {
                    continue;
                }

                var mappedLabels = remoteIssues
                    .SelectMany(x => x.Labels)
                    .GroupBy(x => x.Id)
                    .Select(x =>
                    {
                        var first = x.First();
                        return new Label
                        {
                            Id = Guid.NewGuid(),
                            RepositoryId = syncedRepo.Id,
                            GitHubId = first.Id,
                            Name = first.Name,
                            Color = first.Color,
                            Description = first.Description
                        };
                    })
                    .ToList();

                if (mappedLabels.Count > 0)
                {
                    await labels.UpsertRangeAsync(mappedLabels, cancellationToken);
                }

                var labelByGitHubId = (await labels.ListByRepositoryIdsAsync([syncedRepo.Id], cancellationToken))
                    .GroupBy(x => x.GitHubId)
                    .ToDictionary(x => x.Key, x => x.First());

                var mapped = remoteIssues.Select(x => new Issue
                {
                    Id = Guid.NewGuid(),
                    RepositoryId = syncedRepo.Id,
                    GitHubId = x.Id,
                    Number = x.Number,
                    Title = x.Title,
                    Body = x.Body,
                    State = string.Equals(x.State, "open", StringComparison.OrdinalIgnoreCase) ? IssueState.Open : IssueState.Closed,
                    AuthorLogin = x.AuthorLogin,
                    IsPullRequest = x.IsPullRequest,
                    AssigneeLogins = x.AssigneeLogins.ToArray(),
                    UpdatedAt = x.UpdatedAt,
                    CreatedAt = x.CreatedAt,
                    ClosedAt = x.ClosedAt,
                    Labels = x.Labels
                        .Where(y => labelByGitHubId.ContainsKey(y.Id))
                        .Select(y => labelByGitHubId[y.Id])
                        .DistinctBy(y => y.Id)
                        .ToList()
                }).ToList();

                await issues.UpsertRangeAsync(mapped, cancellationToken);
                totalIssues += mapped.Count;
                job.ItemsSynced = domainRepos.Count + totalIssues + totalProjects + totalCommits;
                await syncJobs.UpdateAsync(job, cancellationToken);

                // LastSyncAt is updated during repository upsert, so using it here can skip all commits.
                // Pull a rolling history window and rely on SHA upsert deduplication.
                var commitSince = DateTimeOffset.UtcNow.AddYears(-1);
                var remoteCommits = await gitHubApiClient.ListCommitActivityAsync(token, parts[0], parts[1], commitSince, cancellationToken);
                if (remoteCommits.Count > 0)
                {
                    var mappedCommits = remoteCommits.Select(x => new CommitActivity
                    {
                        Id = Guid.NewGuid(),
                        TenantId = tenantId,
                        RepositoryId = syncedRepo.Id,
                        Sha = x.Sha,
                        AuthorLogin = x.AuthorLogin,
                        CommittedAt = x.CommittedAt,
                        Additions = x.Additions,
                        Deletions = x.Deletions
                    }).ToList();

                    await commitActivities.UpsertRangeAsync(mappedCommits, cancellationToken);
                    totalCommits += mappedCommits.Count;
                }

                job.ItemsSynced = domainRepos.Count + totalIssues + totalProjects + totalCommits;
                await syncJobs.UpdateAsync(job, cancellationToken);
            }

            connection.LastSyncAt = DateTimeOffset.UtcNow;
            await connections.UpdateAsync(connection, cancellationToken);

            job.Status = SyncStatus.Completed;
            job.CompletedAt = DateTimeOffset.UtcNow;
            job.ItemsSynced = domainRepos.Count + totalIssues + totalProjects + totalCommits;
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

    private async Task<IReadOnlyList<GitHubRepository>> FetchAllRepositoriesAsync(string token, CancellationToken cancellationToken)
    {
        const int pageSize = 100;
        var page = 1;
        var results = new List<GitHubRepository>();

        while (true)
        {
            var chunk = await gitHubApiClient.ListRepositoriesAsync(token, page, pageSize, cancellationToken);
            if (chunk.Count == 0)
            {
                break;
            }

            results.AddRange(chunk);
            if (chunk.Count < pageSize)
            {
                break;
            }

            page++;
        }

        return results;
    }

    private async Task<IReadOnlyList<GitHubIssue>> FetchAllIssuesAsync(string token, string owner, string repo, CancellationToken cancellationToken)
    {
        const int pageSize = 100;
        var page = 1;
        var results = new List<GitHubIssue>();

        while (true)
        {
            var chunk = await gitHubApiClient.ListIssuesAsync(token, owner, repo, since: null, page, pageSize, cancellationToken);
            if (chunk.Count == 0)
            {
                break;
            }

            results.AddRange(chunk);
            if (chunk.Count < pageSize)
            {
                break;
            }

            page++;
        }

        return results;
    }
}
