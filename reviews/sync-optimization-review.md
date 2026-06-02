# Sync-Optimization Branch Review

**Branch:** `Sync-Optimization` vs `main`
**Reviewer:** Claude (Opus 4.7)
**Date:** 2026-06-02
**Commits:** 1 committed (`e7fcded`) + 8 files of uncommitted follow-up work

## Scope

This branch reshapes [SyncExecutionService](../GitInsight/src/GitInsight.Application/Services/SyncExecutionService.cs) to:

1. **Parallelize the HTTP fetch phase** across repos with a `SemaphoreSlim(5)` (committed)
2. **Replace the global `connection.LastSyncAt` watermark with per-repo `Repository.LastSyncAt`** so each repo fetches only its own delta (uncommitted)
3. **Upsert milestones referenced by issues** — closing a gap where only the webhook processor was populating `Milestones` (uncommitted)
4. **Make `GitHubIssue.Type` polymorphic** in [GitHubRestClient](../GitInsight/src/GitInsight.Infrastructure/GitHub/GitHubRestClient.cs) so GitHub returning the field as either `"Bug"` or `{ "name": "Bug" }` no longer crashes deserialization (committed)
5. **Catch any `HttpRequestException` per repo** rather than only 404/403/401, so a single bad repo can't fail the whole tenant (uncommitted)

The intent is sound and the parallel fetch / per-repo watermark / milestone backfill are real improvements. The findings below are mostly about edge cases and durability, not architecture.

## Severity legend

- **Critical** — broken correctness or data loss
- **High** — silent failure mode or material regression vs `main`
- **Medium** — degraded resilience, defect waiting to surface
- **Low** — code-health / clarity / non-blocking

---

## Findings

### 🔴 Critical — `[BUG-001]` Single repo timeout fails the entire sync

**File:** [SyncExecutionService.cs:299-326](../GitInsight/src/GitInsight.Application/Services/SyncExecutionService.cs)
**See:** [`issue-001-timeout-fails-whole-sync.md`](./issue-001-timeout-fails-whole-sync.md)

`FetchRepoDataAsync` catches only `HttpRequestException`. When `HttpClient.Timeout` (30 s, configured in [DependencyInjection.cs:65](../GitInsight/src/GitInsight.Infrastructure/DependencyInjection.cs)) fires, it throws `TaskCanceledException` (with inner `TimeoutException`), which is **not** an `HttpRequestException` and is **not** retried by Polly's `HandleTransientHttpError()`.

That exception escapes `FetchRepoDataAsync`, surfaces through `await Task.WhenAll(fetchTasks)`, and gets caught by the outer `catch (Exception ex)` at line 289 — marking the whole job `Failed`. With parallel fetch this is far worse than the sequential original: previously a slow GitHub response failed one repo, now it fails everything else that was concurrently in flight.

The pre-existing sequential code had the same per-repo timeout problem but only blast-radius of one repo per outer iteration. The parallel rewrite makes one timeout poison N repos.

---

### 🟠 High — `[BUG-002]` Watermark advances before commits are saved (durability hole)

**File:** [SyncExecutionService.cs:243-271](../GitInsight/src/GitInsight.Application/Services/SyncExecutionService.cs)
**See:** [`issue-002-watermark-durability-hole.md`](./issue-002-watermark-durability-hole.md)

`UpdateLastSyncAtAsync` is called immediately after `issues.UpsertRangeAsync` (line 252), **before** the commits write at lines 257-269. Each call is a separate transaction.

If the process crashes (or `cancellationToken` fires) between those two writes:
- Issues are persisted, watermark advanced.
- Commits are not persisted.
- Next sync uses `commitSince = watermark - 1h`. Commits with `committedDate < watermark − 1h` are lost forever (the upsert never sees them).

The pre-existing 1-year fixed window made this impossible — every sync re-fetched. The new code trades that resilience for efficiency without protecting against the partial-write window.

**Fix:** Move `UpdateLastSyncAtAsync` to **after** the commits block (or wrap both writes in a single transaction). The watermark should only advance once *both* artifacts have landed.

---

### 🟠 High — `[BUG-003]` New parallel code path has zero test coverage

**Path:** `GitInsight/tests/GitInsight.Application.Tests/`
**See:** [`issue-003-no-sync-tests.md`](./issue-003-no-sync-tests.md)

There is **no** `SyncExecutionServiceTests.cs` anywhere in the test project. The branch:

- Introduces parallel fetch (`SemaphoreSlim` + `Task.WhenAll`)
- Changes per-repo watermark semantics (was wall-clock, is now `max(updated_at)`)
- Adds milestone upsert path
- Broadens an exception catch

…and updates five test files only to add a one-line stub for the new `UpdateLastSyncAtAsync` interface method. None of the behavior changes are exercised. A regression here would only be discovered in production.

At minimum, smoke tests should cover:
- One failing repo doesn't fail the others
- Watermark `max(updated_at)` is what gets persisted (not `UtcNow`)
- Milestones from issue payloads are upserted and linked to issues
- Empty issues result still leaves the watermark untouched

---

### 🟡 Medium — `[BUG-004]` `SemaphoreSlim` is never disposed

**File:** [SyncExecutionService.cs:126](../GitInsight/src/GitInsight.Application/Services/SyncExecutionService.cs)

```csharp
var semaphore = new SemaphoreSlim(5);
```

`SemaphoreSlim` implements `IDisposable`. Each sync job leaks one until GC. Trivial fix:

```csharp
using var semaphore = new SemaphoreSlim(5);
```

---

### 🟡 Medium — `[BUG-005]` Watermark not advanced when only commits change

**File:** [SyncExecutionService.cs:158-253](../GitInsight/src/GitInsight.Application/Services/SyncExecutionService.cs)

The `UpdateLastSyncAtAsync` call is inside `if (result.Issues.Count > 0)`. A repo that has new commits but no new/updated issues since the last watermark keeps its old (or `null`) watermark forever. For active code-only repos (no issue traffic), `since=null` causes `ListIssuesAsync` to re-page the full issue history every sync.

Not data loss, but it cancels much of the optimization the branch is trying to deliver. Consider advancing the watermark whenever *either* artifact succeeded, or using a separate column for issues vs commits.

---

### 🟡 Medium — `[BUG-006]` `failedRepos` error message can overflow `SyncJob.ErrorMessage`

**File:** [SyncExecutionService.cs:283-286](../GitInsight/src/GitInsight.Application/Services/SyncExecutionService.cs)

```csharp
job.ErrorMessage = "Partial sync — failed repos: " + string.Join("; ", failedRepos);
```

[`SyncJobConfiguration`](../GitInsight/src/GitInsight.Infrastructure/Data/Configurations/SyncJobConfiguration.cs) sets no max length, so Postgres `text` will accept it — but if a token is fully revoked, *every* repo in the tenant gets appended. For a tenant with hundreds of repos this becomes a multi-KB string surfaced to the UI. Worth capping at, e.g., the first 20 names + `… (+N more)`.

Pre-existing in spirit, but the parallel rewrite + broadened catch make the "everything fails together" outcome much more likely than before.

---

### 🟡 Medium — `[BUG-007]` Broadened `HttpRequestException` catch loses the 404/403/401 distinction

**File:** [SyncExecutionService.cs:315-321](../GitInsight/src/GitInsight.Application/Services/SyncExecutionService.cs)

The committed version explicitly handled `NotFound`/`Forbidden`/`Unauthorized` and let everything else bubble up; the uncommitted change catches *all* `HttpRequestException`. The accompanying comment is correct that Polly already retried transient failures, but:

- A 401 across every repo means **the token is dead** — currently logged as just "this repo's token may have lost access" per repo. The user sees N copies of an ambiguous warning instead of one clear "your GitHub token failed".
- The log level is `Warning` for cases that used to clearly mean "this one repo is misconfigured" and now also covers "GitHub is having an outage and Polly couldn't get past it".

Consider classifying the exception inside the catch and bumping the log level (or surfacing a single tenant-wide error) for auth failures or for `>50%` failure rate.

---

### 🔵 Low — `[BUG-008]` Duplicate `FullName.Split('/')` work and weak validation

**File:** [SyncExecutionService.cs:127-128, 307](../GitInsight/src/GitInsight.Application/Services/SyncExecutionService.cs)

Line 128 filters `Where(r => r.FullName.Split('/').Length == 2)`, then `FetchRepoDataAsync` splits again at line 307. Cheap, but the split runs twice per repo. More importantly, the filter silently drops malformed `FullName`s — a debug log would help diagnose "why didn't repo X sync".

---

### 🔵 Low — `[BUG-009]` `connection.LastSyncAt` semantics now diverge from `Repository.LastSyncAt`

**File:** [SyncExecutionService.cs:277](../GitInsight/src/GitInsight.Application/Services/SyncExecutionService.cs)

`connection.LastSyncAt = DateTimeOffset.UtcNow;` is still set unconditionally (even when every repo failed), and it's surfaced to the UI via [ConnectionsController.cs:40](../GitInsight/src/GitInsight.Api/Controllers/ConnectionsController.cs). After this change, "Last sync at" on the Connections page can show a recent timestamp while the user's actual data is stale or partial. Either:

- Only update when `failedRepos.Count == 0`, or
- Use distinct fields for "last attempted" vs "last fully successful".

---

### 🔵 Low — `[BUG-010]` Pagination-during-update race in `FetchAllIssuesAsync`

**File:** [SyncExecutionService.cs:393-417](../GitInsight/src/GitInsight.Application/Services/SyncExecutionService.cs) + [GitHubRestClient.cs:22-26](../GitInsight/src/GitInsight.Infrastructure/GitHub/GitHubRestClient.cs)

The REST URL is `state=all&page={n}&per_page=100&since=...` with no `sort=updated&direction=desc`. GitHub's default sort is `created_at` desc. If an issue's `updated_at` changes during pagination, it can shift between pages — you can either miss it or see it twice (idempotent upsert handles the duplicate, but the miss is real).

The new watermark approach amplifies this slightly because the *next* sync uses `since = max(updated_at) of pages we did see` — a missed issue with `updated_at < max` is locked out until it's updated again. Mitigation is one query-string flip: add `&sort=updated&direction=asc` so the watermark-relevant tail is always the last page.

---

### 🔵 Low — `[BUG-011]` `permissions: "Bash(dotnet build *)"` is too broad

**File:** [.claude/settings.local.json:6](../.claude/settings.local.json)

Wildcards in tool-allow rules grant any `dotnet build` invocation with any arguments. Safer to scope to the specific project paths used:

```json
"Bash(dotnet build *GitInsight.Application.csproj)",
"Bash(dotnet build *GitInsight.sln)"
```

---

## What's working well

- **Per-repo watermark** is the right model — issue `updated_at` is durable and restart-safe, unlike wall-clock.
- **The `LastSyncAt = null` for new repos + "do NOT touch LastSyncAt here"** comment correctly explains the bug it fixes in `EfRepositoryRepository.UpsertRangeAsync`. Both halves of that fix are needed.
- **`EfMilestoneRepository.UpsertRangeAsync`** batch-loads existing rows in one query and avoids the N+1 pattern its sibling repositories suffer from. Good model for refactoring `EfIssueRepository` and `EfLabelRepository`.
- **Milestone backfill from issues** closes a real data gap (previously only the webhook processor wrote milestones, so anyone whose webhooks weren't wired had `Issue.MilestoneId = null` forever).
- **`Milestone.TenantId = tenantId`** is set explicitly — defensive against the DbContext interceptor at [GitInsightDbContext.cs:74-85](../GitInsight/src/GitInsight.Infrastructure/Data/Context/GitInsightDbContext.cs) not firing in time (see "Pre-existing concerns" below). `Issue` and `Label` are still not set this way.
- **`UpdateLastSyncAtAsync` enforces forward-only motion** — defensive against concurrent runs and clock skew.
- **`GitHubIssue.Type` polymorphic parsing** is the right shape — GitHub's REST API has actually been migrating this field to an object, and this lands cleanly.

---

## Pre-existing concerns (not introduced by this branch — flagging for awareness)

These existed on `main` before the branch. The branch's new code is internally consistent with them, but a follow-up PR is warranted.

- **`GitInsightDbContext` captures `_tenantId` at construction.** [GitInsightDbContext.cs:9](../GitInsight/src/GitInsight.Infrastructure/Data/Context/GitInsightDbContext.cs) reads `tenantContext.TenantId` once. When `SyncBackgroundService` resolves `ISyncExecutionService` from the scope, the DbContext is constructed eagerly with `TenantId = Guid.Empty` (because `SetTenant` hasn't been called yet). All sync writes therefore run with query filters effectively disabled, and the `SaveChangesAsync` override at [GitInsightDbContext.cs:74-85](../GitInsight/src/GitInsight.Infrastructure/Data/Context/GitInsightDbContext.cs) does **not** backfill `TenantId` on new `Issue`/`Label` rows (because the guard `_tenantId != Guid.Empty` is false). `Issue` and `Label` rows from sync may be persisted with `TenantId = Guid.Empty` — though the explicit `TenantId = tenantId` set on `Milestone`, `CommitActivity`, and `Repository` works around this. Worth a dedicated investigation.
- **`MilestoneWebhookEventProcessor`** does not set `TenantId` on the milestone it upserts — same pattern. Pre-existing, but the new sync code's explicit setting now makes the inconsistency visible.
- **`ITenantContext` is mutable scoped state.** Not technically a bug (each scope is single-threaded), but combining it with eager DbContext construction is fragile.

---

## Summary

The branch's direction is good — parallelization, per-repo watermarks, and milestone backfill are all real improvements. The blocking issues are the **timeout-fails-everything** behavior (BUG-001) and the **watermark-before-commits** durability hole (BUG-002). Everything else is polish.

Recommend fixing BUG-001, BUG-002, BUG-003 (tests) before merge; BUG-004–007 in this PR if cheap, else as follow-ups; BUG-008–011 are nice-to-haves.
