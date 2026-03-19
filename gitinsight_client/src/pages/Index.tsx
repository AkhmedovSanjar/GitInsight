import { useEffect, useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import MetricCard from "@/components/data-display/MetricCard";
import StatusBadge from "@/components/data-display/StatusBadge";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { CircleDot, GitBranch, Clock, Bug, RefreshCw, Plus, Search, Layers, TrendingUp, Zap, Download, AlertTriangle, ShieldAlert, ArrowUpRight } from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { useConnections, useProjects, useRepositories, useSyncJobs, useTriggerSync } from "@/hooks/useGitInsight";
import { gitInsightApi } from "@/services/api/gitInsightApi";
import OnboardingWizard, { useOnboardingComplete } from "@/components/onboarding/OnboardingWizard";
import { useAppConfigStore } from "@/store/useAppConfigStore";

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

function getPresetRange(preset: Exclude<RangePreset, "custom">): { from: string; to: string } {
  const now = new Date();
  const to = now.toISOString().slice(0, 10);

  if (preset === "all") {
    return { from: "1970-01-01", to };
  }

  const fromDate = new Date(now);
  if (preset === "1y") {
    fromDate.setFullYear(now.getFullYear() - 1);
  } else if (preset === "6m") {
    fromDate.setMonth(now.getMonth() - 6);
  } else {
    fromDate.setMonth(now.getMonth() - 1);
  }

  return { from: fromDate.toISOString().slice(0, 10), to };
}

const Overview = () => {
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
    if (repositories.length === 0) {
      return;
    }

    const defaults = repositories.filter((repo) => defaultRepositoryIds.includes(repo.id)).map((repo) => repo.id);
    const next = defaults.length > 0 ? defaults : repositories.map((x) => x.id);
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
    return repositories.filter((r) => r.fullName.toLowerCase().includes(term) || r.name.toLowerCase().includes(term));
  }, [repoSearch, repositories]);

  const selectedRepos = useMemo(
    () => repositories.filter((x) => selectedRepoIds.includes(x.id)),
    [repositories, selectedRepoIds]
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
    const repoSet = new Set(selectedRepoIds);
    for (const project of projects) {
      if (!scopedProjectIds.includes(project.id)) {
        continue;
      }
      if (project.repositoryId) {
        repoSet.add(project.repositoryId);
      }
    }

    return Array.from(repoSet);
  }, [projects, scopedProjectIds, selectedRepoIds]);

  const anomaliesQuery = useQueries({
    queries: [{
      queryKey: [
        "intelligence",
        "anomalies",
        from,
        to,
        anomalyRepoIds.join(","),
        scopedProjectIds.join(","),
      ],
      queryFn: () => gitInsightApi.getAnomalies(
        from,
        to,
        {
          repositoryIds: anomalyRepoIds.length > 0 ? anomalyRepoIds : undefined,
          projectIds: scopedProjectIds.length > 0 ? scopedProjectIds : undefined,
        },
      ),
      enabled: anomalyRepoIds.length > 0 || scopedProjectIds.length > 0,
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
    const all = priorityQueries.flatMap((q) => q.data ?? []);
    return all.sort((a, b) => b.score - a.score).slice(0, 5);
  }, [priorityQueries]);

  const recentSync = useMemo(() => (syncJobsQuery.data || []).slice(0, 5), [syncJobsQuery.data]);
  const hasActiveSync = (syncJobsQuery.data || []).some((job) => {
    const status = job.status.toLowerCase();
    return status === "pending" || status === "running";
  });
  const reposSynced = syncJobsQuery.data?.filter((job) => job.status.toLowerCase() === "completed").length || 0;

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

    return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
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

  const bugSummary = useMemo(() => {
    const bugCount = bugDensityQueries.reduce((sum, q) => sum + (q.data?.bugCount || 0), 0);
    const totalCount = bugDensityQueries.reduce((sum, q) => sum + (q.data?.totalCount || 0), 0);
    const ratio = totalCount > 0 ? bugCount / totalCount : 0;
    return { bugCount, totalCount, ratio };
  }, [bugDensityQueries]);

  const cycleSummary = useMemo(() => {
    const rows = cycleTimeQueries.map((q) => q.data).filter((x): x is NonNullable<typeof x> => Boolean(x));
    if (rows.length === 0) {
      return null;
    }

    const avg = rows.reduce((sum, x) => sum + x.averageDays, 0) / rows.length;
    const median = rows.reduce((sum, x) => sum + x.medianDays, 0) / rows.length;
    const p90 = rows.reduce((sum, x) => sum + x.p90Days, 0) / rows.length;
    return { averageDays: avg, medianDays: median, p90Days: p90 };
  }, [cycleTimeQueries]);

  const healthScore = useMemo(() => {
    const rows = healthQueries.map((q) => q.data).filter((x): x is NonNullable<typeof x> => Boolean(x));
    if (rows.length === 0) {
      return null;
    }

    return rows.reduce((sum, x) => sum + x.score, 0) / rows.length;
  }, [healthQueries]);

  const throughput = velocity.reduce((acc, point) => acc + point.issuesClosed, 0);

  const metricHints = {
    openIssues: `Open Issues = sum of open issues from /api/analytics/workload for selected repositories.`,
    avgCycleTime: `Avg Cycle Time = average of cycle-time averages across selected repositories from /api/analytics/cycle-time in the selected date range.`,
    bugDensity: `Bug Density = bugCount ÷ totalCount from /api/analytics/bug-density, summarized as a ratio and shown as %.`,
    reposSynced: `Repos Synced = completed sync jobs from /api/sync/jobs against the currently selected date window.`,
    healthScore: `Health Score = average health score across selected repositories from /api/analytics/health.`,
    throughput: `Throughput = total issues closed (summed from team velocity series) across the selected repositories and date range.`,
    selectedRepos: `Selected Repositories = repositories checked in the picker (used by all overview calculations).`,
    analyticsStatus: `Analytics Status shows whether current overview data requests are loading, errored, or ready.`,
    teamVelocity: `Team Velocity uses /api/analytics/velocity; X-axis is date, Y-axis is daily opened and closed issue count.`,
    anomalies: `Anomaly Alerts are requested from /api/intelligence/anomalies for repositories from selected repositories and selected default projects.`,
    recentSync: `Recent Sync Activity is derived from /api/sync/jobs and shows the last 5 jobs and their current state.`,
    topPriorities: `Top Priority Issues are taken from /api/intelligence/priorities for the selected repositories and sorted by score.`,
  };

  const analyticsLoading = [...velocityQueries, ...bugDensityQueries, ...cycleTimeQueries, ...workloadQueries, ...healthQueries].some((q) => q.isLoading);
  const analyticsError = [...velocityQueries, ...bugDensityQueries, ...cycleTimeQueries, ...workloadQueries, ...healthQueries].some((q) => q.isError);

  const toggleRepo = (id: string) => {
    setSelectedRepoIds((current) => current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  };

  if (showOnboarding && !onboardingComplete) {
    return <OnboardingWizard onComplete={() => setShowOnboarding(false)} />;
  }

  return (
    <div className="animate-slide-in">
      <PageHeader
        title="Overview"
        description="Your engineering health at a glance"
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              disabled={triggerSync.isPending || !connectionsQuery.data?.[0]?.id || hasActiveSync}
              onClick={async () => {
                const connectionId = connectionsQuery.data?.[0]?.id;
                if (connectionId) {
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
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `gitinsight-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                } catch { /* export may not be implemented yet */ }
              }}
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
            <Button size="sm" className="gap-1.5">
              <Plus className="h-3.5 w-3.5" /> New Dashboard
            </Button>
          </div>
        }
      />

      {syncError && <div className="text-sm text-warning mb-3">{syncError}</div>}

      <div className="glass-panel rounded-lg p-3 mb-4 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setShowRepoPicker((x) => !x)}>
          <Layers className="h-3.5 w-3.5" /> Repositories ({selectedRepoIds.length})
        </Button>
        <Button size="sm" variant="outline" onClick={() => setSelectedRepoIds(repositories.map((x) => x.id))}>All</Button>
        <Button size="sm" variant="outline" onClick={() => setSelectedRepoIds([])}>None</Button>
        <select
          value={preset}
          onChange={(e) => {
            const next = e.target.value as RangePreset;
            setPreset(next);
            if (next !== "custom") {
              const range = getPresetRange(next);
              setFrom(range.from);
              setTo(range.to);
            }
          }}
          className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground"
        >
          <option value="all">All time</option>
          <option value="1y">1 year</option>
          <option value="6m">6 months</option>
          <option value="1m">1 month</option>
          <option value="custom">Custom</option>
        </select>
        <input
          type="date"
          value={from}
          onChange={(e) => { setPreset("custom"); setFrom(e.target.value); }}
          className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground"
        />
        <input
          type="date"
          value={to}
          onChange={(e) => { setPreset("custom"); setTo(e.target.value); }}
          className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground"
        />
      </div>

      {showRepoPicker && (
        <div className="glass-panel rounded-lg p-3 mb-4">
          <div className="flex items-center gap-2 mb-2">
            <Search className="h-3.5 w-3.5 text-muted-foreground" />
            <input
              value={repoSearch}
              onChange={(event) => setRepoSearch(event.target.value)}
              type="text"
              placeholder="Search repositories..."
              className="bg-input border border-border rounded-md px-3 py-1.5 text-sm text-foreground w-72"
            />
          </div>
          <div className="max-h-56 overflow-auto grid grid-cols-1 md:grid-cols-2 gap-1">
            {visibleRepos.map((repo) => (
              <label key={repo.id} className="text-sm text-foreground inline-flex items-center gap-2">
                <input type="checkbox" checked={selectedRepoIds.includes(repo.id)} onChange={() => toggleRepo(repo.id)} />
                {repo.fullName}
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div title={metricHints.openIssues}>
          <MetricCard title="Open Issues" value={String(openIssues)} icon={<CircleDot className="h-4 w-4" />} status="info" />
        </div>
        <div title={metricHints.avgCycleTime}>
          <MetricCard title="Avg Cycle Time" value={cycleSummary ? `${cycleSummary.averageDays.toFixed(1)}d` : "-"} icon={<Clock className="h-4 w-4" />} status="success" />
        </div>
        <div title={metricHints.bugDensity}>
          <MetricCard title="Bug Density" value={bugSummary.totalCount > 0 ? `${(bugSummary.ratio * 100).toFixed(1)}%` : "-"} icon={<Bug className="h-4 w-4" />} status="warning" />
        </div>
        <div title={metricHints.reposSynced}>
          <MetricCard title="Repos Synced" value={`${reposSynced}/${repositories.length}`} icon={<GitBranch className="h-4 w-4" />} status="success" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div title={metricHints.healthScore}>
          <MetricCard title="Health Score" value={healthScore !== null ? healthScore.toFixed(1) : "-"} icon={<TrendingUp className="h-4 w-4" />} status="success" />
        </div>
        <div title={metricHints.throughput}>
          <MetricCard title="Throughput" value={throughput.toString()} icon={<Zap className="h-4 w-4" />} status="success" />
        </div>
        <div title={metricHints.selectedRepos}>
          <MetricCard title="Selected Repositories" value={String(selectedRepos.length)} icon={<Layers className="h-4 w-4" />} status="info" />
        </div>
        <div title={metricHints.analyticsStatus}>
          <MetricCard title="Analytics Status" value={analyticsError ? "Error" : analyticsLoading ? "Loading" : "Ready"} icon={<RefreshCw className="h-4 w-4" />} status={analyticsError ? "warning" : "success"} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <div className="glass-panel rounded-lg p-5" title={metricHints.teamVelocity}>
          <h3 className="text-sm font-medium text-foreground mb-4">Team Velocity</h3>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={velocity}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(228 15% 18%)" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(220 10% 55%)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(220 10% 55%)" }} axisLine={false} tickLine={false} />
              <Tooltip {...chartTooltipStyle} />
              <Line type="monotone" dataKey="issuesOpened" stroke="hsl(210 80% 55%)" strokeWidth={2.5} dot={{ fill: "hsl(210 80% 55%)", r: 3 }} />
              <Line type="monotone" dataKey="issuesClosed" stroke="hsl(175 75% 42%)" strokeWidth={2.5} dot={{ fill: "hsl(175 75% 42%)", r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="lg:col-span-3 glass-panel rounded-lg p-5" title={metricHints.recentSync}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-foreground">Recent Sync Activity</h3>
          </div>
          <div className="space-y-2">
            {recentSync.map((s) => {
              const status = s.status.toLowerCase();
              const badgeStatus = status === "completed" ? "synced" : status === "running" ? "syncing" : status === "pending" ? "pending" : status === "failed" ? "error" : "stale";

              return (
                <div key={s.id} className="flex items-center justify-between py-2.5 px-3 rounded-md hover:bg-accent/50 transition-colors">
                  <div className="flex items-center gap-3">
                    <GitBranch className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-mono text-foreground">{s.id.slice(0, 8)}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-xs text-muted-foreground">{s.itemsSynced} items</span>
                    <span className="text-xs text-muted-foreground">{s.startedAt ? new Date(s.startedAt).toLocaleTimeString() : "-"}</span>
                    <StatusBadge status={badgeStatus as never} label={s.status} />
                  </div>
                </div>
              );
            })}
            {recentSync.length === 0 && <div className="text-xs text-muted-foreground">No sync jobs available yet.</div>}
          </div>
        </div>
      </div>

      {/* Intelligence Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        {anomalies.length > 0 && (
          <div className="glass-panel rounded-lg p-5" title={metricHints.anomalies}>
            <div className="flex items-center gap-2 mb-4">
              <ShieldAlert className="h-4 w-4 text-warning" />
              <h3 className="text-sm font-medium text-foreground">Anomaly Alerts</h3>
              <span className="text-xs text-muted-foreground">({anomalies.length})</span>
            </div>
            <div className="space-y-2">
              {anomalies.slice(0, 5).map((a, i) => (
                <div key={i} className="flex items-start gap-2 py-2 px-3 rounded-md bg-warning/5 border border-warning/20">
                  <AlertTriangle className="h-3.5 w-3.5 text-warning mt-0.5 flex-shrink-0" />
                  <div>
                    <div className="text-xs text-foreground">{a.message}</div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">{a.type}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {topPriorities.length > 0 && (
          <div className="glass-panel rounded-lg p-5" title={metricHints.topPriorities}>
            <div className="flex items-center gap-2 mb-4">
              <ArrowUpRight className="h-4 w-4 text-destructive" />
              <h3 className="text-sm font-medium text-foreground">Top Priority Issues</h3>
            </div>
            <div className="space-y-1.5">
              {topPriorities.map((p) => (
                <div key={p.issueId} className="flex items-center justify-between py-2 px-3 rounded-md hover:bg-accent/50 transition-colors">
                  <span className="text-xs text-foreground truncate flex-1 mr-3">{p.title}</span>
                  <span className="text-xs font-mono text-warning flex-shrink-0">P{p.score >= 50 ? "0" : p.score >= 30 ? "1" : p.score >= 15 ? "2" : "3"} ({p.score})</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Overview;
