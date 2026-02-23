import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { gitInsightApi } from "@/services/api/gitInsightApi";
import { useAuthStore } from "@/store/useAuthStore";
import { useAppConfigStore } from "@/store/useAppConfigStore";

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

export function useDashboards() {
  return useQuery({
    queryKey: ["dashboards"],
    queryFn: gitInsightApi.listDashboards,
  });
}

export function useCreateDashboard() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ name, description }: { name: string; description?: string }) =>
      gitInsightApi.createDashboard(name, description),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["dashboards"] });
    },
  });
}

export function useRepositories() {
  return useQuery({
    queryKey: ["repositories"],
    queryFn: gitInsightApi.listRepositories,
  });
}

export function useConnections() {
  return useQuery({
    queryKey: ["connections"],
    queryFn: gitInsightApi.listConnections,
    retry: false,
  });
}

export function useCreateConnection() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: { token: string; authType?: string; gitHubLogin?: string }) => gitInsightApi.createConnection(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["connections"] });
    },
  });
}

export function useRepositoryIssues(repoId?: string) {
  return useQuery({
    queryKey: ["repoIssues", repoId],
    queryFn: () => gitInsightApi.listRepositoryIssues(repoId || ""),
    enabled: Boolean(repoId),
  });
}

export function useSyncJobs() {
  return useQuery({
    queryKey: ["syncJobs"],
    queryFn: gitInsightApi.listSyncJobs,
    refetchInterval: 5000,
  });
}

export function useTriggerSync() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (connectionId: string) => gitInsightApi.triggerSync(connectionId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["syncJobs"] });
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

export function useActivatePendingUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => gitInsightApi.activatePendingUser(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["pendingUsers"] });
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

  const isLoading = [velocity, bugDensity, cycleTime, workload, health].some((q) => q.isLoading);
  const isError = [velocity, bugDensity, cycleTime, workload, health].some((q) => q.isError);

  return useMemo(
    () => ({
      velocity: velocity.data || [],
      bugDensity: bugDensity.data,
      cycleTime: cycleTime.data,
      workload: workload.data || [],
      health: health.data,
      isLoading,
      isError,
      refetchAll: () => Promise.all([velocity.refetch(), bugDensity.refetch(), cycleTime.refetch(), workload.refetch(), health.refetch()]),
    }),
    [bugDensity.data, cycleTime.data, health.data, isError, isLoading, velocity, workload, bugDensity, cycleTime, health]
  );
}
