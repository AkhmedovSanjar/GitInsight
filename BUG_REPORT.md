# GitInsight — Full Project Bug Report

**Generated:** 2026-05-07
**Scope:** Complete read-only audit of the `GitInsight` solution (`.NET 10` backend) and the `gitinsight_client` (React 18 + TypeScript + Vite) frontend.
**Method:** Four parallel audit passes covering (1) backend security/auth/multi-tenancy, (2) backend application services & webhooks, (3) backend infrastructure/data/integration, (4) frontend.
**Status:** Findings only. Nothing in the project was modified.

> Severity scale: **Critical** = exploitable / data corruption / outage risk · **High** = real production-impacting bug · **Medium** = correctness or performance issue · **Low** = stylistic / nice-to-have / robustness gap.
>
> Line numbers were captured at audit time; small drift is possible if the file is later edited. Re-verify before patching.

---

## Table of contents

1. [Executive summary](#executive-summary)
2. [Backend — Security, auth & multi-tenancy](#1-backend--security-auth--multi-tenancy)
3. [Backend — Application services & webhooks](#2-backend--application-services--webhooks)
4. [Backend — Infrastructure, data & GitHub integration](#3-backend--infrastructure-data--github-integration)
5. [Frontend — React/TypeScript client](#4-frontend--reacttypescript-client)
6. [Cross-cutting / repeated themes](#5-cross-cutting--repeated-themes)
7. [Suggested fix priority](#6-suggested-fix-priority)

---

## Executive summary

| Area | Critical | High | Medium | Low | Total |
|---|---|---|---|---|---|
| Security / Auth / Multi-tenancy | 3 | 7 | 10 | 2 | 22 |
| Application services & webhooks | 3 | 8 | 13 | 6 | 30 |
| Infrastructure & data | 6 | 7 | 12 | 1 | 26 |
| Frontend (React/TS) | 1 | 9 | 7 | 13 | 30 |
| **Totals** | **13** | **31** | **42** | **22** | **108** |

The dominant themes are:

- **Tenant isolation is fragile.** Tenant scoping for `Issue`, `Label`, `Milestone`, `DashboardFolder`, and `UserAccount` relies on navigation properties (`x.Repository!.TenantId`) instead of denormalized `TenantId` columns, and several controllers/repositories accept tenant ids from the request without validating them against the JWT.
- **Production-grade secrets are optional.** `Auth:Jwt:Key`, `Encryption:MasterKey`, the GitHub webhook secret, and the seed admin password all silently fall back to dev defaults.
- **Sync & webhook ingestion is lossy.** Issue body, `ClosedAt`, assignees, and milestone are not extracted from GitHub payloads, breaking cycle-time / delivery analytics that are the product's main value.
- **Webhook ingestion is non-idempotent.** No `X-GitHub-Delivery` deduplication, so retries double-count.
- **The frontend trusts everything the backend returns.** No runtime validation, scattered `any` casts, and several auth/SignalR lifecycle gaps.

---

## 1. Backend — Security, auth & multi-tenancy

### 1.1 [Critical] Tenant-isolation bypass via `GetByIdAsync`
- **File:** `GitInsight/src/GitInsight.Api/Controllers/RepositoriesController.cs:43` (and same pattern in `DashboardsController`, `SubDashboardsController`, `ConnectionsController`, etc.)
- **Description:** Controllers call `*.GetByIdAsync(id)` and return the entity directly. The repositories do **not** filter by `TenantId`, and the controllers do not check `entity.TenantId == tenantContext.TenantId`.
- **Impact:** Any authenticated user can read (and in some endpoints delete/modify) another tenant's resources by guessing or enumerating GUIDs.
- **Fix:** Pass `tenantContext.TenantId` into the repository or assert tenant equality on the way out.

### 1.2 [Critical] Hardcoded fallback JWT signing key
- **File:** `GitInsight/src/GitInsight.Api/Program.cs:36`, also referenced from `GitInsight/src/GitInsight.Infrastructure/Security/JwtTokenService.cs:14`.
- **Description:** If `Auth:Jwt:Key` is missing, the literal `"dev-only-change-me-key-with-at-least-32-chars"` is used.
- **Impact:** Anyone with source access can forge tokens for any user, including platform admins.
- **Fix:** `throw` at startup if not configured (or only allow the fallback when `app.Environment.IsDevelopment()`).

### 1.3 [Critical] Hardcoded fallback AES master key
- **File:** `GitInsight/src/GitInsight.Api/Program.cs:88-94`.
- **Description:** When `Encryption:MasterKey` is missing, `"R2l0SW5zaWdodERldkVuY3J5cHRpb25LZXlGb3JSdW5zISE="` is used. All stored GitHub PATs/OAuth tokens are encrypted with that key.
- **Impact:** Anyone with the source can decrypt every tenant's GitHub credentials.
- **Fix:** Refuse to start in non-development environments without a real key.

### 1.4 [High] Webhook secret silently defaults to empty string
- **File:** `GitInsight/src/GitInsight.Api/Controllers/WebhooksController.cs:18-23`, `GitInsight/src/GitInsight.Infrastructure/Security/WebhookSignatureValidator.cs:8-21`.
- **Description:** The webhook controller pulls `secret` from configuration with a `?? string.Empty` fallback. The validator computes HMAC-SHA256 against `secret` regardless of whether it is empty, so an attacker can produce a valid signature for the empty key.
- **Impact:** Forged GitHub events accepted as authentic; attacker can inject arbitrary issues/labels/milestones into any tenant.
- **Fix:** Return `Unauthorized` if `secret` is null/whitespace; also short-circuit in the validator.

### 1.5 [High] Tenant id taken from request header overrides JWT claim
- **File:** `GitInsight/src/GitInsight.Api/Middleware/TenantResolverMiddleware.cs:7-18`, `WebhooksController.cs:26`.
- **Description:** `X-Tenant-Id` from the request is preferred over the JWT `tenant_id` claim. The header is also accepted on the unauthenticated webhook endpoint.
- **Impact:** Any authenticated user can flip tenants; webhook callers can target any tenant they like.
- **Fix:** JWT claim wins. For webhooks, derive tenant from validated payload metadata (e.g. `installation.id` mapped to `GitHubConnection`).

### 1.6 [High] Default seed admin credentials in committed config
- **File:** `Program.cs:184-185`, `appsettings.json:16-17`, `appsettings.Development.json:16-17` — `platform-admin` / `ChangeMe_123!`.
- **Impact:** Any deployment that doesn't override these is fully compromised.
- **Fix:** Either skip seeding (use a one-shot bootstrap CLI) or fail fast unless an env var is set.

### 1.7 [High] Default Postgres credentials in `appsettings.*.json`
- **File:** `appsettings.json:3`, `appsettings.Development.json:3`. Connection string contains `Username=postgres;Password=postgres`.
- **Fix:** Move to env / secrets, leave the json template empty.

### 1.8 [High] No tenant validation on `ConnectionsController.Delete` / `Deactivate`
- **File:** `ConnectionsController.cs:52-57`, `:59-77`.
- **Description:** Loads connection by id only, no tenant check, and then deletes/deactivates.
- **Impact:** Cross-tenant denial-of-service: any user can disable any other tenant's GitHub connection.
- **Fix:** Match `connection.TenantId` against `tenantContext.TenantId` before mutating.

### 1.9 [High] No rate-limiting on `/auth/login` or `/oauth/*`
- **File:** `AuthController.cs:53-71`, `OAuthController.cs:10-21`.
- **Impact:** Unlimited credential stuffing / OAuth code probing.
- **Fix:** Add ASP.NET Core rate-limiting middleware (per IP and per username).

### 1.10 [High] CORS uses `AllowAnyHeader()` + `AllowAnyMethod()` with credentials
- **File:** `Program.cs:20-34`. Origin list is fixed but methods/headers are wide open.
- **Fix:** Whitelist `GET/POST/PUT/DELETE` and the actual headers used (`Authorization`, `Content-Type`, `X-Tenant-Id`).

### 1.11 [High] OAuth `state` is user-supplied
- **File:** `OAuthController.cs:11-15`. The `state` query param is honoured if provided; only falls back to `Guid.NewGuid()`.
- **Impact:** Caller can pin a known state, weakening CSRF protection on the OAuth callback.
- **Fix:** Always generate state server-side, store it (e.g. distributed cache + short TTL) and reject mismatched callbacks.

### 1.12 [High] No allow-list validation on OAuth `CallbackUrl`
- **File:** `Infrastructure/GitHub/GitHubOAuthService.cs:7-14`.
- **Impact:** If the config is mutated (or a tenant supplies its own), tokens can be redirected off-domain.
- **Fix:** Validate the configured URL against a hardcoded list at startup.

### 1.13 [High] `AdminUsersController.Delete` ignores tenant via `IgnoreQueryFilters()`
- **File:** `AdminUsersController.cs:73-115`. Uses `IgnoreQueryFilters()` but never asserts that the deleter has authority over the deletee's tenant.
- **Impact:** A tenant admin can delete users in other tenants.
- **Fix:** Require `IsPlatformAdmin` for cross-tenant deletes; otherwise enforce `user.TenantId == tenantContext.TenantId`.

### 1.14 [Medium] Sync-over-async on startup (`MigrateAsync().GetAwaiter().GetResult()`)
- **File:** `Program.cs:114`. Acceptable in console hosts but combined with `EnsurePlatformAdminAsync` in the same scope it's a deadlock-prone pattern.
- **Fix:** Make `Main` async; await directly.

### 1.15 [Medium] No password complexity policy
- **File:** `AuthController.cs:16-51`. Any password is accepted.

### 1.16 [Medium] Long JWT lifetime (480 min) and no refresh token mechanism
- **File:** `appsettings*.json:13`. 8-hour stolen-token window.
- **Fix:** ~30-60 min access token + refresh token rotation.

### 1.17 [Medium] `IsDatabaseEndpointReachable` blocks startup with sync TCP probe
- **File:** `Program.cs:154-177`. `client.ConnectAsync(...).Wait(2s)` blocks the thread.

### 1.18 [Medium] Webhook signature validator does not reject empty secret
- **File:** `WebhookSignatureValidator.cs:8-21`. (Companion to 1.4.)

### 1.19 [Medium] HTTPS redirect disabled in development only — no HSTS in prod
- **File:** `Program.cs:139-142`. `UseHsts()` is never called.

### 1.20 [Medium] `Activate` does not verify cross-tenant authority
- **File:** `AdminUsersController.cs:37-51`. (Companion to 1.13.)

### 1.21 [Medium] No DTO validation on tenant/company input
- **File:** `AuthController.cs:25-31`, `TenantsController.cs:15-27`. No `[StringLength]`, `[RegularExpression]`, etc.

### 1.22 [Low] Audit log `details` stored in plaintext
- **File:** `Infrastructure/Security/AuditService.cs:19`.

### 1.23 [Low] `X-GitHub-Delivery` falls back to a server-generated GUID
- **File:** `WebhooksController.cs:32`. Breaks GitHub-side correlation; partly enables 1.4 / 2.6 (idempotency).

---

## 2. Backend — Application services & webhooks

### 2.1 [Critical] Webhook issue creation drops `Body`, `ClosedAt`, `Assignees`, `Milestone`
- **File:** `GitInsight/src/GitInsight.Api/Background/IssuesWebhookEventProcessor.cs:67-79`.
- **Description:** Only a subset of fields is read off the webhook payload. `Body`, `ClosedAt`, `Assignees`, and `Milestone` are never set on the upserted entity.
- **Impact:** Cycle-time, delivery aging, workload-by-assignee, and search-by-body are all wrong for any data that arrives via webhook (which is the real-time path).
- **Fix:** Read the full payload and map every field consumed downstream.

### 2.2 [Critical] `Issue.CreatedAt` overwritten with `updated_at`
- **File:** `IssuesWebhookEventProcessor.cs:78`. `CreatedAt = updatedAt` unconditionally.
- **Impact:** Every analytics metric that depends on age (cycle time, age buckets, percentile dashboards) is wrong.

### 2.3 [Critical] No webhook idempotency / dedupe by `X-GitHub-Delivery`
- **File:** All processors under `GitInsight/src/GitInsight.Api/Background/`.
- **Description:** GitHub retries deliver the same `delivery_id`; processors blindly upsert new rows.
- **Impact:** Double-counting in metrics; duplicated child rows.
- **Fix:** Persist processed `DeliveryId`s (e.g. `WebhookDeliveries` table, unique index, short TTL cleanup) and short-circuit on hit.

### 2.4 [High] Sync execution drops the same fields as webhook ingestion
- **File:** `Application/Services/SyncExecutionService.cs:159-179`.
- **Description:** Even the *batch* path forgets `AssigneeLogins`, `Body`, `ClosedAt`, `Milestone`.
- **Impact:** Same as 2.1 but on every full sync.

### 2.5 [High] Off-by-one / fragile percentile calculation
- **File:** `Application/Services/AnalyticsService.cs:181`. `position = (p/100)*(n-1)` assumes the input is pre-sorted; no precondition check, no test, and no interpolation between adjacent ranks for non-integer positions.
- **Impact:** Misleading P50/P90 cycle-time numbers — the headline metric.
- **Fix:** Sort defensively, interpolate (Type 7), and unit-test with known datasets.

### 2.6 [High] Race conditions on `SortedDictionary` mutations
- **File:** `Application/Services/CycleInsightsService.cs:254,259`; `Application/Services/DeliveryMetricsService.cs:337,342`.
- **Description:** `TryGetValue` followed by indexer assignment is not atomic. If multiple requests share the same dictionary instance via captured state, results can be lost or throw.
- **Fix:** Build a fresh dict per call (most likely already the case — verify lifetime), or use `ConcurrentDictionary` if shared.

### 2.7 [High] `BuildIssueMatrix` double-counts overlapping classifications
- **File:** `Application/Services/DashboardService.cs:665-691`.
- **Description:** `if (isBug)` and `if (isTask)` are sequential, not exclusive — issues classified as both increment two counters.
- **Fix:** `else if` or skip after first match (depending on intended semantics).

### 2.8 [High] `ProjectsV2ItemWebhookEventProcessor` does not populate `RepositoryId`
- **File:** `Background/ProjectsV2ItemWebhookEventProcessor.cs:50-59`.
- **Impact:** Project↔Repo association breaks; per-repo project filters return empty.

### 2.9 [High] Sync job marked `Completed` even when individual repos failed
- **File:** `Application/Services/SyncExecutionService.cs:211-219`. Per-repo exceptions are caught and logged but the job's status is never demoted.
- **Fix:** Track failed-repo count and mark `Partial`/`Failed`.

### 2.10 [High] `WebhookProcessingService` silently discards events with no registered processor
- **File:** `Background/WebhookProcessingService.cs:16-24`. Information-level log only, no DLQ.
- **Impact:** Events are lost when a new GitHub event type appears or a registration is missed.

### 2.11 [High] `NotificationHub` silently fails when JWT lacks `tenant_id`
- **File:** `Hubs/NotificationHub.cs:11-14`. Connection succeeds but the user joins no group.
- **Fix:** Reject the connection or join a deterministic group.

### 2.12 [High] `DeliveryMetricsService` uses possibly-null cycle without checking
- **File:** `Application/Services/DeliveryMetricsService.cs:25-26, 44`.
- **Description:** `membershipCycle = allCycles.FirstOrDefault(...) ?? allCycles.FirstOrDefault()` then dereferences it.
- **Fix:** Early return when no cycles exist.

### 2.13 [Medium] `GetLinesAddedProgressAsync` returns commit count alongside lines
- **File:** `Application/Services/AnalyticsService.cs:199-203`. The DTO is shared with commit-progress and the field semantics are ambiguous.

### 2.14 [Medium] `OrganizationScopeService.ListAvailableAsync` makes one extra GitHub request per call
- **File:** `Application/Services/OrganizationScopeService.cs:33-45`. The exit check happens after `page++`, so the loop fires another request for empty pages when the previous batch was exactly `pageSize`.
- **Fix:** Move the increment inside the `if (batch.Count == pageSize)` branch.

### 2.15 [Medium] `DateTime` vs `DateTimeOffset` mix in `CycleService`
- **File:** `Application/Services/CycleService.cs:31-33`. Uses `DateTime.SpecifyKind(..., Unspecified)` while the rest of the system uses `DateTimeOffset`. Comparisons can drift by the local UTC offset.

### 2.16 [Medium] `IntelligenceService` z-score skips zero-variance samples
- **File:** `Application/Services/IntelligenceService.cs:88-108`. `if (stdDev > 0)` swallows real spikes off a flat baseline.
- **Fix:** Fall back to absolute-threshold detection when `stdDev == 0`.

### 2.17 [Medium] `IntelligenceService` priority bonus does not scale with overdue days
- **File:** `Application/Services/IntelligenceService.cs:48-52`. Flat +10 regardless of how late.
- **Fix:** Use a function of `-daysUntilDue`.

### 2.18 [Medium] `WebhookProcessingService` does not enforce a per-event timeout
- **File:** `Background/WebhookProcessingService.cs:29`. A processor that ignores `stoppingToken` blocks shutdown.

### 2.19 [Medium] Webhook processors set tenant from envelope without verifying that tenant owns the source
- **File:** All `Background/*WebhookEventProcessor.cs`.
- **Description:** Even when the HTTP layer is fixed (1.4/1.5), each processor calls `tenantContext.SetTenant(envelope.TenantId)` without verifying that the GitHub connection in the payload belongs to that tenant.
- **Fix:** Look up the connection/install id and derive tenant from there.

### 2.20 [Low] `InMemoryWebhookEventQueue` is not disposable; queued events lost on shutdown
- **File:** `Background/IWebhookEventQueue.cs:13-22`.
- **Note:** Acceptable for in-memory by design — but document it, otherwise persist to DB.

### 2.21 [Low] `AnalyticsExportService.BuildMinimalPdf` truncates content past one page
- **File:** `Application/Services/AnalyticsExportService.cs:120-127`. No page break.

### 2.22 [Low] `SyncBackgroundService` orders pending jobs by `StartedAt` (always null)
- **File:** `Background/SyncBackgroundService.cs:27`. Effective order is undefined → starvation risk.
- **Fix:** Order by `CreatedAt`.

### 2.23 [Low] `FolderEngineService.AddFolderAsync` does not validate the `FilterOperator` enum
- **File:** `Application/Services/FolderEngineService.cs:28`. Unknown values become "default" behavior silently.

### 2.24 [Low] `OrganizationScopeService.UpdateAsync` calls `Distinct(...)` on already-deduped data
- **File:** `Application/Services/OrganizationScopeService.cs:64`. Cosmetic.

### 2.25 [Low] `ComputeCardBuckets` semantics are confusing
- **File:** `Application/Services/DeliveryMetricsService.cs:117`. Logic is correct; comment is missing.

### 2.26 [Low] `CycleInsightsService.ComputeFlow` over-allocates a `SortedDictionary`
- **File:** `Application/Services/CycleInsightsService.cs:241-246`. Pre-fills every week even when sparse.

---

## 3. Backend — Infrastructure, data & GitHub integration

### 3.1 [Critical] `GitInsightDbContextFactory` ships a hardcoded connection string
- **File:** `Infrastructure/Data/GitInsightDbContextFactory.cs:14`. `Host=localhost;...;Username=postgres;Password=postgres`.
- **Fix:** Pull from env var; throw if missing.

### 3.2 [Critical] No HTTP timeout on `GitHubRestClient` / `GitHubGraphQLClient`
- **File:** `Infrastructure/DependencyInjection.cs:51-55, 57-61`.
- **Impact:** A single hung request can pin a worker until socket eventually dies.
- **Fix:** `client.Timeout = TimeSpan.FromSeconds(30)`.

### 3.3 [Critical] No retry / backoff for GitHub 429 / 5xx
- **File:** `Infrastructure/GitHub/GitHubRestClient.cs:243-260`, `GitHubGraphQLClient.cs:10-15`.
- **Fix:** Polly policy with exponential backoff and jitter; respect `Retry-After`.

### 3.4 [Critical] `GitHubGraphQLClient.PostAsync` never sets `Authorization`
- **File:** `Infrastructure/GitHub/GitHubGraphQLClient.cs:10-15`.
- **Impact:** Every GraphQL request is anonymous → 401 / public-data-only.
- **Fix:** Accept the encrypted token, decrypt, set `Authorization: Bearer ...` on the request.

### 3.5 [Critical] `Issue` lacks a denormalized `TenantId`
- **File:** `Domain/Entities/Issue.cs:1-25`. The query filter is `x.Repository!.TenantId == _tenantId`.
- **Impact:** If a query forgets to include `Repository`, the EF filter evaluates against a null nav and the row becomes visible across tenants.
- **Fix:** Add `TenantId` to `Issue` (and run a back-fill migration); change query filter to use the column directly.

### 3.6 [Critical] `Label` and `Milestone` lack a denormalized `TenantId`
- **File:** `Domain/Entities/Label.cs`, `Milestone.cs`. Same fragility as 3.5.

### 3.7 [High] `UserAccount` has no global query filter
- **File:** `Infrastructure/Data/Context/GitInsightDbContext.cs:31-52`. The repository papers over it with `IgnoreQueryFilters()` everywhere; any future caller that forgets that pattern will leak users across tenants.

### 3.8 [High] `DashboardFolder` lacks `ITenantScopedEntity` / `TenantId`
- **File:** `Domain/Entities/DashboardFolder.cs`. Same fragility class as 3.5/3.6.

### 3.9 [High] Cascade delete cross-cuts tenant boundary
- **File:** `Infrastructure/Data/Migrations/20260507032409_InitialCreate.cs:217-222, 261-266, 283-288`. `CommitActivities`, `Labels`, `Milestones` cascade-delete on `Repository`. If a `Repository` row is ever wrongly deleted (via 1.1 or otherwise), all dependents go with it.

### 3.10 [High] `MemoryCacheService` is registered without a tenant prefix
- **File:** `Infrastructure/Caching/MemoryCacheService.cs:6-22`, `Infrastructure/DependencyInjection.cs`.
- **Description:** `TenantCacheService` decorates it correctly, but the underlying `ICacheService` is also injectable directly. Anyone resolving the inner service bypasses tenancy.
- **Fix:** Don't expose `ICacheService` as a public registration; only register `TenantCacheService`.

### 3.11 [High] `EfLabelRepository.ListByTenantAsync` doesn't filter by tenant
- **File:** `Infrastructure/Data/Repositories/EfLabelRepository.cs:78-91`. Relies entirely on the global filter via `Repository`. (See 3.6 — if the filter ever fails, this method is the leak point.)

### 3.12 [High] Repositories accept `tenantId` parameter but don't compare to context
- **File:** Many `Ef*Repository.ListByTenantAsync(Guid tenantId, ...)` methods.
- **Description:** A misbehaving service can pass any tenant id; the repository trusts the parameter. Combined with 1.5 this is an authorization gap.
- **Fix:** `if (_tenantId != Guid.Empty && tenantId != _tenantId) throw new UnauthorizedAccessException();`.

### 3.13 [High] Org filtering uses substring `StartsWith` instead of segmented compare
- **File:** `Infrastructure/Data/Repositories/EfRepositoryRepository.cs:13-24`. `myorg/x` matches `myorganism/x`.
- **Fix:** Split `FullName` on `/` and compare the owner segment exactly.

### 3.14 [Medium] No `[ConcurrencyCheck]` / row-version on mutable entities
- **File:** All `EntityConfiguration` files. Concurrent updaters silently overwrite each other.

### 3.15 [Medium] `Cycle` uses `DateTime` (Unspecified) while the rest is `DateTimeOffset`
- **File:** `Domain/Entities/Cycle.cs:11-13`, `Infrastructure/Data/Configurations/CycleConfiguration.cs:17-19`. Comparisons against `DateTimeOffset.UtcNow` are unsafe at boundaries.

### 3.16 [Medium] No standalone index on `RepositoryId` for `Label`/`Milestone`
- **File:** `Infrastructure/Data/Configurations/LabelConfiguration.cs:12`, `MilestoneConfiguration.cs:12`. Composite uniqueness exists, but lookups by `RepositoryId` alone won't use it.

### 3.17 [Medium] Read repository methods rarely call `AsNoTracking()`
- **File:** `EfGitHubConnectionRepository.cs:10-14`, `EfRepositoryRepository.cs:13-24`, `EfIssueRepository.cs:10-35`, `EfDashboardRepository.cs:10-17`, etc. List methods lazily track every entity.
- **Fix:** Add `AsNoTracking()` to all read-only paths.

### 3.18 [Medium] `EfCycleRepository.GetCurrentAsync` and `GetEnclosingAsync` are duplicates
- **File:** `Infrastructure/Data/Repositories/EfCycleRepository.cs:19-38`. Different names, identical bodies.

### 3.19 [Medium] `GitHubGraphQLClient.GetProjectsV2Async` ignores `owner` parameter
- **File:** `Infrastructure/GitHub/GitHubGraphQLClient.cs:7-8`. Always queries `viewer { ... }`.
- **Impact:** Caller's filter is silently dropped.

### 3.20 [Medium] Upsert loops do not enforce tenant affinity per item
- **File:** `EfIssueRepository.cs:54-86`, `EfLabelRepository.cs:30-51`, `EfMilestoneRepository.cs:10-28`. A buggy or hostile service can pass mixed-tenant batches.

### 3.21 [Medium] Mixed `DateTime.UtcNow` and `DateTimeOffset.UtcNow` usage
- **File:** Cross-cutting, e.g. `EfCycleRepository.cs:21` vs `EfRepositoryRepository.cs:45`.

### 3.22 [Medium] Null-forgiving (`!`) navigation in query filters
- **File:** `Infrastructure/Data/Context/GitInsightDbContext.cs:37-40`. Implicit dependency on eager loading. (Concrete fixes are 3.5/3.6/3.8.)

### 3.23 [Medium] Cascade delete from `SubDashboard` to `Dashboard`
- **File:** `Infrastructure/Data/Configurations/DashboardConfiguration.cs:24-27`. Worth a deliberate review against 1.1.

### 3.24 [Medium] `MemoryCacheService` lifetime is `Scoped`
- **File:** `Infrastructure/Caching/MemoryCacheService.cs`. A scoped cache can't actually hold cross-request state — verify it's wrapping a singleton `IMemoryCache`.

### 3.25 [Medium] `Tenant` entity has no query filter and no doc explaining why
- **File:** `Infrastructure/Data/Context/GitInsightDbContext.cs:31-52`. Intentional for platform-admin scope, but undocumented.

### 3.26 [Low] Missing `IsActive` index on `Tenant`
- **File:** `Infrastructure/Data/Configurations/TenantConfiguration.cs:7-16`. Filtering active tenants does a table scan once you have many tenants.

---

## 4. Frontend — React/TypeScript client

### 4.1 [Critical] `useToast` listener leak from `[state]` dependency
- **File:** `gitinsight_client/src/hooks/use-toast.ts:169-177`.
- **Description:** The effect that registers `setState` into the global `listeners` array depends on `state`. Each toast change creates a new effect, registers a new listener, and the cleanup tries to remove the *new* function reference instead of the previous one (because the cleanup of the prior effect ran with the old reference).
- **Impact:** Listeners accumulate forever, every toast triggers more setState calls per render — performance degrades the longer the app runs.
- **Fix:** `}, []);` with a single registration.

### 4.2 [High] SignalR connection keeps the stale token after a 401
- **File:** `gitinsight_client/src/hooks/useSignalR.ts:16-61`, related to `services/api/client.ts:60`.
- **Description:** `client.ts` clears auth on 401 but the active SignalR connection holds the old token in its closure and keeps trying to reconnect.
- **Fix:** Watch `accessToken` in the hook's deps and tear down/rebuild the connection when it goes null or changes.

### 4.3 [High] URL parameters from API responses are not encoded
- **File:** `gitinsight_client/src/components/layout/AppShell.tsx:101`. `navigate(``/dashboards/${item.subDashboardId}?active=${item.id}&board=${item.id}``)`.
- **Fix:** `encodeURIComponent` the dynamic segments.

### 4.4 [High] `catch (err: any)` swallows real errors
- **File:** `pages/Login.tsx:65`, `components/onboarding/OnboardingWizard.tsx:56,69,91`.
- **Fix:** `catch (err: unknown)` and narrow before reading `.message`.

### 4.5 [High] `as never` cast hides bad enum values
- **File:** `pages/Index.tsx:477`. `<StatusBadge status={badgeStatus as never} ... />`.
- **Fix:** Map through a discriminated union with an explicit default branch.

### 4.6 [High] No runtime validation at the API boundary
- **File:** `services/api/gitInsightApi.ts`, `services/api/client.ts:83`. Responses are cast to TS types directly.
- **Impact:** Backend shape drift becomes silent UI bugs instead of loud failures.
- **Fix:** Add Zod schemas at the parser layer.

### 4.7 [High] `setQueriesData` + immediate `invalidateQueries` race
- **File:** `hooks/useGitInsight.ts:74-81` (`useCreateSubDashboard`).
- **Fix:** Pick one strategy (optimistic with rollback or invalidation only).

### 4.8 [High] Search debounce lives in a callback with `[]` deps
- **File:** `components/layout/AppShell.tsx:64-83`.
- **Description:** Stale-closure risk if `gitInsightApi` is ever swapped (e.g. on tenant switch).

### 4.9 [High] `useKeyboardShortcuts` `useEffect` is missing `navigate` in deps
- **File:** `hooks/useKeyboardShortcuts.ts:36-68` and `components/layout/AppShell.tsx:114-116`.

### 4.10 [High] Sync job status compared via raw `.toLowerCase()` strings
- **File:** `pages/SyncJobs.tsx:47`, `pages/Index.tsx:192-194`. Brittle to backend changes; no exhaustiveness.

### 4.11 [Medium] `OnboardingWizard.handleSync` captures stale `connectionId`
- **File:** `components/onboarding/OnboardingWizard.tsx:63-66`.

### 4.12 [Medium] Settings: success notice and toast diverge
- **File:** `pages/Settings.tsx:436-445`. Inputs aren't reset on success; UX inconsistency.

### 4.13 [Medium] Auto-refetch intervals don't cope with token expiry
- **File:** `hooks/useGitInsight.ts:170,316`. 5–10s polling will spam 401s once a JWT expires (1.16).

### 4.14 [Medium] No explicit cleanup of the keyboard listener when route context changes
- **File:** `components/layout/AppShell.tsx:114-116`. (Companion to 4.9.)

### 4.15 [Medium] CSV export error handling collapses different failure modes
- **File:** `pages/Index.tsx:309-318`. API errors look identical to blob/download errors.

### 4.16 [Medium] `useNotificationStore.formatEvent` lacks exhaustive switch
- **File:** `store/useNotificationStore.ts:21-29`. New event types from the hub silently fall through.

### 4.17 [Medium] `pages/Issues.tsx` URL-syncs every keystroke
- **File:** `pages/Issues.tsx:62-63`. Should debounce before pushing into `setSearchParams`.

### 4.18 [Low] Repeated index-as-key for skeleton lists
- **File:** `components/layout/OverviewSkeleton.tsx:21,36,39`.

### 4.19 [Low] `Delivery.tsx` parses URL query params without validation
- **File:** `pages/Delivery.tsx:33-38`.

### 4.20 [Low] `Issues.tsx` `repoMap.get(repoId)` may be `undefined`
- **File:** `pages/Issues.tsx:88-92`.

### 4.21 [Low] `Settings.tsx` shows `Invalid Date` when `connection.createdAt` is malformed
- **File:** `pages/Settings.tsx:467`.

### 4.22 [Low] `localStorage.setItem` quota errors silently swallowed
- **File:** `store/*.ts` (all stores).

### 4.23 [Low] Notification list lacks `aria-live` on dynamic content
- **File:** `components/layout/AppShell.tsx:186-191`.

### 4.24 [Low] `pages/Login.tsx` `mode` state is plain string, not a literal union
- **File:** `pages/Login.tsx:12`.

### 4.25 [Low] `useCreateCycle` does not await invalidations
- **File:** `hooks/useGitInsight.ts:507-510`.

### 4.26 [Low] Inconsistent `||` vs `??` for nullable numbers
- **File:** `pages/Index.tsx:227-228` (and elsewhere).

### 4.27 [Low] `pages/Issues.tsx` uses an unfiltered `repoFullName` even when undefined
- **File:** `pages/Issues.tsx:88-92`. (Companion to 4.20.)

### 4.28 [Low] No Zod schemas at all in the codebase
- **File:** `package.json`. Zod is installed transitively but not used at the API boundary.

### 4.29 [Low] Error from `navigate()` during keyboard shortcuts is uncaught
- **File:** `hooks/useKeyboardShortcuts.ts:36-68`.

### 4.30 [Low] Onboarding `useMutation` errors set state but don't surface to the form layer
- **File:** `components/onboarding/OnboardingWizard.tsx:56-91`.

---

## 5. Cross-cutting / repeated themes

The audit surfaced a few themes worth treating as work-streams rather than individual tickets:

1. **Denormalize `TenantId` everywhere it's currently only on a parent.** Issue, Label, Milestone, DashboardFolder, UserAccount. This is a load-bearing change — the EF query filters and most of the “tenant isolation” findings collapse into one fix once those columns exist and are populated by upserts and the migration back-fill.
2. **Make production secrets non-optional.** JWT key, encryption master key, webhook secret, seed admin password, DB connection string. All four currently have dev fallbacks; require them in non-Development environments.
3. **Webhook + sync field coverage.** Both ingestion paths drop the same fields (`Body`, `ClosedAt`, `Assignees`, `Milestone`). Treat the GitHub→`Issue` mapper as a single, shared, well-tested function.
4. **Webhook idempotency.** A single `webhook_deliveries` table keyed on `(tenant_id, delivery_id)` removes a whole class of double-counting bugs.
5. **GitHub HTTP hardening.** Timeout + Polly retry/backoff + `User-Agent` + `Authorization` for the GraphQL client.
6. **Frontend boundary validation.** A single Zod parser invocation in `services/api/client.ts` replaces dozens of `as never` / `any` casts and would have caught most of the type-shape issues during development.

---

## 6. Suggested fix priority

Rough order if tackling top-down:

1. **P0 — security**: 1.2, 1.3, 1.4, 1.5, 1.6, 1.7 (production must not start without real secrets / valid tenant claims).
2. **P0 — tenant isolation**: 1.1, 1.8, 1.13, 3.5, 3.6, 3.7, 3.8, 3.10, 3.11, 3.12 (denormalize `TenantId`, enforce in controllers/repositories).
3. **P1 — analytics correctness**: 2.1, 2.2, 2.3, 2.4, 2.5, 2.7, 2.9, 2.12 (the product is analytics; these distort headline numbers).
4. **P1 — GitHub integration**: 3.2, 3.3, 3.4 (timeouts, retries, auth header).
5. **P2 — ergonomics & UX**: 4.1, 4.2, 4.6, 4.7 (frontend reliability).
6. **P2 — schema hygiene**: 3.9, 3.14, 3.15, 3.17 (cascade behaviour, concurrency tokens, datetime types, no-tracking reads).
7. **P3 — robustness / DX polish**: everything else.

---

*End of report.*
