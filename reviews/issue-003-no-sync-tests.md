# BUG-003: New parallel sync code path has zero test coverage

**Severity:** High
**Branch:** `Sync-Optimization`
**Path:** `GitInsight/tests/GitInsight.Application.Tests/`

## Symptom

A search for `SyncExecution*.cs` and `*Sync*Test*.cs` in the test project returns nothing. The branch's changes to [SyncExecutionService](../GitInsight/src/GitInsight.Application/Services/SyncExecutionService.cs) — parallel HTTP fetch, per-repo `max(updated_at)` watermark, milestone backfill, broadened exception catch — are not exercised by any test.

The test edits in this branch (5 files: [AnalyticsServiceTests.cs](../GitInsight/tests/GitInsight.Application.Tests/AnalyticsServiceTests.cs), [CycleInsightsServiceTests.cs](../GitInsight/tests/GitInsight.Application.Tests/CycleInsightsServiceTests.cs), [DashboardServiceTests.cs](../GitInsight/tests/GitInsight.Application.Tests/DashboardServiceTests.cs), [DeliveryMetricsServiceTests.cs](../GitInsight/tests/GitInsight.Application.Tests/DeliveryMetricsServiceTests.cs), [IntelligenceServiceTests.cs](../GitInsight/tests/GitInsight.Application.Tests/IntelligenceServiceTests.cs)) are purely **compilation fixes** — each adds a one-line `UpdateLastSyncAtAsync` stub to satisfy the new interface method on `IRepositoryRepository`:

```csharp
public Task UpdateLastSyncAtAsync(Guid repositoryId, DateTimeOffset lastSyncAt, CancellationToken cancellationToken = default)
    => Task.CompletedTask;
```

No behavioral coverage.

## What's at risk

The branch makes four observable semantic changes, any of which can regress silently:

| Change | Failure mode if regressed |
|---|---|
| Parallel fetch via `Task.WhenAll` | Lost results, ordering bugs, deadlocks on a shared DbContext |
| `max(updated_at)` watermark vs wall-clock | Issues missed or re-fetched forever |
| Milestone upsert from issue payload | Issue.MilestoneId silently `null` for any milestone not in DB |
| Broader `HttpRequestException` catch | Genuine errors silently classified as "partial sync" |

There is also no test guarding the existing repository-level interactions (label upsert, milestone-by-GitHub-id lookup, label-by-GitHub-id lookup) that the parallel rewrite reorganized.

## Recommended test plan

Add `SyncExecutionServiceTests.cs` to [GitInsight.Application.Tests](../GitInsight/tests/GitInsight.Application.Tests/GitInsight.Application.Tests.csproj). Use the existing in-memory fake repository pattern (see `FakeRepositoryRepo` in the modified test files for the model). Cover at minimum:

### Watermark

1. **First sync of a new repo** persists `LastSyncAt = max(remoteIssues.UpdatedAt)`, not `UtcNow`.
2. **Subsequent sync** calls `ListIssuesAsync` with `since = previousWatermark`.
3. **`UpdateLastSyncAtAsync` is monotonic**: passing an *older* timestamp is a no-op.
4. **No issues fetched** ⇒ watermark unchanged.

### Milestone backfill

5. Issue payload includes a milestone not yet in the DB ⇒ milestone is upserted, `Issue.MilestoneId` resolves to its `Id`.
6. Two issues reference the same milestone ⇒ only one `Milestone` row is created.
7. Milestone exists from prior sync ⇒ `Title`/`State`/`DueOn` are updated in place.

### Parallel fetch resilience

8. One repo throws `HttpRequestException` ⇒ that repo is in `failedRepos`, others persist successfully, `job.Status == Partial`.
9. One repo throws `TaskCanceledException` (HttpClient timeout) ⇒ **this is BUG-001**; pin the test red until that is fixed.
10. The outer `cancellationToken` is cancelled mid-fetch ⇒ no partial writes, job ends in the expected status.

### Crash recovery

11. Stub the commit repository to throw on `UpsertRangeAsync`. Assert `Repository.LastSyncAt` is **unchanged** — see BUG-002.

### Tenant isolation

12. Sync runs for tenant A do not write rows tagged with tenant B (relevant given the `_tenantId == Guid.Empty` capture quirk in `GitInsightDbContext`).

## Effort estimate

Reusing the existing `FakeIssueRepo` / `FakeRepositoryRepo` / `FakeCommitActivityRepository` patterns already present in [DashboardServiceTests.cs](../GitInsight/tests/GitInsight.Application.Tests/DashboardServiceTests.cs) and [AnalyticsServiceTests.cs](../GitInsight/tests/GitInsight.Application.Tests/AnalyticsServiceTests.cs), a focused `SyncExecutionServiceTests.cs` covering the 12 cases above is roughly a half-day of work. Most of the scaffolding already exists.
