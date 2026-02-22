import MetricCard from "@/components/data-display/MetricCard";
import StatusBadge from "@/components/data-display/StatusBadge";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { CircleDot, GitBranch, Clock, Bug, RefreshCw, Plus, Zap, ArrowRight } from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar,
} from "recharts";

const issuesTrend = [
  { date: "Jan", opened: 45, closed: 38 },
  { date: "Feb", opened: 52, closed: 48 },
  { date: "Mar", opened: 38, closed: 42 },
  { date: "Apr", opened: 61, closed: 55 },
  { date: "May", opened: 49, closed: 51 },
  { date: "Jun", opened: 55, closed: 60 },
  { date: "Jul", opened: 42, closed: 47 },
];

const repoActivity = [
  { name: "frontend", issues: 124, prs: 89 },
  { name: "api", issues: 87, prs: 65 },
  { name: "infra", issues: 34, prs: 28 },
  { name: "mobile", issues: 56, prs: 41 },
  { name: "docs", issues: 23, prs: 19 },
];

const recentSync = [
  { repo: "acme/frontend", status: "synced" as const, time: "2 min ago", issues: 1243 },
  { repo: "acme/api-server", status: "syncing" as const, time: "Just now", issues: 876 },
  { repo: "acme/infrastructure", status: "synced" as const, time: "15 min ago", issues: 234 },
  { repo: "acme/mobile-app", status: "error" as const, time: "1h ago", issues: 567 },
  { repo: "acme/docs", status: "synced" as const, time: "30 min ago", issues: 123 },
];

const chartTooltipStyle = {
  contentStyle: {
    background: "hsl(228 20% 12%)",
    border: "1px solid hsl(228 15% 20%)",
    borderRadius: "8px",
    fontSize: "12px",
    color: "hsl(220 15% 90%)",
  },
};

const Overview = () => (
  <div className="animate-slide-in">
    <PageHeader
      title="Overview"
      description="Your engineering health at a glance"
      actions={
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Sync All
          </Button>
          <Button size="sm" className="gap-1.5">
            <Plus className="h-3.5 w-3.5" /> New Dashboard
          </Button>
        </div>
      }
    />

    {/* KPI Cards */}
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <MetricCard title="Open Issues" value="342" change={-8} changeLabel="vs last week" icon={<CircleDot className="h-4 w-4" />} status="info" />
      <MetricCard title="Avg Cycle Time" value="4.2d" change={-12} changeLabel="improving" icon={<Clock className="h-4 w-4" />} status="success" />
      <MetricCard title="Bug Density" value="0.8%" change={3} changeLabel="vs last week" icon={<Bug className="h-4 w-4" />} status="warning" />
      <MetricCard title="Repos Synced" value="12/14" icon={<GitBranch className="h-4 w-4" />} status="success" />
    </div>

    {/* Charts Row */}
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
      {/* Issue Trend Chart */}
      <div className="lg:col-span-2 glass-panel rounded-lg p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-medium text-foreground">Issue Velocity</h3>
          <span className="text-xs text-muted-foreground">Last 7 months</span>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={issuesTrend}>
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
            <Area type="monotone" dataKey="opened" stroke="hsl(210 80% 55%)" fill="url(#openedGrad)" strokeWidth={2} />
            <Area type="monotone" dataKey="closed" stroke="hsl(152 65% 42%)" fill="url(#closedGrad)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Repo Activity */}
      <div className="glass-panel rounded-lg p-5">
        <h3 className="text-sm font-medium text-foreground mb-4">Repo Activity</h3>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={repoActivity} layout="vertical" barGap={2}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(228 15% 18%)" horizontal={false} />
            <XAxis type="number" tick={{ fontSize: 11, fill: "hsl(220 10% 55%)" }} axisLine={false} tickLine={false} />
            <YAxis dataKey="name" type="category" tick={{ fontSize: 11, fill: "hsl(220 10% 55%)" }} axisLine={false} tickLine={false} width={60} />
            <Tooltip {...chartTooltipStyle} />
            <Bar dataKey="issues" fill="hsl(175 75% 42%)" radius={[0, 3, 3, 0]} barSize={10} />
            <Bar dataKey="prs" fill="hsl(210 80% 55%)" radius={[0, 3, 3, 0]} barSize={10} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>

    {/* Recent Sync + Quick Actions */}
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2 glass-panel rounded-lg p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-medium text-foreground">Recent Sync Activity</h3>
          <button className="text-xs text-primary hover:underline flex items-center gap-1">View all <ArrowRight className="h-3 w-3" /></button>
        </div>
        <div className="space-y-2">
          {recentSync.map((s) => (
            <div key={s.repo} className="flex items-center justify-between py-2.5 px-3 rounded-md hover:bg-accent/50 transition-colors">
              <div className="flex items-center gap-3">
                <GitBranch className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-mono text-foreground">{s.repo}</span>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-xs text-muted-foreground">{s.issues} issues</span>
                <span className="text-xs text-muted-foreground">{s.time}</span>
                <StatusBadge status={s.status} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="glass-panel rounded-lg p-5">
        <h3 className="text-sm font-medium text-foreground mb-4">Quick Actions</h3>
        <div className="space-y-2">
          {[
            { icon: RefreshCw, label: "Trigger Full Sync", desc: "Re-sync all repositories" },
            { icon: Plus, label: "Create Dashboard", desc: "New project dashboard" },
            { icon: GitBranch, label: "Connect Repository", desc: "Link a GitHub repo" },
            { icon: Zap, label: "Generate Tree", desc: "Auto-organize issues" },
          ].map((action) => (
            <button
              key={action.label}
              className="w-full flex items-center gap-3 p-3 rounded-md hover:bg-accent/50 transition-colors text-left group"
            >
              <div className="h-8 w-8 rounded-md bg-primary/10 flex items-center justify-center text-primary group-hover:bg-primary/20 transition-colors">
                <action.icon className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-medium text-foreground">{action.label}</div>
                <div className="text-xs text-muted-foreground">{action.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  </div>
);

export default Overview;
