import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { gitInsightApi } from "@/services/api/gitInsightApi";
import type {
  CreateCycleRequest,
  CreateTeamRequest,
  CycleDto,
  CycleInsightsQueryParams,
  DeliveryMetricsQueryParams,
  SubDashboardDto,
  TeamDto,
  UpdateCycleRequest,
  UpdateIssueClassificationSettingsRequest,
  UpdateOrganizationScopeRequest,
  UpdateTeamRequest,
} from "@/services/api/types";
import { useAuthStore } from "@/store/useAuthStore";
import { useAppConfigStore } from "@/store/useAppConfigStore";

function useDataScopeKey() {
  const tenantId = useAppConfigStore((s) => s.tenantId);
  const apiBaseUrl = useAppConfigStore((s) => s.apiBaseUrl);
  const authTenantId = useAuthStore((s) => s.tenantId);
  const isPlatformAdmin = useAuthStore((s) => s.isPlatformAdmin);

  return [apiBaseUrl, tenantId, authTenantId, isPlatformAdmin] as const;
}

function sortSubDashboards(items: SubDashboardDto[]) {
  return [...items].sort((left, right) => {
    if (left.isSystemDefault !== right.isSystemDefault) {
      return left.isSystemDefault ? -1 : 1;
    }

    if (left.sortOrder !== right.sortOrder) {
      return left.sortOrder - right.sortOrder;
    }

    return left.createdAt.localeCompare(right.createdAt);
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: (payload: { companyName: string; companySlug: string; username: string; password: string }) => gitInsightApi.register(payload),
  });
}

export function useLogin() {
  const setAuth = useAuthStore((s) => s.setAuth);
  const setTenantId = useAppConfigStore((s) => s.setTenantId);

  return useMutation({
    mutationFn: (payload: { username: string; password: string }) => gitInsightApi.login(payload),
    onSuccess: (result) => {
      setAuth(result);
      setTenantId(result.tenantId);
    },
  });
}

export function useSubDashboards() {
  const scopeKey = useDataScopeKey();
  return useQuery({
    queryKey: ["subdashboards", ...scopeKey],
    queryFn: gitInsightApi.listSubDashboards,
  });
}

export function useCreateSubDashboard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { name: string }) => gitInsightApi.createSubDashboard(payload),
    onSuccess: async (created) => {
      // Optimistic update for the sub-dashboards list, plus an invalidate on
      // the *dashboards* list (the layouts derived from sub-dashboards
      // depend on this, and the server is authoritative for them).
      queryClient.setQueriesData<SubDashboardDto[]>({ queryKey: ["subdashboards"] }, (current) =>
        sortSubDashboards([...(current || []).filter((item) => item.id !== created.id), created])
      );
      await queryClient.invalidateQueries({ queryKey: ["dashboards"] });
    },
  });
}

export function useUpdateSubDashboard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { subDashboardId: string; name: string }) =>
      gitInsightApi.updateSubDashboard(payload.subDashboardId, { name: payload.name }),
    onSuccess: async (updated) => {
      queryClient.setQueriesData<SubDashboardDto[]>({ queryKey: ["subdashboards"] }, (current) =>
        current ? sortSubDashboards(current.map((item) => item.id === updated.id ? updated : item)) : current
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["subdashboards"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboards"] }),
      ]);
    },
  });
}

export function useDeleteSubDashboard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (subDashboardId: string) => gitInsightApi.deleteSubDashboard(subDashboardId),
    onSuccess: async (_result, subDashboardId) => {
      queryClient.setQueriesData<SubDashboardDto[]>({ queryKey: ["subdashboards"] }, (current) =>
        current ? current.filter((item) => item.id !== subDashboardId) : current
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["subdashboards"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboards"] }),
      ]);
    },
  });
}

export function useDashboards(subDashboardId?: string) {
  const scopeKey = useDataScopeKey();
  return useQuery({
    queryKey: ["dashboards", subDashboardId || "all", ...scopeKey],
    queryFn: () => gitInsightApi.listDashboards(subDashboardId),
  });
}

export function useCreateDashboard() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: {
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
    }) => gitInsightApi.createDashboard(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboards"] }),
        queryClient.invalidateQueries({ queryKey: ["subdashboards"] }),
      ]);
    },
  });
}

export function useDashboard(dashboardId?: string) {
  const scopeKey = useDataScopeKey();
  return useQuery({
    queryKey: ["dashboard", dashboardId, ...scopeKey],
    queryFn: () => gitInsightApi.getDashboardById(dashboardId || ""),
    enabled: Boolean(dashboardId),
  });
}

export function useDashboardMetrics(dashboardId?: string, from?: string, to?: string) {
  const scopeKey = useDataScopeKey();
  return useQuery({
    queryKey: ["dashboardMetrics", dashboardId, from, to, ...scopeKey],
    queryFn: () => gitInsightApi.getDashboardMetrics(dashboardId || "", from, to),
    enabled: Boolean(dashboardId),
    refetchInterval: 10000,
  });
}

export function useUpdateDashboard() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: {
      dashboardId: string;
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
      gitInsightApi.updateDashboard(payload.dashboardId, payload),
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboards"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard", variables.dashboardId] }),
        queryClient.invalidateQueries({ queryKey: ["dashboardMetrics", variables.dashboardId] }),
        queryClient.invalidateQueries({ queryKey: ["dashboardBoardIssues", variables.dashboardId] }),
        queryClient.invalidateQueries({ queryKey: ["subdashboards"] }),
      ]);
    },
  });
}

export function useDeleteDashboard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dashboardId: string) => gitInsightApi.deleteDashboard(dashboardId),
    onMutate: async (dashboardId) => {
      await queryClient.cancelQueries({ queryKey: ["dashboards"] });
      const previous = queryClient.getQueriesData({ queryKey: ["dashboards"] });
      queryClient.setQueriesData<unknown[]>({ queryKey: ["dashboards"] }, (old) =>
        old ? old.filter((d: any) => d.id !== dashboardId) : old
      );
      return { previous };
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        for (const [key, data] of context.previous) {
          queryClient.setQueryData(key, data);
        }
      }
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboards"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboardMetrics"] }),
        queryClient.invalidateQueries({ queryKey: ["subdashboards"] }),
      ]);
    },
  });
}

export function useRepositories() {
  const scopeKey = useDataScopeKey();
  return useQuery({
    queryKey: ["repositories", ...scopeKey],
    queryFn: gitInsightApi.listRepositories,
  });
}

export function useProjects() {
  const scopeKey = useDataScopeKey();
  return useQuery({
    queryKey: ["projects", ...scopeKey],
    queryFn: gitInsightApi.listProjects,
  });
}

export function useLabels(repositoryIds?: string[], search?: string) {
  const scopeKey = useDataScopeKey();
  return useQuery({
    queryKey: ["labels", repositoryIds, search, ...scopeKey],
    queryFn: () => gitInsightApi.listLabels(repositoryIds, search),
  });
}

export function useConnections() {
  const scopeKey = useDataScopeKey();
  return useQuery({
    queryKey: ["connections", ...scopeKey],
    queryFn: gitInsightApi.listConnections,
    retry: false,
  });
}

export function useCreateConnection() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: { token: string; authType?: string; gitHubLogin?: string }) => gitInsightApi.createConnection(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["connections"] }),
        queryClient.invalidateQueries({ queryKey: ["syncJobs"] }),
        queryClient.invalidateQueries({ queryKey: ["repositories"] }),
        queryClient.invalidateQueries({ queryKey: ["projects"] }),
      ]);
    },
  });
}

export function useDeactivateConnection() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => gitInsightApi.deactivateConnection(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["connections"] }),
        queryClient.invalidateQueries({ queryKey: ["syncJobs"] }),
        queryClient.invalidateQueries({ queryKey: ["repositories"] }),
        queryClient.invalidateQueries({ queryKey: ["projects"] }),
      ]);
    },
  });
}

export function useRepositoryIssues(repoId?: string) {
  const scopeKey = useDataScopeKey();
  return useQuery({
    queryKey: ["repoIssues", repoId, ...scopeKey],
    queryFn: () => gitInsightApi.listRepositoryIssues(repoId || ""),
    enabled: Boolean(repoId),
  });
}

export function useSyncJobs() {
  const scopeKey = useDataScopeKey();
  return useQuery({
    queryKey: ["syncJobs", ...scopeKey],
    queryFn: gitInsightApi.listSyncJobs,
    refetchInterval: 5000,
  });
}

export function useTriggerSync() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (connectionId: string) => gitInsightApi.triggerSync(connectionId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["syncJobs"] }),
        queryClient.invalidateQueries({ queryKey: ["repositories"] }),
        queryClient.invalidateQueries({ queryKey: ["projects"] }),
        queryClient.invalidateQueries({ queryKey: ["repoIssues"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics"] }),
      ]);
    },
  });
}

export function useCancelSync() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (jobId: string) => gitInsightApi.cancelSyncJob(jobId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["syncJobs"] });
    },
  });
}

export function usePendingUsers() {
  return useQuery({
    queryKey: ["pendingUsers"],
    queryFn: gitInsightApi.listPendingUsers,
  });
}

export function useAdminUsers() {
  return useQuery({
    queryKey: ["adminUsers"],
    queryFn: gitInsightApi.listAdminUsers,
  });
}

export function useActivatePendingUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => gitInsightApi.activatePendingUser(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["pendingUsers"] }),
        queryClient.invalidateQueries({ queryKey: ["adminUsers"] }),
      ]);
    },
  });
}

export function useDeactivateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => gitInsightApi.deactivateUser(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["adminUsers"] });
    },
  });
}

export function useDeleteUserWithData() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => gitInsightApi.deleteUserWithData(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["adminUsers"] }),
        queryClient.invalidateQueries({ queryKey: ["pendingUsers"] }),
      ]);
    },
  });
}

export function useRepositoryAnalytics(repoId?: string, from?: string, to?: string) {
  const enabled = Boolean(repoId && from && to);

  const velocity = useQuery({
    queryKey: ["analytics", "velocity", repoId, from, to],
    queryFn: () => gitInsightApi.getVelocity(repoId!, from!, to!),
    enabled,
  });

  const bugDensity = useQuery({
    queryKey: ["analytics", "bugDensity", repoId],
    queryFn: () => gitInsightApi.getBugDensity(repoId!),
    enabled,
  });

  const cycleTime = useQuery({
    queryKey: ["analytics", "cycleTime", repoId, from, to],
    queryFn: () => gitInsightApi.getCycleTime(repoId!, from!, to!),
    enabled,
  });

  const workload = useQuery({
    queryKey: ["analytics", "workload", repoId],
    queryFn: () => gitInsightApi.getWorkload(repoId!),
    enabled,
  });

  const health = useQuery({
    queryKey: ["analytics", "health", repoId],
    queryFn: () => gitInsightApi.getHealth(repoId!),
    enabled,
  });

  const commitsProgress = useQuery({
    queryKey: ["analytics", "commitsProgress", repoId, from, to],
    queryFn: () => gitInsightApi.getCommitsProgress(repoId!, from!, to!),
    enabled,
  });

  const linesAddedProgress = useQuery({
    queryKey: ["analytics", "linesAddedProgress", repoId, from, to],
    queryFn: () => gitInsightApi.getLinesAddedProgress(repoId!, from!, to!),
    enabled,
  });

  const isLoading = [velocity, bugDensity, cycleTime, workload, health, commitsProgress, linesAddedProgress].some((q) => q.isLoading);
  const isError = [velocity, bugDensity, cycleTime, workload, health, commitsProgress, linesAddedProgress].some((q) => q.isError);

  return useMemo(
    () => ({
      velocity: velocity.data || [],
      bugDensity: bugDensity.data,
      cycleTime: cycleTime.data,
      workload: workload.data || [],
      health: health.data,
      commitsProgress: commitsProgress.data || [],
      linesAddedProgress: linesAddedProgress.data || [],
      isLoading,
      isError,
      refetchAll: () => Promise.all([
        velocity.refetch(),
        bugDensity.refetch(),
        cycleTime.refetch(),
        workload.refetch(),
        health.refetch(),
        commitsProgress.refetch(),
        linesAddedProgress.refetch(),
      ]),
    }),
    [bugDensity.data, commitsProgress, cycleTime.data, health.data, isError, isLoading, linesAddedProgress, velocity, workload, bugDensity, cycleTime, health]
  );
}

export function useDeliveryMetrics(params: DeliveryMetricsQueryParams, options?: { enabled?: boolean }) {
  const scopeKey = useDataScopeKey();
  return useQuery({
    queryKey: ["delivery-metrics", params, ...scopeKey],
    queryFn: () => gitInsightApi.getDeliveryMetrics(params),
    enabled: options?.enabled ?? true,
  });
}

export function useCycleInsights(params: CycleInsightsQueryParams, options?: { enabled?: boolean }) {
  const scopeKey = useDataScopeKey();
  return useQuery({
    queryKey: ["cycle-insights", params, ...scopeKey],
    queryFn: () => gitInsightApi.getCycleInsights(params),
    enabled: options?.enabled ?? true,
  });
}

export function useCycles() {
  const scopeKey = useDataScopeKey();
  return useQuery({
    queryKey: ["cycles", ...scopeKey],
    queryFn: gitInsightApi.listCycles,
  });
}

export function useCurrentCycle() {
  const scopeKey = useDataScopeKey();
  return useQuery({
    queryKey: ["cycles", "current", ...scopeKey],
    queryFn: gitInsightApi.getCurrentCycle,
  });
}

export function useCreateCycle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateCycleRequest) => gitInsightApi.createCycle(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cycles"] });
      queryClient.invalidateQueries({ queryKey: ["delivery-metrics"] });
    },
  });
}

export function useUpdateCycle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ cycleId, payload }: { cycleId: string; payload: UpdateCycleRequest }) =>
      gitInsightApi.updateCycle(cycleId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cycles"] });
      queryClient.invalidateQueries({ queryKey: ["delivery-metrics"] });
    },
  });
}

export function useDeleteCycle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (cycleId: string) => gitInsightApi.deleteCycle(cycleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cycles"] });
      queryClient.invalidateQueries({ queryKey: ["delivery-metrics"] });
    },
  });
}

export function useTeams() {
  const scopeKey = useDataScopeKey();
  return useQuery({
    queryKey: ["teams", ...scopeKey],
    queryFn: gitInsightApi.listTeams,
  });
}

export function useCreateTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateTeamRequest) => gitInsightApi.createTeam(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teams"] });
      queryClient.invalidateQueries({ queryKey: ["delivery-metrics"] });
    },
  });
}

export function useUpdateTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ teamId, payload }: { teamId: string; payload: UpdateTeamRequest }) =>
      gitInsightApi.updateTeam(teamId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teams"] });
      queryClient.invalidateQueries({ queryKey: ["delivery-metrics"] });
    },
  });
}

export function useDeleteTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (teamId: string) => gitInsightApi.deleteTeam(teamId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teams"] });
      queryClient.invalidateQueries({ queryKey: ["delivery-metrics"] });
    },
  });
}

export function useTeamMemberships(teamId: string | null, cycleId: string | null) {
  const scopeKey = useDataScopeKey();
  const enabled = Boolean(teamId && cycleId);
  return useQuery({
    queryKey: ["team-memberships", teamId, cycleId, ...scopeKey],
    queryFn: () => gitInsightApi.listTeamMemberships(teamId!, cycleId!),
    enabled,
  });
}

export function useReplaceTeamMemberships() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ teamId, cycleId, gitHubLogins }: { teamId: string; cycleId: string; gitHubLogins: string[] }) =>
      gitInsightApi.replaceTeamMemberships(teamId, cycleId, gitHubLogins),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team-memberships"] });
      queryClient.invalidateQueries({ queryKey: ["delivery-metrics"] });
    },
  });
}

export function useClassificationSettings() {
  const scopeKey = useDataScopeKey();
  return useQuery({
    queryKey: ["classification-settings", ...scopeKey],
    queryFn: gitInsightApi.getClassificationSettings,
  });
}

export function useUpdateClassificationSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateIssueClassificationSettingsRequest) =>
      gitInsightApi.updateClassificationSettings(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["classification-settings"] });
      queryClient.invalidateQueries({ queryKey: ["delivery-metrics"] });
    },
  });
}

export function useOrganizationScope() {
  const scopeKey = useDataScopeKey();
  return useQuery({
    queryKey: ["organization-scope", ...scopeKey],
    queryFn: gitInsightApi.getOrganizationScope,
  });
}

export function useAvailableOrganizations(enabled = true) {
  const scopeKey = useDataScopeKey();
  return useQuery({
    queryKey: ["organization-scope-available", ...scopeKey],
    queryFn: gitInsightApi.listAvailableOrganizations,
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

export function useUpdateOrganizationScope() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateOrganizationScopeRequest) =>
      gitInsightApi.updateOrganizationScope(payload),
    onSuccess: () => {
      // Invalidate every read that depends on the repository scope.
      queryClient.invalidateQueries({ queryKey: ["organization-scope"] });
      queryClient.invalidateQueries({ queryKey: ["repositories"] });
      queryClient.invalidateQueries({ queryKey: ["delivery-metrics"] });
      queryClient.invalidateQueries({ queryKey: ["cycle-insights"] });
      queryClient.invalidateQueries({ queryKey: ["dashboards"] });
      queryClient.invalidateQueries({ queryKey: ["dashboardMetrics"] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}
