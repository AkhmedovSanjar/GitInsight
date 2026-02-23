import { apiRequest } from "@/services/api/client";
import type {
  BugDensityDto,
  ConnectionDto,
  CycleTimeDto,
  DashboardSummaryDto,
  HealthScoreDto,
  IssueDto,
  LoginResponse,
  PendingUserDto,
  RepositoryDto,
  SyncJobDto,
  VelocityDataPoint,
  WorkloadDto,
} from "@/services/api/types";

export const gitInsightApi = {
  listDashboards: () => apiRequest<DashboardSummaryDto[]>("/api/dashboards"),
  createDashboard: (name: string, description?: string) =>
    apiRequest<DashboardSummaryDto>("/api/dashboards", {
      method: "POST",
      body: { name, description: description ?? null },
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
  activatePendingUser: (id: string) =>
    apiRequest<{ message: string; userId: string; role: string }>(`/api/admin/pending-users/${id}/activate`, {
      method: "POST",
    }),
};
