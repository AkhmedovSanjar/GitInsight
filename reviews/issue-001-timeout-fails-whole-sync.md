# BUG-001: Single repo timeout fails the entire sync

**Severity:** Critical (regression)
**Branch:** `Sync-Optimization`
**File:** [GitInsight/src/GitInsight.Application/Services/SyncExecutionService.cs](../GitInsight/src/GitInsight.Application/Services/SyncExecutionService.cs)

## Symptom

When a single repository's GitHub HTTP request exceeds [`HttpClient.Timeout = 30s`](../GitInsight/src/GitInsight.Infrastructure/DependencyInjection.cs), the entire sync job for the tenant is marked `Failed` — even though all the other repos in the parallel batch completed successfully.

## Root cause

`FetchRepoDataAsync` catches only `HttpRequestException`:

```csharp
// SyncExecutionService.cs:299-326
private async Task<RepoFetchResult> FetchRepoDataAsync(
    string token,
    Repository syncedRepo,
    DateTimeOffset? issueSince,
    DateTimeOffset commitSince,
    SemaphoreSlim semaphore,
    CancellationToken cancellationToken)
{
    var parts = syncedRepo.FullName.Split('/');
    await semaphore.WaitAsync(cancellationToken);
    try
    {
        var repoIssues = await FetchAllIssuesAsync(token, parts[0], parts[1], issueSince, cancellationToken);
        var repoCommits = await gitHubApiClient.ListCommitActivityAsync(token, parts[0], parts[1], commitSince, cancellationToken);
        return new RepoFetchResult(syncedRepo, repoIssues, repoCommits);
    }
    catch (HttpRequestException ex)
    {
        // Polly already retried transient 5xx/429s before this point — anything that propagated
        // is unrecoverable for this repo. Capture and continue so one bad repo doesn't fail the
        // entire tenant's sync. The repo is added to failedRepos and the job is marked Partial.
        return new RepoFetchResult(syncedRepo, [], [], ex);
    }
    finally
    {
        semaphore.Release();
    }
}
```

But the `HttpClient` timeout throws `TaskCanceledException` (with `InnerException = TimeoutException`), not `HttpRequestException`. From the .NET docs:

> If the timeout elapses, a `TaskCanceledException` (which inherits from `OperationCanceledException`) is thrown.

And Polly's `HandleTransientHttpError()` (see [DependencyInjection.cs:98-116](../GitInsight/src/GitInsight.Infrastructure/DependencyInjection.cs)) only handles:
- `HttpRequestException`
- HTTP `5xx` responses
- HTTP `408` responses

Timeouts are **not** retried.

## Blast radius

The escaped `TaskCanceledException` bubbles out of `FetchRepoDataAsync`. The caller is:

```csharp
// SyncExecutionService.cs:137
var fetchResults = await Task.WhenAll(fetchTasks);
```

`await Task.WhenAll(...)` throws the first failed task's exception when awaited. Control jumps to the outer `catch (Exception ex)` at line 289:

```csharp
catch (Exception ex)
{
    job.Status = SyncStatus.Failed;
    job.CompletedAt = DateTimeOffset.UtcNow;
    job.ErrorMessage = ex.Message;
    await syncJobs.UpdateAsync(job, cancellationToken);
    throw;
}
```

Net effect: a single 30 s timeout on one slow repo discards the work that all the other parallel fetches completed, and the next sync starts again from scratch.

## Why this is worse than pre-`Sync-Optimization`

Sequentially (`main`):
- One slow repo → that repo's iteration fails → others continue.

Parallel (`Sync-Optimization`):
- One slow repo → `Task.WhenAll` throws → no result for *any* repo is processed.

The change traded per-repo blast radius for whole-tenant blast radius on timeouts.

## Reproduction

1. Configure a tenant with ≥2 repos.
2. Make GitHub stall for >30 s on one of them (network shaping, intercepting proxy, or pointing at a slow stub).
3. Trigger a sync.
4. Observe: `SyncJob.Status = Failed`, `ErrorMessage` = "The operation was canceled." or similar.

## Suggested fix

Catch `OperationCanceledException` separately, distinguishing user cancellation (re-throw) from `HttpClient` timeout (capture and continue):

```csharp
try
{
    var repoIssues = await FetchAllIssuesAsync(token, parts[0], parts[1], issueSince, cancellationToken);
    var repoCommits = await gitHubApiClient.ListCommitActivityAsync(token, parts[0], parts[1], commitSince, cancellationToken);
    return new RepoFetchResult(syncedRepo, repoIssues, repoCommits);
}
catch (HttpRequestException ex)
{
    return new RepoFetchResult(syncedRepo, [], [], ex);
}
catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
{
    // HttpClient timeout (not user cancellation). Treat as a repo failure.
    var timeout = new HttpRequestException("Request timed out after HttpClient.Timeout elapsed.");
    return new RepoFetchResult(syncedRepo, [], [], timeout);
}
```

The `when (!cancellationToken.IsCancellationRequested)` clause is the critical part — it preserves the ability for the caller (e.g., shutting-down `SyncBackgroundService`) to cancel the whole sync legitimately.

## Tests to add

- A `FakeGitHubApiClient` that throws `TaskCanceledException` for one repo and succeeds for others; assert the surviving repos' data is persisted and `job.Status == Partial`.
- A test that cancels the outer `cancellationToken`; assert the sync exits without persisting the cancelled work and propagates the cancellation.

## Adjacent considerations

- `Polly` could also be extended to retry transient `TaskCanceledException` due to timeout — but distinguishing user cancellation from timeout at the Polly layer is awkward. The repo-level catch is the cleaner seam.
- If multiple Polly attempts each time out, you're spending 90+ seconds per repo. Worth considering a shorter `HttpClient.Timeout` (10-15s) paired with Polly retry.
