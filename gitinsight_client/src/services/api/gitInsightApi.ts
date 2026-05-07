import { apiRequest } from "@/services/api/client";
import type {
  BugDensityDto,
  AdminUserDto,
  ConnectionDto,
  CreateCycleRequest,
  CreateTeamRequest,
  CycleDto,
  CycleInsightsDto,
  CycleInsightsQueryParams,
  CycleTimeDto,
  DashboardDto,
  DashboardDynamicMetricsDto,
  DashboardIssuesDto,
  DashboardSummaryDto,
  DeliveryMetricsDto,
  DeliveryMetricsQueryParams,
  HealthScoreDto,
  IssueClassificationSettingsDto,
  IssueDto,
  LabelDto,
  LoginResponse,
  PendingUserDto,
  ProjectDto,
  RepositoryDto,
  SyncJobDto,
  CommitProgressDataPoint,
  VelocityDataPoint,
  WorkloadDto,
  SearchResultItem,
  SubDashboardDto,
  PriorityScoreDto,
  AnomalyAlertDto,
  LabelSuggestionDto,
  AuditLogEntryDto,
  TeamDto,
  TeamMembershipDto,
  UpdateCycleRequest,
  UpdateIssueClassificationSettingsRequest,
  UpdateOrganizationScopeRequest,
  UpdateTeamRequest,
  OrganizationScopeDto,
} from "@/services/api/types";

export const gitInsightApi = {
  listSubDashboards: () => apiRequest<SubDashboardDto[]>("/api/subdashboards"),
  createSubDashboard: (payload: { name: string }) =>
    apiRequest<SubDashboardDto>("/api/subdashboards", {
      method: "POST",
      body: payload,
    }),
  updateSubDashboard: (subDashboardId: string, payload: { name: string }) =>
    apiRequest<SubDashboardDto>(`/api/subdashboards/${subDashboardId}`, {
      method: "PUT",
      body: payload,
    }),
  deleteSubDashboard: (subDashboardId: string) =>
    apiRequest<void>(`/api/subdashboards/${subDashboardId}`, {
      method: "DELETE",
    }),
  reorderSubDashboards: (orderedIds: string[]) =>
    apiRequest<SubDashboardDto[]>("/api/subdashboards/reorder", {
      method: "PUT",
      body: { orderedIds },
    }),
  listDashboards: (subDashboardId?: string) => apiRequest<DashboardSummaryDto[]>("/api/dashboards", {
    query: { subDashboardId },
  }),
  createDashboard: (payload: {
    subDashboardId?: string;
    name: string;
    description?: string;
    dashboardType: string;
    chartType: string;
    issueType: string;
    labelFilterMode: string;
    labelIds: string[];
    showContributors: boolean;
    repositoryIds: string[];
    projectIds: string[];
    issueMetricKey?: string;
    issueMetricDisplayMode?: string;
  }) =>
    apiRequest<DashboardDto>("/api/dashboards", {
      method: "POST",
      body: {
        subDashboardId: payload.subDashboardId ?? null,
        name: payload.name,
        description: payload.description ?? null,
        dashboardType: payload.dashboardType,
        chartType: payload.chartType,
        issueType: payload.issueType,
        labelFilterMode: payload.labelFilterMode,
        labelIds: payload.labelIds,
        showContributors: payload.showContributors,
        repositoryIds: payload.repositoryIds,
        projectIds: payload.projectIds,
        issueMetricKey: payload.issueMetricKey ?? null,
        issueMetricDisplayMode: payload.issueMetricDisplayMode ?? null,
      },
    }),
  getDashboardById: (dashboardId: string) =>
    apiRequest<DashboardDto>(`/api/dashboards/${dashboardId}`),
  updateDashboard: (dashboardId: string, payload: {
    subDashboardId?: string;
    name: string;
    description?: string;
    dashboardType: string;
    chartType: string;
    issueType: string;
    labelFilterMode: string;
    labelIds: string[];
    showContributors: boolean;
    repositoryIds: string[];
    projectIds: string[];
    issueMetricKey?: string;
    issueMetricDisplayMode?: string;
  }) =>
    apiRequest<DashboardDto>(`/api/dashboards/${dashboardId}`, {
      method: "PUT",
      body: {
        subDashboardId: payload.subDashboardId ?? null,
        name: payload.name,
        description: payload.description ?? null,
        dashboardType: payload.dashboardType,
        chartType: payload.chartType,
        issueType: payload.issueType,
        labelFilterMode: payload.labelFilterMode,
        labelIds: payload.labelIds,
        showContributors: payload.showContributors,
        repositoryIds: payload.repositoryIds,
        projectIds: payload.projectIds,
        issueMetricKey: payload.issueMetricKey ?? null,
        issueMetricDisplayMode: payload.issueMetricDisplayMode ?? null,
      },
    }),
  deleteDashboard: (dashboardId: string) =>
    apiRequest<void>(`/api/dashboards/${dashboardId}`, {
      method: "DELETE",
    }),
  getDashboardMetrics: (dashboardId: string, from?: string, to?: string) =>
    apiRequest<DashboardDynamicMetricsDto>(`/api/dashboards/${dashboardId}/metrics`, {
      query: { from, to },
    }),
  getDashboardIssues: (
    dashboardId: string,
    mode = "configured",
    labelId?: string,
    skip = 0,
    take = 50,
    from?: string,
    to?: string,
    issueMetricKey?: string,
  ) =>
    apiRequest<DashboardIssuesDto>(`/api/dashboards/${dashboardId}/issues`, {
      query: { mode, labelId, skip, take, from, to, issueMetricKey },
    }),
  listLabels: (repositoryIds?: string[], search?: string) =>
    apiRequest<LabelDto[]>("/api/labels", {
      query: {
        repositoryIds: repositoryIds && repositoryIds.length > 0 ? repositoryIds.join(",") : undefined,
        search,
      },
    }),

  register: (payload: { companyName: string; companySlug: string; username: string; password: string }) =>
    apiRequest<{ message: string; userId: string; tenantId: string }>("/api/auth/register", {
      method: "POST",
      body: payload,
    }),
  login: (payload: { username: string; password: string }) =>
    apiRequest<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: payload,
    }),

  listRepositories: () => apiRequest<RepositoryDto[]>("/api/repositories"),
  listProjects: () => apiRequest<ProjectDto[]>("/api/projects"),
  listRepositoryIssues: (repoId: string, skip = 0, take = 200) =>
    apiRequest<IssueDto[]>(`/api/repositories/${repoId}/issues`, { query: { skip, take } }),
  getIssue: (issueId: string) => apiRequest<IssueDto>(`/api/issues/${issueId}`),

  listConnections: () => apiRequest<ConnectionDto[]>("/api/connections"),
  createConnection: (payload: { token: string; authType?: string; gitHubLogin?: string }) =>
    apiRequest<ConnectionDto>("/api/connections", {
      method: "POST",
      body: {
        authType: payload.authType ?? "PersonalAccessToken",
        token: payload.token,
        gitHubUserId: null,
        gitHubLogin: payload.gitHubLogin ?? null,
        scopes: ["repo", "read:user"],
      },
    }),
  deactivateConnection: (id: string) =>
    apiRequest<{ message: string; connectionId: string; cancelledJobs: number }>(`/api/connections/${id}/deactivate`, {
      method: "POST",
    }),

  listSyncJobs: () => apiRequest<SyncJobDto[]>("/api/sync/jobs"),
  triggerSync: (connectionId: string) =>
    apiRequest<SyncJobDto>("/api/sync/trigger", {
      method: "POST",
      body: { connectionId },
    }),
  cancelSyncJob: (jobId: string) =>
    apiRequest<void>(`/api/sync/jobs/${jobId}/cancel`, {
      method: "POST",
    }),

  getVelocity: (repositoryId: string, from: string, to: string) =>
    apiRequest<VelocityDataPoint[]>("/api/analytics/velocity", {
      query: { repositoryId, from, to },
    }),
  getCommitsProgress: (repositoryId: string, from: string, to: string) =>
    apiRequest<CommitProgressDataPoint[]>("/api/analytics/commits-progress", {
      query: { repositoryId, from, to },
    }),
  getLinesAddedProgress: (repositoryId: string, from: string, to: string) =>
    apiRequest<CommitProgressDataPoint[]>("/api/analytics/lines-added-progress", {
      query: { repositoryId, from, to },
    }),
  getBugDensity: (repositoryId: string) =>
    apiRequest<BugDensityDto>("/api/analytics/bug-density", {
      query: { repositoryId },
    }),
  getCycleTime: (repositoryId: string, from: string, to: string) =>
    apiRequest<CycleTimeDto>("/api/analytics/cycle-time", {
      query: { repositoryId, from, to },
    }),
  getWorkload: (repositoryId: string) =>
    apiRequest<WorkloadDto[]>("/api/analytics/workload", {
      query: { repositoryId },
    }),
  getHealth: (repositoryId: string) =>
    apiRequest<HealthScoreDto>("/api/analytics/health", {
      query: { repositoryId },
    }),

  exportAnalytics: (format: "csv" | "json" | "pdf", repositoryId: string, from: string, to: string) =>
    apiRequest<Blob>(`/api/analytics/export/${format}`, {
      query: { repositoryId, from, to },
      responseType: "blob",
    }),

  listPendingUsers: () => apiRequest<PendingUserDto[]>("/api/admin/pending-users"),
  listAdminUsers: () => apiRequest<AdminUserDto[]>("/api/admin/users"),
  activatePendingUser: (id: string) =>
    apiRequest<{ message: string; userId: string; role: string }>(`/api/admin/pending-users/${id}/activate`, {
      method: "POST",
    }),
  deactivateUser: (id: string) =>
    apiRequest<{ message: string; userId: string }>(`/api/admin/users/${id}/deactivate`, {
      method: "POST",
    }),
  deleteUserWithData: (id: string) =>
    apiRequest<{ message: string; userId: string; tenantId: string }>(`/api/admin/users/${id}`, {
      method: "DELETE",
    }),

  search: (q: string, limit = 20) =>
    apiRequest<SearchResultItem[]>("/api/search", { query: { q, limit } }),

  getPriorityScores: (repositoryId: string) =>
    apiRequest<PriorityScoreDto[]>(`/api/intelligence/priorities/${repositoryId}`),
  getAnomalies: (from: string, to: string, params?: { repositoryIds?: string[]; projectIds?: string[] }) =>
    apiRequest<AnomalyAlertDto[]>("/api/intelligence/anomalies", {
      query: {
        from,
        to,
        repositoryIds: params?.repositoryIds?.join(","),
        projectIds: params?.projectIds?.join(","),
      },
    }),
  suggestLabels: (issueTitle: string, issueBody: string) =>
    apiRequest<LabelSuggestionDto[]>("/api/intelligence/suggest-labels", {
      method: "POST",
      body: { issueTitle, issueBody },
    }),

  listActivity: (skip = 0, take = 50) =>
    apiRequest<AuditLogEntryDto[]>("/api/activity", { query: { skip, take } }),

  getDeliveryMetrics: (params: DeliveryMetricsQueryParams = {}) =>
    apiRequest<DeliveryMetricsDto>("/api/delivery/metrics", {
      query: {
        period: params.period,
        cycleId: params.cycleId,
        from: params.from,
        to: params.to,
        repos: params.repos,
        teams: params.teams,
      },
    }),

  getCycleInsights: (params: CycleInsightsQueryParams = {}) =>
    apiRequest<CycleInsightsDto>("/api/cycle-insights", {
      query: {
        cycleId: params.cycleId,
        compareCount: params.compareCount,
        flow: params.flow,
        flowFrom: params.flowFrom,
        flowTo: params.flowTo,
        repos: params.repos,
        teams: params.teams,
      },
    }),

  listCycles: () => apiRequest<CycleDto[]>("/api/cycles"),
  getCurrentCycle: () => apiRequest<CycleDto | null>("/api/cycles/current"),
  createCycle: (payload: CreateCycleRequest) =>
    apiRequest<CycleDto>("/api/cycles", { method: "POST", body: payload }),
  updateCycle: (cycleId: string, payload: UpdateCycleRequest) =>
    apiRequest<CycleDto>(`/api/cycles/${cycleId}`, { method: "PUT", body: payload }),
  deleteCycle: (cycleId: string) =>
    apiRequest<void>(`/api/cycles/${cycleId}`, { method: "DELETE" }),

  listTeams: () => apiRequest<TeamDto[]>("/api/teams"),
  createTeam: (payload: CreateTeamRequest) =>
    apiRequest<TeamDto>("/api/teams", { method: "POST", body: payload }),
  updateTeam: (teamId: string, payload: UpdateTeamRequest) =>
    apiRequest<TeamDto>(`/api/teams/${teamId}`, { method: "PUT", body: payload }),
  deleteTeam: (teamId: string) =>
    apiRequest<void>(`/api/teams/${teamId}`, { method: "DELETE" }),

  listTeamMemberships: (teamId: string, cycleId: string) =>
    apiRequest<TeamMembershipDto[]>(`/api/teams/${teamId}/memberships`, {
      query: { cycleId },
    }),
  replaceTeamMemberships: (teamId: string, cycleId: string, gitHubLogins: string[]) =>
    apiRequest<TeamMembershipDto[]>(`/api/teams/${teamId}/memberships`, {
      method: "PUT",
      query: { cycleId },
      body: { gitHubLogins },
    }),

  getClassificationSettings: () =>
    apiRequest<IssueClassificationSettingsDto>("/api/settings/classification"),
  updateClassificationSettings: (payload: UpdateIssueClassificationSettingsRequest) =>
    apiRequest<IssueClassificationSettingsDto>("/api/settings/classification", {
      method: "PUT",
      body: payload,
    }),

  getOrganizationScope: () =>
    apiRequest<OrganizationScopeDto>("/api/settings/organizations"),
  updateOrganizationScope: (payload: UpdateOrganizationScopeRequest) =>
    apiRequest<OrganizationScopeDto>("/api/settings/organizations", {
      method: "PUT",
      body: payload,
    }),
  listAvailableOrganizations: () =>
    apiRequest<string[]>("/api/settings/organizations/available"),
};
