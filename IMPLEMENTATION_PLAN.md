# 📋 GitInsight — Full Implementation Plan

> **Version:** 1.0  
> **Date:** February 21, 2026  
> **Status:** Draft  
> **Target Framework:** .NET 10.0  
> **Primary Database:** PostgreSQL  
> **Optional Cache:** Redis  

---

## Table of Contents

1. [Solution Architecture](#1-solution-architecture)
2. [Project Structure](#2-project-structure)
3. [Phase 1 — Core Library](#3-phase-1--core-library)
   - 3.1 [Domain Models](#31-domain-models)
   - 3.2 [Data Access Layer (PostgreSQL)](#32-data-access-layer-postgresql)
   - 3.3 [GitHub Integration Layer](#33-github-integration-layer)
   - 3.4 [Folder-Tree Dashboard Engine](#34-folder-tree-dashboard-engine)
   - 3.5 [Multi-Tenant Infrastructure](#35-multi-tenant-infrastructure)
   - 3.6 [Security Module](#36-security-module)
   - 3.7 [ASP.NET Core API Layer](#37-aspnet-core-api-layer)
   - 3.8 [Background Sync Workers](#38-background-sync-workers)
4. [Phase 2 — Advanced Analytics](#4-phase-2--advanced-analytics)
5. [Phase 3 — Intelligence Layer](#5-phase-3--intelligence-layer)
6. [Testing Strategy](#6-testing-strategy)
7. [NuGet Packages Required](#7-nuget-packages-required)
8. [Database Schema](#8-database-schema)
9. [API Endpoint Inventory](#9-api-endpoint-inventory)
10. [Configuration & Settings](#10-configuration--settings)
11. [Milestone Timeline](#11-milestone-timeline)
12. [Conventions & Coding Standards](#12-conventions--coding-standards)

---

## 1. Solution Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    API Layer (ASP.NET Core)              │
│   Controllers · Middleware · Auth · Rate Limiting        │
├─────────────────────────────────────────────────────────┤
│                  Application Services                    │
│   Dashboard Service · Sync Service · Analytics Service   │
├──────────────┬──────────────────┬───────────────────────┤
│  Domain Core │  GitHub Client   │  Background Workers   │
│  Entities    │  REST + GraphQL  │  Sync Pipelines       │
│  Value Objs  │  Webhooks        │  Incremental Updates  │
├──────────────┴──────────────────┴───────────────────────┤
│               Infrastructure / Data Access               │
│   EF Core · PostgreSQL · Redis Cache · Encryption        │
├─────────────────────────────────────────────────────────┤
│                     PostgreSQL + Redis                    │
└─────────────────────────────────────────────────────────┘
```

**Pattern:** Clean Architecture (Domain → Application → Infrastructure → Presentation)

---

## 2. Project Structure

The solution will be restructured from the current single-project skeleton into a multi-project Clean Architecture layout:

```
GitInsight/
├── GitInsight.slnx
│
├── src/
│   ├── GitInsight.Domain/                 # Domain entities, value objects, interfaces
│   │   ├── Entities/
│   │   ├── ValueObjects/
│   │   ├── Enums/
│   │   ├── Interfaces/
│   │   └── Events/
│   │
│   ├── GitInsight.Application/            # Use cases, services, DTOs, mapping
│   │   ├── Services/
│   │   ├── DTOs/
│   │   ├── Interfaces/
│   │   ├── Mapping/
│   │   └── Validators/
│   │
│   ├── GitInsight.Infrastructure/         # EF Core, GitHub client, encryption, caching
│   │   ├── Data/
│   │   │   ├── Context/
│   │   │   ├── Configurations/
│   │   │   ├── Migrations/
│   │   │   └── Repositories/
│   │   ├── GitHub/
│   │   │   ├── RestClient/
│   │   │   ├── GraphQLClient/
│   │   │   └── Webhooks/
│   │   ├── Security/
│   │   ├── Caching/
│   │   └── BackgroundJobs/
│   │
│   └── GitInsight.Api/                    # ASP.NET Core Web API host
│       ├── Controllers/
│       ├── Middleware/
│       ├── Filters/
│       └── Configuration/
│
├── tests/
│   ├── GitInsight.Domain.Tests/
│   ├── GitInsight.Application.Tests/
│   ├── GitInsight.Infrastructure.Tests/
│   └── GitInsight.Api.Tests/
│
├── README.md
├── IMPLEMENTATION_PLAN.md
└── .editorconfig
```

---

## 3. Phase 1 — Core Library

### 3.1 Domain Models

All entities live in `GitInsight.Domain`. They are persistence-ignorant POCOs.

#### 3.1.1 Tenant

| Property | Type | Description |
|---|---|---|
| `Id` | `Guid` | Primary key |
| `Name` | `string` | Display name |
| `Slug` | `string` | URL-safe identifier |
| `CreatedAt` | `DateTimeOffset` | Creation timestamp |
| `IsActive` | `bool` | Soft-delete flag |

#### 3.1.2 GitHubConnection

| Property | Type | Description |
|---|---|---|
| `Id` | `Guid` | Primary key |
| `TenantId` | `Guid` | FK → Tenant |
| `AuthType` | `AuthType` enum | `OAuth` or `PAT` |
| `EncryptedToken` | `string` | AES-encrypted token |
| `GitHubUserId` | `long` | GitHub user ID |
| `GitHubLogin` | `string` | GitHub username |
| `Scopes` | `string[]` | Granted scopes |
| `CreatedAt` | `DateTimeOffset` | |
| `LastSyncAt` | `DateTimeOffset?` | |

#### 3.1.3 Repository

| Property | Type | Description |
|---|---|---|
| `Id` | `Guid` | Primary key |
| `TenantId` | `Guid` | FK → Tenant |
| `GitHubId` | `long` | GitHub repo ID |
| `FullName` | `string` | `owner/repo` |
| `Name` | `string` | Repo name |
| `Description` | `string?` | |
| `IsPrivate` | `bool` | |
| `DefaultBranch` | `string` | |
| `StarCount` | `int` | |
| `ForkCount` | `int` | |
| `Language` | `string?` | Primary language |
| `LastSyncAt` | `DateTimeOffset?` | |

#### 3.1.4 Issue

| Property | Type | Description |
|---|---|---|
| `Id` | `Guid` | Primary key |
| `RepositoryId` | `Guid` | FK → Repository |
| `GitHubId` | `long` | |
| `Number` | `int` | Issue number |
| `Title` | `string` | |
| `Body` | `string?` | |
| `State` | `IssueState` enum | `Open`, `Closed` |
| `IsPullRequest` | `bool` | |
| `AuthorLogin` | `string` | |
| `AssigneeLogins` | `string[]` | |
| `Labels` | `List<Label>` | Navigation |
| `MilestoneId` | `Guid?` | FK → Milestone |
| `CreatedAt` | `DateTimeOffset` | |
| `ClosedAt` | `DateTimeOffset?` | |
| `UpdatedAt` | `DateTimeOffset` | |

#### 3.1.5 Label

| Property | Type | Description |
|---|---|---|
| `Id` | `Guid` | |
| `RepositoryId` | `Guid` | FK → Repository |
| `GitHubId` | `long` | |
| `Name` | `string` | |
| `Color` | `string` | Hex color |
| `Description` | `string?` | |

#### 3.1.6 Milestone

| Property | Type | Description |
|---|---|---|
| `Id` | `Guid` | |
| `RepositoryId` | `Guid` | FK → Repository |
| `GitHubId` | `long` | |
| `Title` | `string` | |
| `State` | `MilestoneState` | `Open`, `Closed` |
| `DueOn` | `DateTimeOffset?` | |

#### 3.1.7 GitHubProject (Projects v2)

| Property | Type | Description |
|---|---|---|
| `Id` | `Guid` | |
| `RepositoryId` | `Guid?` | Nullable (org-level projects) |
| `TenantId` | `Guid` | |
| `GitHubNodeId` | `string` | GraphQL node ID |
| `Title` | `string` | |
| `Description` | `string?` | |
| `Status` | `string` | |

#### 3.1.8 Dashboard

| Property | Type | Description |
|---|---|---|
| `Id` | `Guid` | |
| `TenantId` | `Guid` | FK → Tenant |
| `Name` | `string` | |
| `Description` | `string?` | |
| `CreatedAt` | `DateTimeOffset` | |
| `UpdatedAt` | `DateTimeOffset` | |

#### 3.1.9 DashboardFolder

| Property | Type | Description |
|---|---|---|
| `Id` | `Guid` | |
| `DashboardId` | `Guid` | FK → Dashboard |
| `ParentFolderId` | `Guid?` | Self-referencing FK (tree) |
| `Name` | `string` | |
| `FolderType` | `FolderType` enum | `Organization`, `Repository`, `Project`, `Label`, `Milestone`, `Status`, `Custom` |
| `SortOrder` | `int` | |
| `FilterRule` | `FolderFilterRule?` | Value object |
| `Children` | `List<DashboardFolder>` | Navigation |
| `Issues` | `List<Issue>` | Navigation |

#### 3.1.10 FolderFilterRule (Value Object)

| Property | Type | Description |
|---|---|---|
| `FieldName` | `string` | e.g., `label`, `state`, `milestone` |
| `Operator` | `FilterOperator` | `Equals`, `Contains`, `In` |
| `Value` | `string` | Filter value |

#### 3.1.11 SyncJob

| Property | Type | Description |
|---|---|---|
| `Id` | `Guid` | |
| `TenantId` | `Guid` | |
| `ConnectionId` | `Guid` | FK → GitHubConnection |
| `Status` | `SyncStatus` | `Pending`, `Running`, `Completed`, `Failed` |
| `StartedAt` | `DateTimeOffset?` | |
| `CompletedAt` | `DateTimeOffset?` | |
| `ItemsSynced` | `int` | |
| `ErrorMessage` | `string?` | |

#### 3.1.12 AuditLogEntry

| Property | Type | Description |
|---|---|---|
| `Id` | `Guid` | |
| `TenantId` | `Guid` | |
| `Action` | `string` | |
| `EntityType` | `string` | |
| `EntityId` | `Guid` | |
| `PerformedBy` | `string` | |
| `Timestamp` | `DateTimeOffset` | |
| `Details` | `string?` | JSON blob |

#### 3.1.13 Enums

```
AuthType          : OAuth, PersonalAccessToken
IssueState        : Open, Closed
MilestoneState    : Open, Closed
FolderType        : Organization, Repository, Project, Label, Milestone, Status, Custom
FilterOperator    : Equals, Contains, In, NotEquals, GreaterThan, LessThan
SyncStatus        : Pending, Running, Completed, Failed, Cancelled
```

#### 3.1.14 Domain Interfaces

| Interface | Purpose |
|---|---|
| `ITenantRepository` | CRUD + query for Tenants |
| `IGitHubConnectionRepository` | CRUD for connections |
| `IRepositoryRepository` | CRUD for synced repos |
| `IIssueRepository` | CRUD + bulk upsert for issues |
| `IDashboardRepository` | CRUD for dashboards |
| `IDashboardFolderRepository` | Tree operations for folders |
| `ISyncJobRepository` | CRUD + status queries |
| `IAuditLogRepository` | Append-only audit writes |
| `IEncryptionService` | Encrypt/decrypt tokens |
| `IGitHubApiClient` | Abstract GitHub API calls |
| `ICacheService` | Optional caching layer |

**Files to create:** ~25 files (entities, enums, value objects, interfaces)

---

### 3.2 Data Access Layer (PostgreSQL)

Project: `GitInsight.Infrastructure`

#### 3.2.1 EF Core DbContext

- **`GitInsightDbContext`** — inherits `DbContext`
- Multi-tenant query filter: `builder.HasQueryFilter(e => e.TenantId == _currentTenantId)`
- `DbSet<T>` for every entity
- Shadow property `TenantId` applied globally via `SaveChangesAsync` override

#### 3.2.2 Entity Configurations (Fluent API)

One `IEntityTypeConfiguration<T>` per entity:

| File | Key Configurations |
|---|---|
| `TenantConfiguration.cs` | Unique index on `Slug` |
| `GitHubConnectionConfiguration.cs` | Index on `TenantId + GitHubUserId` |
| `RepositoryConfiguration.cs` | Unique index on `TenantId + GitHubId` |
| `IssueConfiguration.cs` | Index on `RepositoryId + GitHubId`; JSON column for `AssigneeLogins` |
| `LabelConfiguration.cs` | Unique index on `RepositoryId + GitHubId` |
| `MilestoneConfiguration.cs` | Unique index on `RepositoryId + GitHubId` |
| `GitHubProjectConfiguration.cs` | Index on `GitHubNodeId` |
| `DashboardConfiguration.cs` | Index on `TenantId` |
| `DashboardFolderConfiguration.cs` | Self-referencing FK; owned type for `FolderFilterRule` |
| `SyncJobConfiguration.cs` | Index on `TenantId + Status` |
| `AuditLogEntryConfiguration.cs` | Index on `TenantId + Timestamp` |

#### 3.2.3 Repository Implementations

Each domain interface gets a concrete EF Core implementation:

| Class | Notes |
|---|---|
| `EfTenantRepository` | Standard CRUD |
| `EfGitHubConnectionRepository` | Includes token retrieval |
| `EfRepositoryRepository` | Bulk upsert with `ExecuteUpdateAsync` |
| `EfIssueRepository` | Bulk upsert; efficient paging |
| `EfDashboardRepository` | Eager-load folder tree |
| `EfDashboardFolderRepository` | Recursive CTE queries for tree |
| `EfSyncJobRepository` | Status transitions |
| `EfAuditLogRepository` | Append-only, no updates |

#### 3.2.4 Migrations Strategy

- Initial migration: `InitialCreate`
- Use `dotnet ef migrations add <Name>` from Infrastructure project
- Seed data: default tenant for development

**Files to create:** ~22 files (context, 11 configs, 8 repos, extensions, seed)

---

### 3.3 GitHub Integration Layer

Project: `GitInsight.Infrastructure/GitHub`

#### 3.3.1 REST Client (`GitHubRestClient`)

Wraps `Octokit.net` or raw `HttpClient` for GitHub REST API v3:

| Method | Endpoint | Purpose |
|---|---|---|
| `GetAuthenticatedUserAsync()` | `GET /user` | Validate token |
| `ListRepositoriesAsync(page, perPage)` | `GET /user/repos` | Fetch repos |
| `GetRepositoryAsync(owner, repo)` | `GET /repos/{owner}/{repo}` | Single repo |
| `ListIssuesAsync(owner, repo, since?)` | `GET /repos/{owner}/{repo}/issues` | Incremental issue fetch |
| `ListLabelsAsync(owner, repo)` | `GET /repos/{owner}/{repo}/labels` | All labels |
| `ListMilestonesAsync(owner, repo)` | `GET /repos/{owner}/{repo}/milestones` | All milestones |
| `ListPullRequestsAsync(owner, repo)` | `GET /repos/{owner}/{repo}/pulls` | PRs |

**Rate-limit handling:**
- Read `X-RateLimit-Remaining` header
- Exponential backoff on 403/429
- Configurable retry policy via Polly

#### 3.3.2 GraphQL Client (`GitHubGraphQLClient`)

For GitHub Projects v2 (only available via GraphQL):

| Query | Purpose |
|---|---|
| `GetProjectsV2(owner)` | List org/user projects |
| `GetProjectItems(projectId)` | Items in a project |
| `GetProjectFields(projectId)` | Custom fields (Status, Priority, etc.) |

Uses `GraphQL.Client` or raw `HttpClient` with query strings.

#### 3.3.3 Webhook Handler (`GitHubWebhookHandler`)

ASP.NET Core endpoint that receives GitHub webhook events:

| Event | Action |
|---|---|
| `issues` | Upsert issue |
| `pull_request` | Upsert PR (as issue variant) |
| `label` | Upsert/delete label |
| `milestone` | Upsert/delete milestone |
| `repository` | Update repo metadata |
| `projects_v2_item` | Sync project item changes |

**Security:**
- Validate `X-Hub-Signature-256` header using HMAC-SHA256
- Reject payloads with invalid/missing signatures

#### 3.3.4 OAuth Flow Service (`GitHubOAuthService`)

| Method | Purpose |
|---|---|
| `GetAuthorizationUrl(state)` | Build OAuth redirect URL |
| `ExchangeCodeForTokenAsync(code)` | POST to `/login/oauth/access_token` |
| `RefreshTokenAsync(refreshToken)` | Token refresh flow |

**Files to create:** ~12 files (clients, webhook handler, OAuth, DTOs, mappers)

---

### 3.4 Folder-Tree Dashboard Engine

Project: `GitInsight.Application/Services`

#### 3.4.1 `DashboardService`

| Method | Description |
|---|---|
| `CreateDashboardAsync(tenantId, name, description)` | Create empty dashboard |
| `GetDashboardAsync(dashboardId)` | Return dashboard + full folder tree |
| `DeleteDashboardAsync(dashboardId)` | Cascade delete |
| `ListDashboardsAsync(tenantId)` | All dashboards for tenant |
| `ShareDashboardAsync(dashboardId, targetTenantId)` | Cross-tenant sharing |

#### 3.4.2 `FolderEngineService`

Core intelligence — auto-generates folder trees from repository data.

| Method | Description |
|---|---|
| `GenerateFolderTreeAsync(dashboardId, repositoryId, rules)` | Build tree from rules |
| `AddFolderAsync(dashboardId, parentId?, name, type, filter?)` | Manual folder add |
| `MoveFolderAsync(folderId, newParentId)` | Reparent |
| `DeleteFolderAsync(folderId)` | Cascade delete children |
| `ResolveIssuesForFolderAsync(folderId)` | Apply filter rules to get matching issues |
| `RebuildTreeAsync(dashboardId)` | Full regeneration |

**Auto-generation algorithm:**

```
1. Root = Organization folder
2.   └── For each synced Repository → Repository folder
3.       └── For each Label → Label sub-folder (with filter: label == name)
4.       └── For each Milestone → Milestone sub-folder
5.       └── For each Status (open/closed) → Status sub-folder
6.       └── Optionally group by issue type heuristics (bug/feature/task)
```

Rules are configurable per dashboard:

| Rule Property | Type | Example |
|---|---|---|
| `GroupBy` | `FolderType[]` | `[Label, Milestone]` |
| `NestingOrder` | `FolderType[]` | `[Repository, Label, Status]` |
| `ExcludeLabels` | `string[]` | `["wontfix", "duplicate"]` |
| `MaxDepth` | `int` | `4` |

#### 3.4.3 DTOs

| DTO | Used In |
|---|---|
| `DashboardDto` | API response |
| `DashboardFolderDto` | Recursive tree node |
| `CreateDashboardRequest` | API input |
| `FolderRuleSetDto` | Rule configuration |
| `DashboardSummaryDto` | List view |

**Files to create:** ~10 files (services, DTOs, rule engine, mapper profiles)

---

### 3.5 Multi-Tenant Infrastructure

#### 3.5.1 Tenant Resolution

| Component | Description |
|---|---|
| `TenantResolverMiddleware` | Reads `X-Tenant-Id` header or JWT claim → sets `ITenantContext` |
| `ITenantContext` | Scoped service: `TenantId`, `TenantSlug` |
| `TenantContext` | Concrete implementation |

#### 3.5.2 EF Core Global Query Filters

- Every entity with `TenantId` gets `.HasQueryFilter(e => e.TenantId == tenantId)`
- `SaveChangesAsync` override auto-stamps `TenantId` on new entities

#### 3.5.3 Per-Tenant Caching

- Cache keys prefixed with `tenant:{tenantId}:`
- `ITenantCacheService` wraps `ICacheService` with auto-prefixing

**Files to create:** ~5 files (middleware, context, cache wrapper)

---

### 3.6 Security Module

Project: `GitInsight.Infrastructure/Security`

| Component | Description |
|---|---|
| `AesEncryptionService` | Implements `IEncryptionService`; AES-256-GCM |
| `WebhookSignatureValidator` | HMAC-SHA256 validation of GitHub webhook payloads |
| `RateLimitMiddleware` | Per-tenant rate limiting using sliding window |
| `AuditService` | Implements audit log writing for sensitive operations |

**Encryption details:**
- AES-256-GCM with unique IV per encryption
- Master key from `IConfiguration` (or Azure Key Vault / AWS KMS in production)
- Key rotation support: store key version with encrypted data

**Files to create:** ~6 files

---

### 3.7 ASP.NET Core API Layer

Project: `GitInsight.Api`

#### 3.7.1 Controllers

| Controller | Endpoints |
|---|---|
| `TenantsController` | `POST /api/tenants`, `GET /api/tenants/{id}` |
| `ConnectionsController` | `POST /api/connections`, `GET /api/connections`, `DELETE /api/connections/{id}` |
| `RepositoriesController` | `GET /api/repositories`, `GET /api/repositories/{id}`, `POST /api/repositories/{id}/sync` |
| `IssuesController` | `GET /api/repositories/{repoId}/issues`, `GET /api/issues/{id}` |
| `DashboardsController` | Full CRUD: `POST`, `GET`, `PUT`, `DELETE /api/dashboards/...` |
| `FoldersController` | `POST /api/dashboards/{id}/folders`, `PUT`, `DELETE`, `GET .../folders/{folderId}/issues` |
| `SyncController` | `POST /api/sync/trigger`, `GET /api/sync/jobs`, `GET /api/sync/jobs/{id}` |
| `AnalyticsController` | `GET /api/analytics/velocity`, `GET /api/analytics/health`, etc. |
| `WebhooksController` | `POST /api/webhooks/github` (webhook receiver) |
| `OAuthController` | `GET /api/oauth/github/authorize`, `GET /api/oauth/github/callback` |

#### 3.7.2 Middleware Pipeline

```
1. ExceptionHandlerMiddleware (global error → ProblemDetails)
2. TenantResolverMiddleware
3. RateLimitMiddleware
4. Authentication / Authorization
5. Request Logging (Serilog)
6. Controllers
```

#### 3.7.3 Dependency Injection Setup

`Program.cs` wires up:
- EF Core + PostgreSQL (`Npgsql.EntityFrameworkCore.PostgreSQL`)
- Redis (`StackExchange.Redis`) — optional
- GitHub clients (typed `HttpClient` with Polly policies)
- Application services
- Background workers
- Swagger / OpenAPI

**Files to create:** ~18 files (controllers, middleware, DI, Program.cs, appsettings)

---

### 3.8 Background Sync Workers

Project: `GitInsight.Infrastructure/BackgroundJobs`

#### 3.8.1 `SyncBackgroundService` (IHostedService)

Long-running worker that picks up `Pending` sync jobs from the database:

```
Loop:
  1. Query SyncJobs WHERE Status == Pending ORDER BY CreatedAt
  2. Mark job as Running
  3. Fetch repos → upsert
  4. Fetch issues/PRs (incremental via `since` param) → bulk upsert
  5. Fetch labels, milestones → upsert
  6. Fetch Projects v2 via GraphQL → upsert
  7. Mark job as Completed (or Failed + ErrorMessage)
  8. Update LastSyncAt on connection
```

#### 3.8.2 `IncrementalSyncStrategy`

- Uses `If-Modified-Since` / `since` parameter on issue list
- ETags for conditional requests
- Reduces API calls for large repos

#### 3.8.3 `WebhookSyncProcessor`

- Processes webhook payloads in background queue
- Prevents webhook handler from blocking

**Files to create:** ~6 files

---

## 4. Phase 2 — Advanced Analytics

Project: `GitInsight.Application/Services/Analytics`

### 4.1 Metrics Engine

| Metric | Calculation | Storage |
|---|---|---|
| **Velocity** | Issues closed per week/sprint | Materialized view or computed at query time |
| **Bug Density** | `bugs / total issues` per repo | Computed |
| **Cycle Time** | `ClosedAt - CreatedAt` average | Computed per time window |
| **Workload Distribution** | Issues per assignee | Aggregation query |
| **Project Health Score** | Weighted composite of above | Computed |

### 4.2 `AnalyticsService`

| Method | Description |
|---|---|
| `GetVelocityAsync(repoId, dateRange)` | Issues closed per interval |
| `GetBugDensityAsync(repoId)` | Bug ratio |
| `GetCycleTimeAsync(repoId, dateRange)` | Avg time to close |
| `GetWorkloadAsync(repoId)` | Per-assignee breakdown |
| `GetHealthScoreAsync(repoId)` | 0-100 composite score |
| `GetDashboardMetricsAsync(dashboardId)` | All metrics for a dashboard |

### 4.3 Performance Dashboard DTOs

| DTO | Fields |
|---|---|
| `VelocityDataPoint` | `Date`, `IssuesClosed`, `IssuesOpened` |
| `BugDensityDto` | `RepositoryName`, `BugCount`, `TotalCount`, `Ratio` |
| `CycleTimeDto` | `RepositoryName`, `AverageDays`, `MedianDays`, `P90Days` |
| `WorkloadDto` | `Assignee`, `OpenIssues`, `ClosedIssues` |
| `HealthScoreDto` | `Score`, `Components[]` |

### 4.4 Export Tools

| Format | Implementation |
|---|---|
| CSV | `CsvExportService` using CsvHelper |
| JSON | Native serialization |
| PDF | `PdfExportService` using QuestPDF or similar |

### 4.5 PostgreSQL Optimizations

- Materialized views for heavy aggregation queries
- Partial indexes on `State = 'Open'`
- Date-range partitioning on `Issue.CreatedAt` (if data exceeds millions)

**Files to create:** ~15 files

---

## 5. Phase 3 — Intelligence Layer

### 5.1 AI Insights Service

| Feature | Implementation |
|---|---|
| **Smart Prioritization** | Score issues by staleness, label weight, assignee load |
| **Anomaly Detection** | Flag repos with unusual spike in bugs or drop in velocity |
| **Predictive Planning** | Estimate completion dates based on historical velocity |
| **Auto-Labeling Suggestions** | NLP-based label suggestions from issue title/body |

### 5.2 Integration Options

| Approach | Package |
|---|---|
| Local ML | ML.NET for regression / classification |
| Cloud AI | Azure OpenAI / OpenAI API for NLP tasks |
| Hybrid | ML.NET for metrics + LLM for text analysis |

### 5.3 `IntelligenceService`

| Method | Description |
|---|---|
| `GetPriorityScoresAsync(repoId)` | Ranked issue list |
| `DetectAnomaliesAsync(tenantId, dateRange)` | Anomaly alerts |
| `PredictCompletionAsync(milestoneId)` | ETA prediction |
| `SuggestLabelsAsync(issueTitle, issueBody)` | Label recommendations |

**Files to create:** ~8 files

---

## 6. Testing Strategy

### 6.1 Unit Tests

| Project | What's Tested | Framework |
|---|---|---|
| `GitInsight.Domain.Tests` | Entity validation, value objects, enums | xUnit |
| `GitInsight.Application.Tests` | Service logic, folder-tree generation, analytics calculations | xUnit + Moq/NSubstitute |

### 6.2 Integration Tests

| Project | What's Tested | Tools |
|---|---|---|
| `GitInsight.Infrastructure.Tests` | EF Core repos against real PostgreSQL | xUnit + Testcontainers (PostgreSQL Docker) |
| `GitInsight.Api.Tests` | Full API pipeline | `WebApplicationFactory<Program>` + Testcontainers |

### 6.3 Coverage Goals

| Area | Target |
|---|---|
| Domain | ≥ 90% |
| Application Services | ≥ 85% |
| Infrastructure | ≥ 70% |
| API | ≥ 75% |

### 6.4 Test Naming Convention

```
MethodName_StateUnderTest_ExpectedBehavior
```

Example: `GenerateFolderTree_WithLabelGrouping_CreatesLabelSubFolders`

**Files to create:** ~30+ test files across all phases

---

## 7. NuGet Packages Required

### Core

| Package | Purpose |
|---|---|
| `Microsoft.EntityFrameworkCore` (10.x) | ORM |
| `Npgsql.EntityFrameworkCore.PostgreSQL` | PostgreSQL provider |
| `Microsoft.EntityFrameworkCore.Design` | Migrations tooling |

### GitHub

| Package | Purpose |
|---|---|
| `Octokit` | GitHub REST API client |
| `GraphQL.Client` | GitHub GraphQL API |
| `GraphQL.Client.Serializer.SystemTextJson` | Serialization |

### API

| Package | Purpose |
|---|---|
| `Swashbuckle.AspNetCore` | Swagger / OpenAPI docs |
| `Serilog.AspNetCore` | Structured logging |
| `Microsoft.AspNetCore.RateLimiting` | Built-in rate limiting |

### Resilience

| Package | Purpose |
|---|---|
| `Microsoft.Extensions.Http.Polly` | HTTP retry/circuit-breaker policies |

### Caching

| Package | Purpose |
|---|---|
| `StackExchange.Redis` | Redis client (optional) |
| `Microsoft.Extensions.Caching.StackExchangeRedis` | DI integration |

### Security

| Package | Purpose |
|---|---|
| `System.Security.Cryptography` | AES-GCM (built-in) |

### Testing

| Package | Purpose |
|---|---|
| `xunit` | Test framework |
| `xunit.runner.visualstudio` | VS runner |
| `Moq` or `NSubstitute` | Mocking |
| `FluentAssertions` | Readable assertions |
| `Testcontainers.PostgreSql` | Integration test DB |
| `Microsoft.AspNetCore.Mvc.Testing` | API integration tests |

### Analytics / Export (Phase 2)

| Package | Purpose |
|---|---|
| `CsvHelper` | CSV export |
| `QuestPDF` | PDF generation |

### Intelligence (Phase 3)

| Package | Purpose |
|---|---|
| `Microsoft.ML` | ML.NET |
| `Azure.AI.OpenAI` | Azure OpenAI (optional) |

---

## 8. Database Schema

```sql
-- Tenants
CREATE TABLE tenants (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(200) NOT NULL,
    slug            VARCHAR(100) NOT NULL UNIQUE,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- GitHub Connections
CREATE TABLE github_connections (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    auth_type       SMALLINT NOT NULL,                    -- 0=OAuth, 1=PAT
    encrypted_token TEXT NOT NULL,
    github_user_id  BIGINT NOT NULL,
    github_login    VARCHAR(100) NOT NULL,
    scopes          TEXT[],
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_sync_at    TIMESTAMPTZ
);
CREATE INDEX ix_github_connections_tenant ON github_connections(tenant_id);

-- Repositories
CREATE TABLE repositories (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    github_id       BIGINT NOT NULL,
    full_name       VARCHAR(300) NOT NULL,
    name            VARCHAR(200) NOT NULL,
    description     TEXT,
    is_private      BOOLEAN NOT NULL DEFAULT FALSE,
    default_branch  VARCHAR(100) DEFAULT 'main',
    star_count      INT NOT NULL DEFAULT 0,
    fork_count      INT NOT NULL DEFAULT 0,
    language        VARCHAR(50),
    last_sync_at    TIMESTAMPTZ
);
CREATE UNIQUE INDEX ix_repositories_tenant_github ON repositories(tenant_id, github_id);

-- Labels
CREATE TABLE labels (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    repository_id   UUID NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
    github_id       BIGINT NOT NULL,
    name            VARCHAR(100) NOT NULL,
    color           VARCHAR(10),
    description     TEXT
);
CREATE UNIQUE INDEX ix_labels_repo_github ON labels(repository_id, github_id);

-- Milestones
CREATE TABLE milestones (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    repository_id   UUID NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
    github_id       BIGINT NOT NULL,
    title           VARCHAR(200) NOT NULL,
    state           SMALLINT NOT NULL,                    -- 0=Open, 1=Closed
    due_on          TIMESTAMPTZ
);
CREATE UNIQUE INDEX ix_milestones_repo_github ON milestones(repository_id, github_id);

-- Issues
CREATE TABLE issues (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    repository_id   UUID NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
    github_id       BIGINT NOT NULL,
    number          INT NOT NULL,
    title           VARCHAR(500) NOT NULL,
    body            TEXT,
    state           SMALLINT NOT NULL,                    -- 0=Open, 1=Closed
    is_pull_request BOOLEAN NOT NULL DEFAULT FALSE,
    author_login    VARCHAR(100),
    assignee_logins JSONB DEFAULT '[]',
    milestone_id    UUID REFERENCES milestones(id),
    created_at      TIMESTAMPTZ NOT NULL,
    closed_at       TIMESTAMPTZ,
    updated_at      TIMESTAMPTZ NOT NULL
);
CREATE UNIQUE INDEX ix_issues_repo_github ON issues(repository_id, github_id);
CREATE INDEX ix_issues_state ON issues(state) WHERE state = 0;  -- partial index for open

-- Issue-Label join table
CREATE TABLE issue_labels (
    issue_id        UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    label_id        UUID NOT NULL REFERENCES labels(id) ON DELETE CASCADE,
    PRIMARY KEY (issue_id, label_id)
);

-- GitHub Projects v2
CREATE TABLE github_projects (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    repository_id   UUID REFERENCES repositories(id),
    github_node_id  VARCHAR(100) NOT NULL,
    title           VARCHAR(300) NOT NULL,
    description     TEXT,
    status          VARCHAR(50)
);
CREATE INDEX ix_github_projects_tenant ON github_projects(tenant_id);

-- Dashboards
CREATE TABLE dashboards (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    name            VARCHAR(200) NOT NULL,
    description     TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_dashboards_tenant ON dashboards(tenant_id);

-- Dashboard Folders (self-referencing tree)
CREATE TABLE dashboard_folders (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dashboard_id    UUID NOT NULL REFERENCES dashboards(id) ON DELETE CASCADE,
    parent_folder_id UUID REFERENCES dashboard_folders(id),
    name            VARCHAR(200) NOT NULL,
    folder_type     SMALLINT NOT NULL,
    sort_order      INT NOT NULL DEFAULT 0,
    filter_field    VARCHAR(50),
    filter_operator SMALLINT,
    filter_value    TEXT
);
CREATE INDEX ix_folders_dashboard ON dashboard_folders(dashboard_id);
CREATE INDEX ix_folders_parent ON dashboard_folders(parent_folder_id);

-- Folder-Issue assignments
CREATE TABLE folder_issues (
    folder_id       UUID NOT NULL REFERENCES dashboard_folders(id) ON DELETE CASCADE,
    issue_id        UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    PRIMARY KEY (folder_id, issue_id)
);

-- Sync Jobs
CREATE TABLE sync_jobs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    connection_id   UUID NOT NULL REFERENCES github_connections(id),
    status          SMALLINT NOT NULL DEFAULT 0,          -- 0=Pending
    started_at      TIMESTAMPTZ,
    completed_at    TIMESTAMPTZ,
    items_synced    INT NOT NULL DEFAULT 0,
    error_message   TEXT
);
CREATE INDEX ix_sync_jobs_tenant_status ON sync_jobs(tenant_id, status);

-- Audit Log
CREATE TABLE audit_log (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    action          VARCHAR(100) NOT NULL,
    entity_type     VARCHAR(100) NOT NULL,
    entity_id       UUID NOT NULL,
    performed_by    VARCHAR(200) NOT NULL,
    timestamp       TIMESTAMPTZ NOT NULL DEFAULT now(),
    details         JSONB
);
CREATE INDEX ix_audit_log_tenant_time ON audit_log(tenant_id, timestamp DESC);
```

---

## 9. API Endpoint Inventory

### Tenants
| Method | Route | Description |
|---|---|---|
| `POST` | `/api/tenants` | Create tenant |
| `GET` | `/api/tenants/{id}` | Get tenant |
| `PUT` | `/api/tenants/{id}` | Update tenant |
| `DELETE` | `/api/tenants/{id}` | Deactivate tenant |

### Connections
| Method | Route | Description |
|---|---|---|
| `POST` | `/api/connections` | Register GitHub connection |
| `GET` | `/api/connections` | List connections |
| `DELETE` | `/api/connections/{id}` | Remove connection |
| `GET` | `/api/connections/{id}/status` | Connection health check |

### OAuth
| Method | Route | Description |
|---|---|---|
| `GET` | `/api/oauth/github/authorize` | Redirect to GitHub OAuth |
| `GET` | `/api/oauth/github/callback` | Handle OAuth callback |

### Repositories
| Method | Route | Description |
|---|---|---|
| `GET` | `/api/repositories` | List synced repositories |
| `GET` | `/api/repositories/{id}` | Get repository detail |
| `POST` | `/api/repositories/{id}/sync` | Trigger repo sync |

### Issues
| Method | Route | Description |
|---|---|---|
| `GET` | `/api/repositories/{repoId}/issues` | List issues (paged, filtered) |
| `GET` | `/api/issues/{id}` | Get issue detail |

### Dashboards
| Method | Route | Description |
|---|---|---|
| `POST` | `/api/dashboards` | Create dashboard |
| `GET` | `/api/dashboards` | List dashboards |
| `GET` | `/api/dashboards/{id}` | Get dashboard + tree |
| `PUT` | `/api/dashboards/{id}` | Update dashboard |
| `DELETE` | `/api/dashboards/{id}` | Delete dashboard |
| `POST` | `/api/dashboards/{id}/generate` | Auto-generate folder tree |

### Folders
| Method | Route | Description |
|---|---|---|
| `POST` | `/api/dashboards/{id}/folders` | Add folder |
| `PUT` | `/api/folders/{folderId}` | Update folder |
| `DELETE` | `/api/folders/{folderId}` | Delete folder + children |
| `PUT` | `/api/folders/{folderId}/move` | Reparent folder |
| `GET` | `/api/folders/{folderId}/issues` | Get issues in folder |

### Sync
| Method | Route | Description |
|---|---|---|
| `POST` | `/api/sync/trigger` | Trigger full sync |
| `GET` | `/api/sync/jobs` | List sync jobs |
| `GET` | `/api/sync/jobs/{id}` | Sync job detail |
| `POST` | `/api/sync/jobs/{id}/cancel` | Cancel running job |

### Analytics (Phase 2)
| Method | Route | Description |
|---|---|---|
| `GET` | `/api/analytics/velocity` | Velocity chart data |
| `GET` | `/api/analytics/bug-density` | Bug density |
| `GET` | `/api/analytics/cycle-time` | Cycle time stats |
| `GET` | `/api/analytics/workload` | Per-assignee workload |
| `GET` | `/api/analytics/health` | Health score |
| `GET` | `/api/analytics/export/{format}` | Export (csv, json, pdf) |

### Webhooks
| Method | Route | Description |
|---|---|---|
| `POST` | `/api/webhooks/github` | Receive GitHub webhook events |

### Intelligence (Phase 3)
| Method | Route | Description |
|---|---|---|
| `GET` | `/api/intelligence/priorities/{repoId}` | Smart priority ranking |
| `GET` | `/api/intelligence/anomalies` | Anomaly alerts |
| `GET` | `/api/intelligence/predict/{milestoneId}` | Completion prediction |
| `POST` | `/api/intelligence/suggest-labels` | Label suggestions |

---

## 10. Configuration & Settings

### `appsettings.json`

```json
{
  "ConnectionStrings": {
    "PostgreSQL": "Host=localhost;Port=5432;Database=gitinsight;Username=postgres;Password=***",
    "Redis": "localhost:6379"
  },
  "GitHub": {
    "OAuth": {
      "ClientId": "",
      "ClientSecret": "",
      "CallbackUrl": "https://localhost:5001/api/oauth/github/callback"
    },
    "WebhookSecret": "",
    "ApiBaseUrl": "https://api.github.com",
    "GraphQLUrl": "https://api.github.com/graphql",
    "MaxRetries": 3,
    "RetryDelayMs": 1000
  },
  "Encryption": {
    "MasterKey": "",
    "Algorithm": "AES-256-GCM"
  },
  "Sync": {
    "PollingIntervalSeconds": 60,
    "MaxConcurrentJobs": 3,
    "IncrementalSyncEnabled": true
  },
  "RateLimiting": {
    "PermitLimit": 100,
    "WindowSeconds": 60
  },
  "Tenancy": {
    "ResolveFrom": "Header",
    "HeaderName": "X-Tenant-Id"
  },
  "Serilog": {
    "MinimumLevel": "Information",
    "WriteTo": [
      { "Name": "Console" },
      { "Name": "PostgreSQL" }
    ]
  }
}
```

---

## 11. Milestone Timeline

| Milestone | Scope | Estimated Effort | Depends On |
|---|---|---|---|
| **M1: Solution Scaffold** | Create projects, references, NuGet packages, `.editorconfig` | 1 day | — |
| **M2: Domain Models** | All entities, enums, value objects, interfaces | 2 days | M1 |
| **M3: Database Layer** | DbContext, configurations, repositories, initial migration | 3 days | M2 |
| **M4: GitHub REST Client** | REST API wrapper + Polly policies | 2 days | M2 |
| **M5: GitHub GraphQL Client** | Projects v2 queries | 1 day | M4 |
| **M6: Security Module** | AES encryption, webhook validation | 1 day | M2 |
| **M7: Multi-Tenant Infra** | Middleware, query filters, scoped context | 1 day | M3 |
| **M8: Background Sync** | SyncBackgroundService, incremental strategy | 3 days | M3, M4, M5 |
| **M9: Dashboard & Folder Engine** | Services, auto-generation, rule engine | 3 days | M3 |
| **M10: API Controllers** | All Phase 1 endpoints | 3 days | M7, M8, M9 |
| **M11: Webhook Handler** | Receive + process GitHub events | 2 days | M6, M10 |
| **M12: Unit Tests** | Domain + Application tests | 2 days | M9, M10 |
| **M13: Integration Tests** | EF + API tests with Testcontainers | 3 days | M10 |
| **M14: Analytics Engine** | Metrics, computations, materialized views | 4 days | M3 |
| **M15: Export Tools** | CSV, JSON, PDF export | 2 days | M14 |
| **M16: Intelligence Layer** | ML.NET + AI features | 5 days | M14 |

**Total estimated effort: ~38 developer-days**

```
Week 1:  M1 → M2 → M3 (scaffold + domain + data)
Week 2:  M4 → M5 → M6 → M7 (GitHub clients + security + tenancy)
Week 3:  M8 → M9 (sync + dashboard engine)
Week 4:  M10 → M11 (API + webhooks)
Week 5:  M12 → M13 (testing)
Week 6:  M14 → M15 (analytics + export)
Week 7:  M16 (intelligence)
Week 8:  Polish, documentation, performance tuning
```

---

## 12. Conventions & Coding Standards

| Area | Convention |
|---|---|
| **Naming** | PascalCase for public members, `_camelCase` for private fields |
| **Async** | All I/O methods end in `Async`, return `Task<T>` |
| **Nullable** | `<Nullable>enable</Nullable>` — no null warnings |
| **Records** | Use `record` for DTOs, `class` for entities |
| **DI** | Constructor injection only; no service locator |
| **Logging** | Structured logging via `ILogger<T>` with Serilog |
| **Error Handling** | Domain exceptions → `ProblemDetails` via middleware |
| **Versioning** | API versioned via URL prefix `/api/v1/...` when needed |
| **Git** | Conventional Commits (`feat:`, `fix:`, `chore:`) |
| **Branching** | `main` → `develop` → `feature/*` |

---

## Summary of Files to Create

| Layer | Approximate File Count |
|---|---|
| Domain (entities, enums, interfaces) | ~25 |
| Infrastructure (data, GitHub, security, jobs) | ~45 |
| Application (services, DTOs, validators) | ~25 |
| API (controllers, middleware, config) | ~18 |
| Tests | ~30+ |
| Config / Misc | ~5 |
| **Total** | **~150+ files** |

---

*This plan serves as the blueprint for the complete GitInsight implementation. Each milestone should be tackled sequentially, with code reviews and test validation at each checkpoint.*
