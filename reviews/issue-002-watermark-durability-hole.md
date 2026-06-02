# BUG-002: Watermark advances before commits are saved — durability hole

**Severity:** High
**Branch:** `Sync-Optimization`
**File:** [GitInsight/src/GitInsight.Application/Services/SyncExecutionService.cs](../GitInsight/src/GitInsight.Application/Services/SyncExecutionService.cs)

## Symptom

If the process crashes (OS reboot, container killed, Kubernetes pod terminated, unhandled exception, cancellation, DB connection drop, ...) *between* a repo's issues being saved and its commits being saved, some commits can be permanently lost.

## Root cause

The watermark advance happens **before** the commits write:

```csharp
// SyncExecutionService.cs:243-271 (annotated)
await issues.UpsertRangeAsync(mapped, cancellationToken);    // ① issues committed
totalIssues += mapped.Count;

// ② watermark advanced
var newWatermark = result.Issues.Max(x => x.UpdatedAt);
await repositories.UpdateLastSyncAtAsync(result.SyncedRepo.Id, newWatermark, cancellationToken);
}

if (result.Commits.Count > 0)
{
    var mappedCommits = result.Commits.Select(x => new CommitActivity { ... }).ToList();
    await commitActivities.UpsertRangeAsync(mappedCommits, cancellationToken);  // ③ commits committed
    totalCommits += mappedCommits.Count;
}
```

Each `UpsertRangeAsync` calls `SaveChangesAsync` — three independent transactions. If the process dies between ② and ③:

- ① Issues are durably persisted.
- ② Watermark is advanced to `max(issue.updated_at)`.
- ③ Commits are **not** persisted.

On the next run:

```csharp
// SyncExecutionService.cs:131-132
var issueSince = syncedRepo.LastSyncAt;                        // = advanced watermark
var commitSince = syncedRepo.LastSyncAt?.AddHours(-1) ?? commitFallback;
```

`commitSince` becomes `(advanced watermark) − 1 h`. Any commit whose `committedDate` is earlier than that is **never re-fetched** by `ListCommitActivityAsync` (GraphQL `history(since: $since)`).

## How big is the loss

It depends on how far apart the missed commits' `committedDate` is from the advanced watermark:

- Recent activity, watermark advanced by 10 minutes → no loss (1 h margin absorbs it).
- Watermark advanced by 1 day because of a flurry of issue updates → commits older than 23 hours are gone.
- Long-running sync with mixed-age content → commits weeks/months back are gone.

In practice the 1-hour `AddHours(-1)` margin is too small for the failure mode it's trying to protect against. The comment at lines 122-124 frames the margin as a defense against "rebase/force-push timestamp drift" — but here it's the only thing protecting commits from being orphaned by a crash mid-sync.

The pre-existing 1-year `commitFallback` window made this impossible. Every sync re-pulled a year and dedup'd by `(RepositoryId, Sha)`. Slow, but safe.

## Why this is a regression

| Scenario | `main` (1 yr fixed) | `Sync-Optimization` (per-repo watermark) |
|---|---|---|
| Process crash between issues save and commits save | Next sync re-fetches a full year, gets the commits | Next sync uses watermark−1h, misses commits older than that |
| Restart during a long sync | Resume with full window | Resume with possibly-too-narrow window |
| Background service redeploy mid-sync | Self-heals | Permanent gap |

## Suggested fix

Move the `UpdateLastSyncAtAsync` call to **after** the commits block:

```csharp
if (result.Issues.Count > 0)
{
    // ... map and upsert labels/milestones/issues ...
    await issues.UpsertRangeAsync(mapped, cancellationToken);
    totalIssues += mapped.Count;
}

if (result.Commits.Count > 0)
{
    var mappedCommits = result.Commits.Select(x => new CommitActivity { ... }).ToList();
    await commitActivities.UpsertRangeAsync(mappedCommits, cancellationToken);
    totalCommits += mappedCommits.Count;
}

// Advance the watermark only after BOTH issue and commit writes have landed.
// Otherwise a crash between them strands commits the next sync won't re-fetch.
if (result.Issues.Count > 0)
{
    var newWatermark = result.Issues.Max(x => x.UpdatedAt);
    await repositories.UpdateLastSyncAtAsync(result.SyncedRepo.Id, newWatermark, cancellationToken);
}
```

A stronger fix wraps both writes in a single transaction (so they're atomically committed before the watermark moves) — but a simple reorder gives almost all the benefit.

## Tests to add

- Stub the commit repository to throw on `UpsertRangeAsync`. Run the sync. Assert that `Repository.LastSyncAt` is **unchanged** from its previous value.
- Run sync, assert `LastSyncAt` is exactly `result.Issues.Max(x => x.UpdatedAt)` afterward.
- Run sync twice with the same data — assert second run is a no-op (watermark + idempotent upsert).

## Alternative: separate watermarks per artifact

A cleaner long-term model is two columns — `IssuesLastSyncAt` and `CommitsLastSyncAt` — each advanced only when *its* write succeeds. The current `LastSyncAt` conflates both. Worth considering for a follow-up.
