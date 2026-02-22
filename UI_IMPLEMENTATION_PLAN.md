# GitInsight React UI Implementation Plan

> Version: 1.0  
> Date: 2026-02-22  
> Status: Draft  
> Target: Advanced, production-grade React frontend for GitInsight

---

## 1. Product Goals

Build a modern React UI that turns GitHub project data into actionable views for engineering teams.

Primary goals:
- Fast onboarding: connect GitHub and see useful data quickly.
- Operational clarity: dashboards, folders, sync health, and work tracking in one place.
- Scalable UX: support many repos/issues without clutter.
- Multi-tenant UX: clear tenant context and isolation.
- Analyst-ready outputs: charts, metrics, and export flows.

---

## 2. UI Principles

- Information hierarchy first: important signals visible above fold.
- Progressive disclosure: advanced controls hidden until needed.
- Strong context: always show active tenant, dashboard, repo, and filters.
- Fast interactions: optimistic updates where safe; background refresh for heavy operations.
- Consistent patterns: shared layout, table/filter paradigms, reusable panels and drawers.

---

## 3. Technical Frontend Architecture

### 3.1 Stack

- React 19 + TypeScript
- Vite
- Routing: React Router
- Data fetching/cache: TanStack Query
- State (global UI): Zustand
- Forms: React Hook Form + Zod
- UI primitives: Radix UI
- Styling: Tailwind CSS + design tokens (CSS variables)
- Charts: Recharts (or ECharts if larger datasets)
- Table/grid: TanStack Table
- Auth/session: JWT/OAuth callback handling
- Testing: Vitest + Testing Library + Playwright

### 3.2 Folder Structure

```txt
ui/
  src/
    app/
      routes/
      providers/
      layout/
    pages/
      auth/
      onboarding/
      dashboards/
      repositories/
      issues/
      analytics/
      sync/
      settings/
    features/
      tenant/
      connections/
      dashboard-tree/
      issue-explorer/
      analytics/
      webhooks/
    components/
      ui/
      data-display/
      feedback/
    services/
      api/
      mappers/
      validators/
    store/
    hooks/
    styles/
```

### 3.3 API Integration Strategy

- Central typed API client generated from OpenAPI when available.
- Query keys per domain (`tenants`, `dashboards`, `repositories`, `issues`, `syncJobs`, `analytics`).
- Mutation strategy:
  - Optimistic for local UI actions (rename folder, reorder tree).
  - Non-optimistic for external consistency actions (sync trigger, OAuth link).
- Polling / real-time:
  - Poll sync jobs and webhook statuses.
  - Optional SSE/WebSocket for live status updates in later iteration.

---

## 4. Information Architecture (Pages)

## 4.1 Top-level Navigation

- Overview
- Dashboards
- Repositories
- Issues
- Analytics
- Sync
- Settings

Persistent controls:
- Tenant switcher
- Global search (repo/issue/dashboard)
- Notifications panel
- User/account menu

## 4.2 Page Inventory

### 1. Auth & Access

- `/login`
- `/oauth/callback`
- `/unauthorized`

### 2. Onboarding

- `/welcome`
- `/onboarding/tenant`
- `/onboarding/connect-github`
- `/onboarding/first-dashboard`

### 3. Overview

- `/`
- KPI cards: open issues, cycle time, bug density, sync health
- Recent sync activity
- Alerts/anomalies strip
- Quick actions: trigger sync, create dashboard, connect repo

### 4. Dashboards

- `/dashboards`
- `/dashboards/:dashboardId`
- `/dashboards/:dashboardId/edit`

Dashboard detail includes:
- Folder tree panel (left)
- Issue list/board panel (center)
- Insights/filter panel (right)
- Tree generation wizard
- Folder CRUD + drag-and-drop reparenting

### 5. Repositories

- `/repositories`
- `/repositories/:repoId`

Repo detail includes:
- metadata, labels, milestones, projects
- issue trend sparkline
- sync controls and last sync diagnostics

### 6. Issues

- `/issues`
- `/issues/:issueId`

Issues page includes:
- advanced filters (state, label, milestone, assignee, date range)
- saved views
- bulk actions (future-ready)

### 7. Analytics

- `/analytics`
- `/analytics/repository/:repoId`
- `/analytics/dashboard/:dashboardId`

Includes:
- velocity chart
- bug density
- cycle time distribution
- workload heatmap
- health score breakdown
- export controls: CSV, JSON, PDF

### 8. Sync & Webhooks

- `/sync/jobs`
- `/sync/jobs/:jobId`
- `/webhooks`

Includes:
- job timeline
- per-job logs/errors
- webhook event stream and status

### 9. Settings

- `/settings/general`
- `/settings/tenants`
- `/settings/connections`
- `/settings/security`
- `/settings/audit`

---

## 5. Core Functional Modules

### 5.1 Tenant Module

- tenant switcher in header
- tenant-aware URL/query cache invalidation
- tenant bootstrap checks on app load

### 5.2 Connection Module

- connect GitHub via OAuth/PAT
- connection health/status badges
- remove/reconnect workflows

### 5.3 Dashboard Tree Module

- recursive folder tree rendering
- keyboard navigation + drag-and-drop
- contextual actions: add/move/delete folder
- rule-driven auto-generation modal

### 5.4 Issue Explorer Module

- high-performance table with virtualized rows
- filter chips + query builder
- quick issue preview drawer

### 5.5 Analytics Module

- composable chart widgets
- date range presets
- compare periods (current vs previous)
- export pipeline integration

### 5.6 Sync Monitoring Module

- live job status board
- retry/cancel actions
- webhook processing visibility

---

## 6. UX Flows

### 6.1 First-time User Flow

1. Login
2. Create/select tenant
3. Connect GitHub
4. Trigger initial sync
5. Create dashboard
6. Auto-generate folder tree
7. Inspect analytics

### 6.2 Daily Operator Flow

1. Open Overview
2. Check sync/webhook alerts
3. Enter dashboard for active project
4. Filter issues and monitor status buckets
5. Review analytics and export report

### 6.3 Admin Flow

1. Manage tenant settings
2. Audit connection/token status
3. Inspect sync failures and logs
4. Review audit trail

---

## 7. Design System Plan

### 7.1 Foundations

- Typography scale and tokenized spacing
- Semantic color tokens (success/warn/error/info)
- Surface/elevation system
- Consistent iconography set

### 7.2 Reusable Components

- `AppShell`, `PageHeader`, `SectionCard`
- `DataTable`, `FilterBar`, `EmptyState`
- `MetricCard`, `StatusBadge`, `TrendBadge`
- `TreeView`, `SplitPane`, `ResizablePanel`
- `CommandPalette`, `ConfirmDialog`, `Toast`

### 7.3 Accessibility

- WCAG AA contrast
- keyboard-first navigation for tables/tree/dialogs
- aria labeling for charts and controls
- reduced-motion support

---

## 8. Performance Strategy

- route-level code splitting
- lazy load heavy chart modules
- virtualized tables for large issue lists
- server pagination + cursor support
- query deduplication and background refresh
- avoid rerenders via memoized selectors and stable keys

---

## 9. Error Handling and Observability

- Global API error boundary with actionable messages
- Form-level validation and inline remediation
- Correlate UI errors with backend request IDs
- Frontend telemetry (page load, API latency, failure rates)

---

## 10. Security Requirements

- Secure token handling (never persist secrets in localStorage)
- CSRF-safe OAuth callback handling
- tenant guard checks on every route/action
- role-based UI gating for admin actions

---

## 11. Milestone Delivery Plan

## M1. Frontend Scaffold (2-3 days)
- React app bootstrap, routing, app shell, auth guard
- Theme tokens and base components

## M2. Core Data Views (4-5 days)
- Repositories, Issues, Sync Jobs pages
- Query/mutation patterns + error handling

## M3. Dashboard Tree UX (4-6 days)
- Dashboard list/detail/edit
- Folder CRUD + tree interactions

## M4. Analytics Experience (4-5 days)
- Metrics pages, charts, dashboard analytics
- Export UI (csv/json/pdf)

## M5. Webhooks & Operations (2-3 days)
- Webhook event stream page
- Better sync diagnostics UI

## M6. Hardening (3-4 days)
- accessibility, performance tuning, e2e tests
- production polish and docs

Estimated total: 19-26 frontend developer days.

---

## 12. Testing Strategy (Frontend)

- Unit: hooks, formatters, utility mappers
- Component: filter bar, tree interactions, metrics cards
- Integration: page-level data flows with mocked API
- E2E: onboarding, dashboard operations, analytics export

Minimum quality gates:
- 0 type errors
- 0 critical accessibility violations
- passing smoke e2e for main flows

---

## 13. API Dependencies Checklist

UI requires stable backend contracts for:
- tenant context resolution
- dashboard/folder CRUD and issue resolution
- sync trigger/job status/job detail
- webhook status/event feeds
- analytics metrics + export endpoints

---