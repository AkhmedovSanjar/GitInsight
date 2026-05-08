import { useEffect, useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import MetricCard from "@/components/data-display/MetricCard";
import StatusBadge from "@/components/data-display/StatusBadge";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { AlertTriangle, ArrowUpRight, Bug, CircleDot, Clock, Download, GitBranch, Layers, Plus, RefreshCw, Search, ShieldAlert, TrendingUp, Zap } from "lucide-react";
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useConnections, useProjects, useRepositories, useSyncJobs, useTriggerSync } from "@/hooks/useGitInsight";
import { gitInsightApi } from "@/services/api/gitInsightApi";
import OnboardingWizard, { useOnboardingComplete } from "@/components/onboarding/OnboardingWizard";
import { useAppConfigStore } from "@/store/useAppConfigStore";
import { DataPanel, FilterToolbar, InlineNotice } from "@/components/layout/PageScaffold";

type RangePreset = "all" | "1y" | "6m" | "1m" | "custom";

const chartTooltipStyle = {
  contentStyle: {
    background: "hsl(228 20% 12%)",
    border: "1px solid hsl(228 15% 20%)",
    borderRadius: "8px",
    fontSize: "12px",
    color: "hsl(220 15% 90%)",
  },
};

function formatChartDate(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function getPresetRange(preset: Exclude<RangePreset, "custom">): { from: string; to: string } {
  const now = new Date();
  const to = now.toISOString().slice(0, 10);

  if (preset === "all") {
    return { from: "1970-01-01", to };
  }

  const fromDate = new Date(now);
  if (preset === "1y") fromDate.setFullYear(now.getFullYear() - 1);
  else if (preset === "6m") fromDate.setMonth(now.getMonth() - 6);
  else fromDate.setMonth(now.getMonth() - 1);

  return { from: fromDate.toISOString().slice(0, 10), to };
}

const Overview = () => {
  const navigate = useNavigate();
  const onboardingComplete = useOnboardingComplete();
  const [showOnboarding, setShowOnboarding] = useState(!onboardingComplete);
  const repositoriesQuery = useRepositories();
  const syncJobsQuery = useSyncJobs();
  const connectionsQuery = useConnections();
  const triggerSync = useTriggerSync();
  const [syncError, setSyncError] = useState<string | null>(null);
  const [repoSearch, setRepoSearch] = useState("");
  const [showRepoPicker, setShowRepoPicker] = useState(false);
  const [selectedRepoIds, setSelectedRepoIds] = useState<string[]>([]);
  const [preset, setPreset] = useState<RangePreset>("1y");
  const [from, setFrom] = useState(() => getPresetRange("1y").from);
  const [to, setTo] = useState(() => getPresetRange("1y").to);
  const defaultRepositoryIds = useAppConfigStore((state) => state.defaultRepositoryIds);
  const defaultProjectIds = useAppConfigStore((state) => state.defaultProjectIds);
  const projectsQuery = useProjects();

  const repositories = repositoriesQuery.data || [];
  const projects = projectsQuery.data || [];

  useEffect(() => {
    if (repositories.length === 0) return;

    const defaults = repositories.filter((repo) => defaultRepositoryIds.includes(repo.id)).map((repo) => repo.id);
    const next = defaults.length > 0 ? defaults : repositories.map((repo) => repo.id);
    if (selectedRepoIds.length === 0) {
      setSelectedRepoIds(next);
      return;
    }

    const available = new Set(repositories.map((repo) => repo.id));
    const filtered = selectedRepoIds.filter((id) => available.has(id));
    if (filtered.length !== selectedRepoIds.length) {
      setSelectedRepoIds(filtered);
    }
  }, [defaultRepositoryIds, repositories, selectedRepoIds]);

  const visibleRepos = useMemo(() => {
    const term = repoSearch.trim().toLowerCase();
    if (!term) {
      return repositories;
    }
    return repositories.filter((repo) => repo.fullName.toLowerCase().includes(term) || repo.name.toLowerCase().includes(term));
  }, [repoSearch, repositories]);

  const selectedRepos = useMemo(
    () => repositories.filter((repo) => selectedRepoIds.includes(repo.id)),
    [repositories, selectedRepoIds],
  );

  const velocityQueries = useQueries({
    queries: selectedRepoIds.map((repoId) => ({
      queryKey: ["overviewAnalytics", "velocity", repoId, from, to],
      queryFn: () => gitInsightApi.getVelocity(repoId, from, to),
      enabled: Boolean(repoId),
    })),
  });
  const bugDensityQueries = useQueries({
    queries: selectedRepoIds.map((repoId) => ({
      queryKey: ["overviewAnalytics", "bugDensity", repoId],
      queryFn: () => gitInsightApi.getBugDensity(repoId),
      enabled: Boolean(repoId),
    })),
  });
  const cycleTimeQueries = useQueries({
    queries: selectedRepoIds.map((repoId) => ({
      queryKey: ["overviewAnalytics", "cycleTime", repoId, from, to],
      queryFn: () => gitInsightApi.getCycleTime(repoId, from, to),
      enabled: Boolean(repoId),
    })),
  });
  const workloadQueries = useQueries({
    queries: selectedRepoIds.map((repoId) => ({
      queryKey: ["overviewAnalytics", "workload", repoId],
      queryFn: () => gitInsightApi.getWorkload(repoId),
      enabled: Boolean(repoId),
    })),
  });
  const healthQueries = useQueries({
    queries: selectedRepoIds.map((repoId) => ({
      queryKey: ["overviewAnalytics", "health", repoId],
      queryFn: () => gitInsightApi.getHealth(repoId),
      enabled: Boolean(repoId),
    })),
  });

  const scopedProjectIds = useMemo(() => {
    if (defaultProjectIds.length === 0) {
      return [];
    }
    return [...new Set(defaultProjectIds)];
  }, [defaultProjectIds]);

  const anomalyRepoIds = useMemo(() => {
    if (defaultRepositoryIds.length > 0) {
      return [...new Set(defaultRepositoryIds)];
    }

    return [...new Set(selectedRepoIds)];
  }, [defaultRepositoryIds, selectedRepoIds]);

  const anomaliesQuery = useQueries({
    queries: [{
      queryKey: ["intelligence", "anomalies", from, to, anomalyRepoIds.join(","), scopedProjectIds.join(",")],
      queryFn: () => gitInsightApi.getAnomalies(
        from,
        to,
        {
          repositoryIds: anomalyRepoIds.length > 0 ? anomalyRepoIds : undefined,
        },
      ),
      enabled: anomalyRepoIds.length > 0,
      retry: false,
    }],
  });

  const priorityQueries = useQueries({
    queries: selectedRepoIds.slice(0, 3).map((repoId) => ({
      queryKey: ["intelligence", "priorities", repoId],
      queryFn: () => gitInsightApi.getPriorityScores(repoId),
      enabled: Boolean(repoId),
      retry: false,
    })),
  });

  const anomalies = anomaliesQuery[0]?.data ?? [];
  const topPriorities = useMemo(() => {
    const all = priorityQueries.flatMap((query) => query.data ?? []);
    return all.sort((a, b) => b.score - a.score).slice(0, 5);
  }, [priorityQueries]);

  const recentSync = useMemo(() => (syncJobsQuery.data || []).slice(0, 5), [syncJobsQuery.data]);
  const hasActiveSync = (syncJobsQuery.data || []).some((job) => {
    const status = job.status.toLowerCase();
    return status === "pending" || status === "running";
  });
  const reposSynced = repositories.filter((repo) => Boolean(repo.lastSyncAt)).length;

  const velocity = useMemo(() => {
    const byDate = new Map<string, { date: string; issuesOpened: number; issuesClosed: number }>();
    for (const query of velocityQueries) {
      for (const point of query.data || []) {
        const existing = byDate.get(point.date) || { date: point.date, issuesOpened: 0, issuesClosed: 0 };
        existing.issuesOpened += point.issuesOpened;
        existing.issuesClosed += point.issuesClosed;
        byDate.set(point.date, existing);
      }
    }
    return Array.from(byDate.values()).sort((left, right) => left.date.localeCompare(right.date));
  }, [velocityQueries]);

  const workload = useMemo(() => {
    const map = new Map<string, { assignee: string; openIssues: number; closedIssues: number }>();
    for (const query of workloadQueries) {
      for (const row of query.data || []) {
        const key = row.assignee || "unknown";
        const existing = map.get(key) || { assignee: key, openIssues: 0, closedIssues: 0 };
        existing.openIssues += row.openIssues;
        existing.closedIssues += row.closedIssues;
        map.set(key, existing);
      }
    }
    return Array.from(map.values()).sort((a, b) => (b.openIssues + b.closedIssues) - (a.openIssues + a.closedIssues));
  }, [workloadQueries]);

  const openIssues = workload.reduce((sum, item) => sum + item.openIssues, 0);
  const throughput = velocity.reduce((sum, point) => sum + point.issuesClosed, 0);
  const bugSummary = useMemo(() => {
    const bugCount = bugDensityQueries.reduce((sum, query) => sum + (query.data?.bugCount || 0), 0);
    const totalCount = bugDensityQueries.reduce((sum, query) => sum + (query.data?.totalCount || 0), 0);
    return { bugCount, totalCount, ratio: totalCount > 0 ? bugCount / totalCount : 0 };
  }, [bugDensityQueries]);
  const cycleSummary = useMemo(() => {
    const rows = cycleTimeQueries.map((query) => query.data).filter((value): value is NonNullable<typeof value> => Boolean(value));
    if (rows.length === 0) return null;
    return {
      averageDays: rows.reduce((sum, value) => sum + value.averageDays, 0) / rows.length,
      medianDays: rows.reduce((sum, value) => sum + value.medianDays, 0) / rows.length,
      p90Days: rows.reduce((sum, value) => sum + value.p90Days, 0) / rows.length,
    };
  }, [cycleTimeQueries]);
  const healthScore = useMemo(() => {
    const rows = healthQueries.map((query) => query.data).filter((value): value is NonNullable<typeof value> => Boolean(value));
    if (rows.length === 0) return null;
    return rows.reduce((sum, value) => sum + value.score, 0) / rows.length;
  }, [healthQueries]);
  const analyticsLoading = [...velocityQueries, ...bugDensityQueries, ...cycleTimeQueries, ...workloadQueries, ...healthQueries].some((query) => query.isLoading);
  const analyticsError = [...velocityQueries, ...bugDensityQueries, ...cycleTimeQueries, ...workloadQueries, ...healthQueries].some((query) => query.isError);

  const toggleRepo = (id: string) => {
    setSelectedRepoIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  };

  if (showOnboarding && !onboardingComplete) {
    return <OnboardingWizard onComplete={() => setShowOnboarding(false)} />;
  }

  return (
    <div className="animate-slide-in space-y-4">
      <PageHeader
        eyebrow="Engineering command center"
        title="Overview"
        description="A sharper daily landing page for engineering health, sync status, and the issues that need attention next."
        meta={(
          <>
            <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
              <Layers className="h-3.5 w-3.5 text-primary" />
              {selectedRepoIds.length} repositories selected
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5 text-primary" />
              {from} to {to}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
              <GitBranch className="h-3.5 w-3.5 text-primary" />
              {defaultProjectIds.length > 0 ? `${defaultProjectIds.length} default projects influence anomalies` : "No default project scope configured"}
            </span>
          </>
        )}
        actions={(
          <>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              disabled={triggerSync.isPending || !connectionsQuery.data?.[0]?.id || hasActiveSync}
              onClick={async () => {
                const connectionId = connectionsQuery.data?.[0]?.id;
                if (!connectionId) return;
                if (hasActiveSync) {
                  setSyncError("A sync is already running. Wait for it to finish or cancel it first.");
                  return;
                }
                try {
                  setSyncError(null);
                  await triggerSync.mutateAsync(connectionId);
                } catch (error) {
                  setSyncError(error instanceof Error ? error.message : "Unable to start sync.");
                }
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" /> Sync All
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              disabled={selectedRepoIds.length === 0}
              onClick={async () => {
                try {
                  const blob = await gitInsightApi.exportAnalytics("csv", selectedRepoIds[0], from, to);
                  const url = URL.createObjectURL(blob);
                  const link = document.createElement("a");
                  link.href = url;
                  link.download = `gitinsight-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
                  link.click();
                  URL.revokeObjectURL(url);
                } catch {
                  setSyncError("CSV export is not available for the current scope.");
                }
              }}
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
            <Button size="sm" className="gap-1.5" onClick={() => navigate("/dashboards")}>
              <Plus className="h-3.5 w-3.5" /> Open Dashboards
            </Button>
          </>
        )}
      />

      {syncError && (
        <InlineNotice
          title="Sync action needs attention"
          description={syncError}
          icon={<AlertTriangle className="h-4 w-4 text-warning" />}
          tone="warning"
        />
      )}

      <div className="sticky top-14 z-10 space-y-3 bg-background/94 pb-1 backdrop-blur supports-[backdrop-filter]:bg-background/84">
        <FilterToolbar>
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-1 flex-col gap-3 lg:flex-row lg:items-center">
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setShowRepoPicker((current) => !current)}>
                  <Layers className="h-3.5 w-3.5" /> Repositories ({selectedRepoIds.length})
                </Button>
                <Button size="sm" variant="outline" onClick={() => setSelectedRepoIds(repositories.map((repo) => repo.id))}>All</Button>
                <Button size="sm" variant="outline" onClick={() => setSelectedRepoIds([])}>None</Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedRepos.slice(0, 4).map((repo) => (
                  <span key={repo.id} className="inline-flex rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
                    {repo.fullName}
                  </span>
                ))}
                {selectedRepos.length > 4 && (
                  <span className="inline-flex rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
                    +{selectedRepos.length - 4} more
                  </span>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={preset}
                onChange={(event) => {
                  const next = event.target.value as RangePreset;
                  setPreset(next);
                  if (next !== "custom") {
                    const range = getPresetRange(next);
                    setFrom(range.from);
                    setTo(range.to);
                  }
                }}
                className="rounded-xl border border-border bg-background/80 px-3 py-2 text-sm text-foreground"
              >
                <option value="all">All time</option>
                <option value="1y">1 year</option>
                <option value="6m">6 months</option>
                <option value="1m">1 month</option>
                <option value="custom">Custom</option>
              </select>
              <input type="date" value={from} onChange={(event) => { setPreset("custom"); setFrom(event.target.value); }} className="rounded-xl border border-border bg-background/80 px-3 py-2 text-sm text-foreground" />
              <input type="date" value={to} onChange={(event) => { setPreset("custom"); setTo(event.target.value); }} className="rounded-xl border border-border bg-background/80 px-3 py-2 text-sm text-foreground" />
            </div>
          </div>
        </FilterToolbar>

        {showRepoPicker && (
          <FilterToolbar>
            <div className="flex items-center gap-2 rounded-2xl border border-border/70 bg-background/75 px-3 py-2">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                value={repoSearch}
                onChange={(event) => setRepoSearch(event.target.value)}
                placeholder="Search repositories..."
                className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
            </div>
            <div className="mt-3 grid max-h-56 gap-2 overflow-auto pr-1 md:grid-cols-2 xl:grid-cols-3">
              {visibleRepos.map((repo) => (
                <label key={repo.id} className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2.5 text-sm ${selectedRepoIds.includes(repo.id) ? "border-primary/40 bg-primary/5" : "border-border/70 bg-background/60 hover:bg-accent/30"}`}>
                  <input type="checkbox" checked={selectedRepoIds.includes(repo.id)} onChange={() => toggleRepo(repo.id)} />
                  <span className="truncate text-foreground">{repo.fullName}</span>
                </label>
              ))}
            </div>
          </FilterToolbar>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Open Issues" value={String(openIssues)} icon={<CircleDot className="h-4 w-4" />} status="info" />
        <MetricCard title="Avg Cycle Time" value={cycleSummary ? `${cycleSummary.averageDays.toFixed(1)}d` : "-"} icon={<Clock className="h-4 w-4" />} status="success" />
        <MetricCard title="Bug Density" value={bugSummary.totalCount > 0 ? `${(bugSummary.ratio * 100).toFixed(1)}%` : "-"} icon={<Bug className="h-4 w-4" />} status="warning" />
        <MetricCard title="Repos Synced" value={`${reposSynced}/${repositories.length}`} icon={<GitBranch className="h-4 w-4" />} status="success" />
        <MetricCard title="Health Score" value={healthScore !== null ? healthScore.toFixed(1) : "-"} icon={<TrendingUp className="h-4 w-4" />} status="success" />
        <MetricCard title="Throughput" value={throughput.toString()} icon={<Zap className="h-4 w-4" />} status="success" />
        <MetricCard title="Selected Repositories" value={String(selectedRepos.length)} icon={<Layers className="h-4 w-4" />} status="info" />
        <MetricCard title="Analytics Status" value={analyticsError ? "Error" : analyticsLoading ? "Loading" : "Ready"} icon={<RefreshCw className="h-4 w-4" />} status={analyticsError ? "warning" : "success"} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_0.9fr]">
        <DataPanel title="Team Velocity" description="Issue flow across the selected repositories and date range.">
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={velocity}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(228 15% 18%)" />
              <XAxis dataKey="date" tickFormatter={formatChartDate} tick={{ fontSize: 11, fill: "hsl(220 10% 55%)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(220 10% 55%)" }} axisLine={false} tickLine={false} />
              <Tooltip
                {...chartTooltipStyle}
                labelFormatter={(value) => formatChartDate(String(value))}
                formatter={(value, name) => [
                  value,
                  name === "issuesOpened" ? "Issues Opened" : name === "issuesClosed" ? "Issues Closed" : name,
                ]}
              />
              <Line type="monotone" dataKey="issuesOpened" name="Issues Opened" stroke="hsl(210 80% 55%)" strokeWidth={2.5} dot={{ fill: "hsl(210 80% 55%)", r: 3 }} />
              <Line type="monotone" dataKey="issuesClosed" name="Issues Closed" stroke="hsl(175 75% 42%)" strokeWidth={2.5} dot={{ fill: "hsl(175 75% 42%)", r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </DataPanel>

        <DataPanel title="Workload Snapshot" description="Who currently owns the most issue activity in the selected scope.">
          <div className="space-y-2">
            {workload.slice(0, 6).map((entry) => (
              <div key={entry.assignee} className="flex items-center justify-between rounded-2xl border border-border/60 bg-background/60 px-4 py-3">
                <div>
                  <div className="text-sm font-medium text-foreground">{entry.assignee}</div>
                  <div className="text-xs text-muted-foreground">{entry.openIssues} open • {entry.closedIssues} closed</div>
                </div>
                <div className="text-sm font-semibold text-foreground">{entry.openIssues + entry.closedIssues}</div>
              </div>
            ))}
            {workload.length === 0 && <div className="text-sm text-muted-foreground">No workload data yet for the current scope.</div>}
          </div>
        </DataPanel>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <DataPanel title="Recent Sync Activity" description="The latest sync runs and their current state.">
          <div className="space-y-2">
            {recentSync.map((job) => {
              const status = job.status.toLowerCase();
              const badgeStatus: "synced" | "syncing" | "pending" | "error" | "stale" =
                status === "completed" ? "synced"
                : status === "running" ? "syncing"
                : status === "pending" ? "pending"
                : status === "failed" ? "error"
                : "stale";
              return (
                <div key={job.id} className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-background/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <GitBranch className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <div className="text-sm font-medium text-foreground">{job.id.slice(0, 8)}</div>
                      <div className="text-xs text-muted-foreground">{job.itemsSynced} items synced</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-xs text-muted-foreground">{job.startedAt ? new Date(job.startedAt).toLocaleTimeString() : "-"}</div>
                    <StatusBadge status={badgeStatus} label={job.status} />
                  </div>
                </div>
              );
            })}
            {recentSync.length === 0 && <div className="text-sm text-muted-foreground">No sync jobs available yet.</div>}
          </div>
        </DataPanel>

        <DataPanel title="Attention Queue" description="Anomalies and priority issues that deserve a closer look.">
          <div className="space-y-4">
            <div>
              <div className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
                <ShieldAlert className="h-4 w-4 text-warning" />
                Anomaly Alerts
              </div>
              <div className="space-y-2">
                {anomalies.slice(0, 4).map((alert, index) => (
                  <div key={`${alert.type}-${index}`} className="rounded-2xl border border-amber-500/20 bg-amber-500/10 px-4 py-3">
                    <div className="text-sm text-foreground">{alert.message}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{alert.type}</div>
                  </div>
                ))}
                {anomalies.length === 0 && <div className="text-sm text-muted-foreground">No anomalies detected in the current scope.</div>}
              </div>
            </div>

            <div>
              <div className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
                <ArrowUpRight className="h-4 w-4 text-destructive" />
                Top Priority Issues
              </div>
              <div className="space-y-2">
                {topPriorities.map((priority) => (
                  <div key={priority.issueId} className="flex items-center justify-between rounded-2xl border border-border/60 bg-background/60 px-4 py-3">
                    <span className="mr-3 truncate text-sm text-foreground">{priority.title}</span>
                    <span className="text-xs font-semibold text-warning">Score {priority.score}</span>
                  </div>
                ))}
                {topPriorities.length === 0 && <div className="text-sm text-muted-foreground">No priority scores available yet.</div>}
              </div>
            </div>
          </div>
        </DataPanel>
      </div>
    </div>
  );
};

export default Overview;
