import { useMemo } from "react";
import MetricCard from "@/components/data-display/MetricCard";
import StatusBadge from "@/components/data-display/StatusBadge";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { CircleDot, GitBranch, Clock, Bug, RefreshCw, Plus } from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar,
} from "recharts";
import { useState } from "react";
import { useConnections, useRepositories, useRepositoryAnalytics, useSyncJobs, useTriggerSync } from "@/hooks/useGitInsight";

const chartTooltipStyle = {
  contentStyle: {
    background: "hsl(228 20% 12%)",
    border: "1px solid hsl(228 15% 20%)",
    borderRadius: "8px",
    fontSize: "12px",
    color: "hsl(220 15% 90%)",
  },
};

const Overview = () => {
  const repositoriesQuery = useRepositories();
  const syncJobsQuery = useSyncJobs();
  const connectionsQuery = useConnections();
  const triggerSync = useTriggerSync();
  const [syncError, setSyncError] = useState<string | null>(null);

  const repoId = repositoriesQuery.data?.[0]?.id;
  const from = new Date(Date.now() - 56 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const to = new Date().toISOString().slice(0, 10);
  const analytics = useRepositoryAnalytics(repoId, from, to);

  const activity = useMemo(() => (repositoriesQuery.data || []).map((r) => ({
    name: r.name,
    issues: Math.max(1, Math.round((r.starCount + 1) * 0.8)),
    prs: Math.max(1, Math.round((r.forkCount + 1) * 0.7)),
  })), [repositoriesQuery.data]);

  const recentSync = useMemo(() => (syncJobsQuery.data || []).slice(0, 5), [syncJobsQuery.data]);
  const hasActiveSync = (syncJobsQuery.data || []).some((job) => {
    const status = job.status.toLowerCase();
    return status === "pending" || status === "running";
  });

  const openIssues = analytics.workload.reduce((sum, item) => sum + item.openIssues, 0);
  const reposSynced = syncJobsQuery.data?.filter((job) => job.status.toLowerCase() === "completed").length || 0;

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
            <Button size="sm" className="gap-1.5">
              <Plus className="h-3.5 w-3.5" /> New Dashboard
            </Button>
          </div>
        }
      />

      {syncError && <div className="text-sm text-warning mb-3">{syncError}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <MetricCard title="Open Issues" value={String(openIssues)} icon={<CircleDot className="h-4 w-4" />} status="info" />
        <MetricCard title="Avg Cycle Time" value={analytics.cycleTime ? `${analytics.cycleTime.averageDays.toFixed(1)}d` : "-"} icon={<Clock className="h-4 w-4" />} status="success" />
        <MetricCard title="Bug Density" value={analytics.bugDensity ? `${(analytics.bugDensity.ratio * 100).toFixed(1)}%` : "-"} icon={<Bug className="h-4 w-4" />} status="warning" />
        <MetricCard title="Repos Synced" value={`${reposSynced}/${repositoriesQuery.data?.length || 0}`} icon={<GitBranch className="h-4 w-4" />} status="success" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="lg:col-span-2 glass-panel rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-foreground">Issue Velocity</h3>
            <span className="text-xs text-muted-foreground">Last 8 weeks</span>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={analytics.velocity}>
              <defs>
                <linearGradient id="openedGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(210 80% 55%)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(210 80% 55%)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="closedGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(152 65% 42%)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(152 65% 42%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(228 15% 18%)" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(220 10% 55%)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(220 10% 55%)" }} axisLine={false} tickLine={false} />
              <Tooltip {...chartTooltipStyle} />
              <Area type="monotone" dataKey="issuesOpened" stroke="hsl(210 80% 55%)" fill="url(#openedGrad)" strokeWidth={2} />
              <Area type="monotone" dataKey="issuesClosed" stroke="hsl(152 65% 42%)" fill="url(#closedGrad)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-panel rounded-lg p-5">
          <h3 className="text-sm font-medium text-foreground mb-4">Repo Activity</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={activity} layout="vertical" barGap={2}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(228 15% 18%)" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11, fill: "hsl(220 10% 55%)" }} axisLine={false} tickLine={false} />
              <YAxis dataKey="name" type="category" tick={{ fontSize: 11, fill: "hsl(220 10% 55%)" }} axisLine={false} tickLine={false} width={70} />
              <Tooltip {...chartTooltipStyle} />
              <Bar dataKey="issues" fill="hsl(175 75% 42%)" radius={[0, 3, 3, 0]} barSize={10} />
              <Bar dataKey="prs" fill="hsl(210 80% 55%)" radius={[0, 3, 3, 0]} barSize={10} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 glass-panel rounded-lg p-5">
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
                    <StatusBadge status={badgeStatus as any} label={s.status} />
                  </div>
                </div>
              );
            })}
            {recentSync.length === 0 && <div className="text-xs text-muted-foreground">No sync jobs available yet.</div>}
          </div>
        </div>

        <div className="glass-panel rounded-lg p-5">
          <h3 className="text-sm font-medium text-foreground mb-4">System Health</h3>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between"><span className="text-muted-foreground">Repositories</span><span>{repositoriesQuery.data?.length || 0}</span></div>
            <div className="flex items-center justify-between"><span className="text-muted-foreground">Connections</span><span>{connectionsQuery.data?.length || 0}</span></div>
            <div className="flex items-center justify-between"><span className="text-muted-foreground">Sync Jobs</span><span>{syncJobsQuery.data?.length || 0}</span></div>
            <div className="flex items-center justify-between"><span className="text-muted-foreground">Health Score</span><span>{analytics.health ? analytics.health.score.toFixed(1) : "-"}</span></div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Overview;
