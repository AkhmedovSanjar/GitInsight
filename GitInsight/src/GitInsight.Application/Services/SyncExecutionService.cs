using System.Net;
using System.Security.Cryptography;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;
using Microsoft.Extensions.Logging;

namespace GitInsight.Application.Services;

public sealed class SyncExecutionService(
    ITenantContext tenantContext,
    ISyncJobRepository syncJobs,
    IGitHubConnectionRepository connections,
    IRepositoryRepository repositories,
    ILabelRepository labels,
    IIssueRepository issues,
    ICommitActivityRepository commitActivities,
    IMilestoneRepository milestones,
    IGitHubApiClient gitHubApiClient,
    IEncryptionService encryptionService,
    IGitHubProjectRepository gitHubProjects,
    IOrganizationScopeSettingsRepository organizationScope,
    IPullRequestRepository pullRequests,
    ICheckRunRepository checkRuns,
    ILogger<SyncExecutionService> logger) : ISyncExecutionService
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
                // LastSyncAt is the per-repo issue/commit sync watermark. New repos start
                // with null so the first sync fetches full history; subsequent syncs roll
                // it forward via UpdateLastSyncAtAsync after each repo's issues land.
                LastSyncAt = null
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
            var totalPullRequests = 0;
            var totalCheckRuns = 0;
            var failedRepos = new List<string>();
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

            // Phase A — fetch issues and commits for all repos in parallel (pure HTTP, no DbContext).
            // Each repo carries its own watermark (Repository.LastSyncAt = max(issue.updated_at) of
            // the previous successful sync). New repos have null and fetch full history; established
            // repos fetch only the delta. A 1-hour safety margin on commits absorbs rebase/force-push
            // timestamp drift; dedup via (RepositoryId, Sha) handles any overlap.
            var commitFallback = DateTimeOffset.UtcNow.AddYears(-1);
            using var semaphore = new SemaphoreSlim(5);
            var fetchTasks = syncedRepos
                .Select(r =>
                {
                    var parts = r.FullName.Split('/');
                    return (Repo: r, Parts: parts);
                })
                .Where(x =>
                {
                    if (x.Parts.Length == 2) return true;
                    // BUG-008: malformed FullName used to be silently dropped here. Logging at
                    // Debug keeps default logs clean while making the drop discoverable.
                    logger.LogDebug("Skipping repository {FullName}: FullName is not in 'owner/repo' format.", x.Repo.FullName);
                    return false;
                })
                .Select(x =>
                {
                    var issueSince = x.Repo.LastSyncAt;
                    var commitSince = x.Repo.LastSyncAt?.AddHours(-1) ?? commitFallback;
                    return FetchRepoDataAsync(token, x.Repo, x.Parts[0], x.Parts[1], issueSince, commitSince, semaphore, cancellationToken);
                })
                .ToList();

            var fetchResults = await Task.WhenAll(fetchTasks);

            // Phase B — write results to DB sequentially (DbContext is not thread-safe).
            foreach (var result in fetchResults)
            {
                if (result.Error is not null)
                {
                    failedRepos.Add($"{result.SyncedRepo.FullName} ({(int?)result.Error.StatusCode})");
                    // BUG-007: classify by status so operators can distinguish "one repo gone"
                    // (Warning, action optional) from "your token died" (Error, action required).
                    var level = result.Error.StatusCode switch
                    {
                        HttpStatusCode.NotFound => LogLevel.Warning,
                        HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden => LogLevel.Error,
                        _ => LogLevel.Error,
                    };
                    logger.Log(level, result.Error,
                        "Skipping repository {FullName} during sync — GitHub returned {StatusCode}.",
                        result.SyncedRepo.FullName, result.Error.StatusCode);
                    continue;
                }

                if (result.Issues.Count == 0 && result.Commits.Count == 0 && result.PullRequests.Count == 0)
                {
                    continue;
                }

                // Watermark is COMPUTED inside the issues block but APPLIED only after the commits
                // block — so a crash between the two writes leaves the watermark untouched and the
                // next sync re-fetches both. The "only move forward" guard in
                // EfRepositoryRepository.UpdateLastSyncAtAsync does NOT catch this case; it prevents
                // backwards motion, not premature advancement. TODO: a single transaction wrapping
                // issues + commits + watermark would be a stronger fix but is out of scope here.
                DateTimeOffset? pendingWatermark = null;

                if (result.Issues.Count > 0)
                {
                    var mappedLabels = result.Issues
                        .SelectMany(x => x.Labels)
                        .GroupBy(x => x.Id)
                        .Select(x =>
                        {
                            var first = x.First();
                            return new Label
                            {
                                Id = Guid.NewGuid(),
                                TenantId = tenantId,
                                RepositoryId = result.SyncedRepo.Id,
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

                    // Milestones referenced by issues must be upserted before we resolve MilestoneId below,
                    // otherwise issues silently lose their milestone link (only the webhook processor was
                    // populating milestones — sync never did).
                    var mappedMilestones = result.Issues
                        .Where(x => x.Milestone is not null)
                        .Select(x => x.Milestone!)
                        .GroupBy(x => x.Id)
                        .Select(g =>
                        {
                            var first = g.First();
                            return new Milestone
                            {
                                Id = Guid.NewGuid(),
                                TenantId = tenantId,
                                RepositoryId = result.SyncedRepo.Id,
                                GitHubId = first.Id,
                                Title = first.Title,
                                State = string.Equals(first.State, "open", StringComparison.OrdinalIgnoreCase) ? MilestoneState.Open : MilestoneState.Closed,
                                DueOn = first.DueOn
                            };
                        })
                        .ToList();

                    if (mappedMilestones.Count > 0)
                    {
                        await milestones.UpsertRangeAsync(mappedMilestones, cancellationToken);
                    }

                    var labelByGitHubId = (await labels.ListByRepositoryIdsAsync([result.SyncedRepo.Id], cancellationToken))
                        .GroupBy(x => x.GitHubId)
                        .ToDictionary(x => x.Key, x => x.First());

                    var milestoneByGitHubId = (await milestones.ListByRepositoryIdsAsync([result.SyncedRepo.Id], cancellationToken))
                        .GroupBy(x => x.GitHubId)
                        .ToDictionary(x => x.Key, x => x.First());

                    var mapped = result.Issues.Select(x => new Issue
                    {
                        Id = Guid.NewGuid(),
                        TenantId = tenantId,
                        RepositoryId = result.SyncedRepo.Id,
                        GitHubId = x.Id,
                        Number = x.Number,
                        Title = x.Title,
                        Body = x.Body,
                        GitHubIssueType = x.GitHubIssueType,
                        State = string.Equals(x.State, "open", StringComparison.OrdinalIgnoreCase) ? IssueState.Open : IssueState.Closed,
                        AuthorLogin = x.AuthorLogin,
                        IsPullRequest = x.IsPullRequest,
                        AssigneeLogins = x.AssigneeLogins.ToArray(),
                        UpdatedAt = x.UpdatedAt,
                        CreatedAt = x.CreatedAt,
                        ClosedAt = x.ClosedAt,
                        MilestoneId = x.MilestoneGitHubId is { } gh && milestoneByGitHubId.TryGetValue(gh, out var ms) ? ms.Id : null,
                        Labels = x.Labels
                            .Where(y => labelByGitHubId.ContainsKey(y.Id))
                            .Select(y => labelByGitHubId[y.Id])
                            .DistinctBy(y => y.Id)
                            .ToList()
                    }).ToList();

                    await issues.UpsertRangeAsync(mapped, cancellationToken);
                    totalIssues += mapped.Count;

                    // Stash the new watermark using max(updated_at) of THIS sync's issues. The
                    // actual UpdateLastSyncAtAsync call is deferred to after the commits write —
                    // see the pendingWatermark comment above the issues block. Issues touched on
                    // GitHub during this sync window will be captured on the next run because we
                    // anchor to their own timestamp, not the time we happened to fetch them.
                    pendingWatermark = result.Issues.Max(x => x.UpdatedAt);
                }

                if (result.Commits.Count > 0)
                {
                    var mappedCommits = result.Commits.Select(x => new CommitActivity
                    {
                        Id = Guid.NewGuid(),
                        TenantId = tenantId,
                        RepositoryId = result.SyncedRepo.Id,
                        Sha = x.Sha,
                        AuthorLogin = x.AuthorLogin,
                        CommittedAt = x.CommittedAt,
                        Additions = x.Additions,
                        Deletions = x.Deletions
                    }).ToList();

                    await commitActivities.UpsertRangeAsync(mappedCommits, cancellationToken);
                    totalCommits += mappedCommits.Count;

                    // BUG-005: let commit-only repos advance their watermark too. Without this,
                    // a code-only repo (commits but no issue traffic) keeps LastSyncAt = null
                    // forever and every sync re-pulls the full 1-year commitFallback window.
                    // Safe: any existing issue whose updated_at is below the commit timestamp
                    // was already fetched on the previous (full-history) sync; new issues will
                    // have updated_at > committedDate so they'll be picked up.
                    var commitWatermark = result.Commits.Max(x => x.CommittedAt);
                    if (pendingWatermark is null || commitWatermark > pendingWatermark)
                    {
                        pendingWatermark = commitWatermark;
                    }
                }

                if (result.PullRequests.Count > 0)
                {
                    var mappedPullRequests = result.PullRequests.Select(x => new PullRequest
                    {
                        Id = Guid.NewGuid(),
                        TenantId = tenantId,
                        RepositoryId = result.SyncedRepo.Id,
                        GitHubId = x.Id,
                        Number = x.Number,
                        Title = x.Title,
                        State = MapPullRequestState(x.State, x.MergedAt),
                        IsDraft = x.IsDraft,
                        AuthorLogin = x.AuthorLogin,
                        HeadSha = x.HeadSha,
                        HeadRef = x.HeadRef,
                        BaseRef = x.BaseRef,
                        CreatedAt = x.CreatedAt,
                        UpdatedAt = x.UpdatedAt,
                        ClosedAt = x.ClosedAt,
                        MergedAt = x.MergedAt
                    }).ToList();

                    await pullRequests.UpsertRangeAsync(mappedPullRequests, cancellationToken);
                    totalPullRequests += mappedPullRequests.Count;

                    // Reload after upsert so we have the persisted Ids to attach check runs to.
                    // Upsert resolves by (RepositoryId, GitHubId), so a PR that already existed
                    // keeps its old Id — exactly what we want for the check-run FK.
                    var persistedById = (await pullRequests.ListByRepositoryIdsAsync([result.SyncedRepo.Id], cancellationToken))
                        .GroupBy(x => x.GitHubId)
                        .ToDictionary(x => x.Key, x => x.First());

                    foreach (var (prGitHubId, runs) in result.CheckRunsByPr)
                    {
                        if (!persistedById.TryGetValue(prGitHubId, out var persistedPr))
                        {
                            continue;
                        }

                        // Delete-then-upsert scoped by (PrId, HeadSha) so a re-run on the same
                        // head SHA wipes stale rows before fresh upsert. A force-push moves
                        // HeadSha forward, leaving the prior SHA's rows intact as history.
                        await checkRuns.DeleteByPullRequestAndHeadShaAsync(persistedPr.Id, persistedPr.HeadSha, cancellationToken);

                        if (runs.Count == 0)
                        {
                            continue;
                        }

                        var mappedRuns = runs.Select(r => new CheckRun
                        {
                            Id = Guid.NewGuid(),
                            TenantId = tenantId,
                            PullRequestId = persistedPr.Id,
                            GitHubId = r.Id,
                            Name = r.Name,
                            Status = MapCheckStatus(r.Status),
                            Conclusion = MapCheckConclusion(r.Conclusion),
                            HeadSha = r.HeadSha,
                            StartedAt = r.StartedAt,
                            CompletedAt = r.CompletedAt,
                            DetailsUrl = r.DetailsUrl
                        }).ToList();

                        await checkRuns.UpsertRangeAsync(mappedRuns, cancellationToken);
                        totalCheckRuns += mappedRuns.Count;
                    }

                    var prWatermark = result.PullRequests.Max(x => x.UpdatedAt);
                    if (pendingWatermark is null || prWatermark > pendingWatermark)
                    {
                        pendingWatermark = prWatermark;
                    }
                }

                // BUG-002 fix: advance the per-repo watermark only after BOTH issue and commit
                // writes have landed. If commitActivities.UpsertRangeAsync throws, we fall through
                // to the outer catch and the watermark stays at its previous value — next sync
                // re-fetches both.
                if (pendingWatermark is { } watermark)
                {
                    await repositories.UpdateLastSyncAtAsync(result.SyncedRepo.Id, watermark, cancellationToken);
                }

                job.ItemsSynced = domainRepos.Count + totalIssues + totalProjects + totalCommits + totalPullRequests + totalCheckRuns;
                await syncJobs.UpdateAsync(job, cancellationToken);
            }

            // BUG-009 fix: only advertise a successful sync on the Connections UI when every repo
            // landed. Previously this updated unconditionally, so a tenant with a revoked token
            // (every repo fails) still saw a fresh "Last sync at" timestamp.
            if (failedRepos.Count == 0)
            {
                connection.LastSyncAt = DateTimeOffset.UtcNow;
                await connections.UpdateAsync(connection, cancellationToken);
            }

            job.Status = failedRepos.Count == 0 ? SyncStatus.Completed : SyncStatus.Partial;
            job.CompletedAt = DateTimeOffset.UtcNow;
            job.ItemsSynced = domainRepos.Count + totalIssues + totalProjects + totalCommits + totalPullRequests + totalCheckRuns;
            if (failedRepos.Count > 0)
            {
                // BUG-006: cap the per-repo summary so a token-revoked tenant doesn't fill
                // ErrorMessage with hundreds of names. 20 is enough to investigate a partial
                // outage; beyond that, the "(+N more)" hint plus the log lines tell the story.
                const int maxReportedRepos = 20;
                var summary = string.Join("; ", failedRepos.Take(maxReportedRepos));
                if (failedRepos.Count > maxReportedRepos)
                {
                    summary += $" (+{failedRepos.Count - maxReportedRepos} more)";
                }
                job.ErrorMessage = "Partial sync — failed repos: " + summary;
            }
            await syncJobs.UpdateAsync(job, cancellationToken);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            // Host shutdown — leave Status=Running so we don't strand a recoverable job in Failed.
            throw;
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

    private async Task<RepoFetchResult> FetchRepoDataAsync(
        string token,
        Repository syncedRepo,
        string owner,
        string repo,
        DateTimeOffset? issueSince,
        DateTimeOffset commitSince,
        SemaphoreSlim semaphore,
        CancellationToken cancellationToken)
    {
        // BUG-008: FullName is already split by the caller — no need to split again here.
        await semaphore.WaitAsync(cancellationToken);
        try
        {
            var repoIssues = await FetchAllIssuesAsync(token, owner, repo, issueSince, cancellationToken);
            var repoCommits = await gitHubApiClient.ListCommitActivityAsync(token, owner, repo, commitSince, cancellationToken);
            var repoPullRequests = await FetchAllPullRequestsAsync(token, owner, repo, issueSince, cancellationToken);
            var checksByPr = await FetchCheckRunsForPullRequestsAsync(token, owner, repo, repoPullRequests, cancellationToken);
            return new RepoFetchResult(syncedRepo, repoIssues, repoCommits, repoPullRequests, checksByPr);
        }
        catch (HttpRequestException ex)
        {
            // Polly already retried transient 5xx/429s before this point — anything that propagated
            // is unrecoverable for this repo. Capture and continue so one bad repo doesn't fail the
            // entire tenant's sync. The repo is added to failedRepos and the job is marked Partial.
            return new RepoFetchResult(syncedRepo, [], [], [], new Dictionary<long, IReadOnlyList<GitHubCheckRun>>(), ex);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            // BUG-001 fix: HttpClient.Timeout (configured to 30s in DependencyInjection.cs) throws
            // TaskCanceledException — an OperationCanceledException, NOT an HttpRequestException —
            // so it slipped past the catch above and escaped through Task.WhenAll, failing the
            // entire tenant's sync from a single slow repo. Polly does not retry timeouts because
            // the request is cancelled rather than failing via HTTP. The `when` clause is
            // load-bearing: a genuine outer-token cancellation (host shutdown) must still bubble.
            var timeout = new HttpRequestException("Request timed out after HttpClient.Timeout elapsed.");
            return new RepoFetchResult(syncedRepo, [], [], [], new Dictionary<long, IReadOnlyList<GitHubCheckRun>>(), timeout);
        }
        finally
        {
            semaphore.Release();
        }
    }

    private async Task<IReadOnlyList<GitHubPullRequest>> FetchAllPullRequestsAsync(string token, string owner, string repo, DateTimeOffset? since, CancellationToken cancellationToken)
    {
        const int pageSize = 100;
        var page = 1;
        var results = new List<GitHubPullRequest>();

        // /pulls is sorted by updated DESC. Stop when we see a PR older than the watermark —
        // everything beyond that point is unchanged since the last sync.
        while (true)
        {
            var chunk = await gitHubApiClient.ListPullRequestsAsync(token, owner, repo, since, page, pageSize, cancellationToken);
            if (chunk.Count == 0)
            {
                break;
            }

            foreach (var pr in chunk)
            {
                if (since is { } watermark && pr.UpdatedAt <= watermark)
                {
                    return results;
                }

                results.Add(pr);
            }

            if (chunk.Count < pageSize)
            {
                break;
            }

            page++;
        }

        return results;
    }

    private async Task<IReadOnlyDictionary<long, IReadOnlyList<GitHubCheckRun>>> FetchCheckRunsForPullRequestsAsync(
        string token,
        string owner,
        string repo,
        IReadOnlyList<GitHubPullRequest> pulls,
        CancellationToken cancellationToken)
    {
        if (pulls.Count == 0)
        {
            return new Dictionary<long, IReadOnlyList<GitHubCheckRun>>();
        }

        // Cap concurrency so a high-traffic repo (hundreds of PRs) doesn't trip GitHub's
        // secondary rate limit. 8 is conservative — Polly will still back off on 429s.
        using var prSemaphore = new SemaphoreSlim(8);
        var results = new Dictionary<long, IReadOnlyList<GitHubCheckRun>>(pulls.Count);
        var resultsLock = new object();

        var tasks = pulls
            .Where(p => !string.IsNullOrEmpty(p.HeadSha))
            .Select(async pr =>
            {
                await prSemaphore.WaitAsync(cancellationToken);
                try
                {
                    var runs = await FetchAllCheckRunsAsync(token, owner, repo, pr.HeadSha, cancellationToken);
                    lock (resultsLock)
                    {
                        results[pr.Id] = runs;
                    }
                }
                catch (HttpRequestException ex)
                {
                    // One PR's checks failing should not kill the whole repo's sync. Log and skip.
                    logger.LogWarning(ex, "Failed to fetch check runs for PR #{Number} in {Owner}/{Repo}", pr.Number, owner, repo);
                }
                finally
                {
                    prSemaphore.Release();
                }
            });

        await Task.WhenAll(tasks);
        return results;
    }

    private async Task<IReadOnlyList<GitHubCheckRun>> FetchAllCheckRunsAsync(string token, string owner, string repo, string headSha, CancellationToken cancellationToken)
    {
        const int pageSize = 100;
        var page = 1;
        var results = new List<GitHubCheckRun>();

        while (true)
        {
            var chunk = await gitHubApiClient.ListCheckRunsForRefAsync(token, owner, repo, headSha, page, pageSize, cancellationToken);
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

    private static PullRequestState MapPullRequestState(string state, DateTimeOffset? mergedAt)
    {
        if (mergedAt.HasValue)
        {
            return PullRequestState.Merged;
        }

        return string.Equals(state, "open", StringComparison.OrdinalIgnoreCase)
            ? PullRequestState.Open
            : PullRequestState.Closed;
    }

    private static CheckStatus MapCheckStatus(string? status) => status?.ToLowerInvariant() switch
    {
        "queued" => CheckStatus.Queued,
        "in_progress" => CheckStatus.InProgress,
        "completed" => CheckStatus.Completed,
        _ => CheckStatus.Queued
    };

    private static CheckConclusion MapCheckConclusion(string? conclusion) => conclusion?.ToLowerInvariant() switch
    {
        null or "" => CheckConclusion.None,
        "success" => CheckConclusion.Success,
        "failure" => CheckConclusion.Failure,
        "neutral" => CheckConclusion.Neutral,
        "cancelled" => CheckConclusion.Cancelled,
        "timed_out" => CheckConclusion.TimedOut,
        "action_required" => CheckConclusion.ActionRequired,
        "skipped" => CheckConclusion.Skipped,
        "stale" => CheckConclusion.Stale,
        _ => CheckConclusion.None
    };

    private async Task<IReadOnlyList<GitHubRepository>> FetchAllRepositoriesAsync(string token, CancellationToken cancellationToken)
    {
        const int pageSize = 100;
        var seenIds = new HashSet<long>();
        var results = new List<GitHubRepository>();

        // If the tenant has selected a specific set of orgs, only fetch repos from those.
        var scope = await organizationScope.GetOrCreateAsync(tenantContext.TenantId, cancellationToken);
        var selectedOrgs = scope.SelectedOrganizations is { Length: > 0 } selected
            ? selected.Select(s => s.Trim()).Where(s => !string.IsNullOrEmpty(s)).Distinct(StringComparer.OrdinalIgnoreCase).ToList()
            : null;

        if (selectedOrgs is null)
        {
            // No scope set — fall back to historical behavior: user repos + repos from every org the user belongs to.
            await foreach (var repo in PaginateAsync((p) => gitHubApiClient.ListRepositoriesAsync(token, p, pageSize, cancellationToken)))
            {
                if (seenIds.Add(repo.Id))
                {
                    results.Add(repo);
                }
            }

            var orgs = new List<GitHubOrganization>();
            await foreach (var org in PaginateAsync((p) => gitHubApiClient.ListUserOrganizationsAsync(token, p, pageSize, cancellationToken)))
            {
                orgs.Add(org);
            }
            selectedOrgs = orgs.Select(o => o.Login).ToList();
        }

        foreach (var orgLogin in selectedOrgs)
        {
            await foreach (var repo in PaginateAsync((p) => gitHubApiClient.ListOrganizationRepositoriesAsync(token, orgLogin, p, pageSize, cancellationToken)))
            {
                if (seenIds.Add(repo.Id))
                {
                    results.Add(repo);
                }
            }
        }

        return results;
    }

    private static async IAsyncEnumerable<T> PaginateAsync<T>(Func<int, Task<IReadOnlyList<T>>> fetchPage, int pageSize = 100)
    {
        var page = 1;
        while (true)
        {
            var chunk = await fetchPage(page);
            foreach (var item in chunk)
            {
                yield return item;
            }

            if (chunk.Count < pageSize)
            {
                break;
            }

            page++;
        }
    }

    private async Task<IReadOnlyList<GitHubIssue>> FetchAllIssuesAsync(string token, string owner, string repo, DateTimeOffset? since, CancellationToken cancellationToken)
    {
        const int pageSize = 100;
        var page = 1;
        var results = new List<GitHubIssue>();

        while (true)
        {
            var chunk = await gitHubApiClient.ListIssuesAsync(token, owner, repo, since, page, pageSize, cancellationToken);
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

    private sealed record RepoFetchResult(
        Repository SyncedRepo,
        IReadOnlyList<GitHubIssue> Issues,
        IReadOnlyList<GitHubCommitActivity> Commits,
        IReadOnlyList<GitHubPullRequest> PullRequests,
        IReadOnlyDictionary<long, IReadOnlyList<GitHubCheckRun>> CheckRunsByPr,
        HttpRequestException? Error = null);
}
