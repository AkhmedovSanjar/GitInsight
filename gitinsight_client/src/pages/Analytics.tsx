import { useMemo, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import MetricCard from "@/components/data-display/MetricCard";
import { Button } from "@/components/ui/button";
import { Download, TrendingUp, Clock, Bug, Zap } from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
  BarChart, Bar,
} from "recharts";
import { useRepositories, useRepositoryAnalytics } from "@/hooks/useGitInsight";
import { gitInsightApi } from "@/services/api/gitInsightApi";

const tooltipStyle = {
  contentStyle: {
    background: "hsl(228 20% 12%)",
    border: "1px solid hsl(228 15% 20%)",
    borderRadius: "8px",
    fontSize: "12px",
    color: "hsl(220 15% 90%)",
  },
};

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

const Analytics = () => {
  const repositoriesQuery = useRepositories();
  const [repoId, setRepoId] = useState("");
  const [from, setFrom] = useState(new Date(Date.now() - 56 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));

  const selectedRepoId = repoId || repositoriesQuery.data?.[0]?.id;
  const analytics = useRepositoryAnalytics(selectedRepoId, from, to);

  const pieData = useMemo(() => {
    const total = analytics.bugDensity?.totalCount || 0;
    const bugs = analytics.bugDensity?.bugCount || 0;
    const nonBugs = Math.max(0, total - bugs);

    if (total === 0) {
      return [
        { name: "No Data", value: 100, color: "hsl(220 10% 35%)" },
      ];
    }

    return [
      { name: "Bug", value: bugs, color: "hsl(0 72% 55%)" },
      { name: "Non-Bug", value: nonBugs, color: "hsl(175 75% 42%)" },
    ];
  }, [analytics.bugDensity]);

  const cycleBars = useMemo(() => {
    const c = analytics.cycleTime;
    if (!c) {
      return [];
    }

    return [
      { range: "Average", count: Number(c.averageDays.toFixed(2)) },
      { range: "Median", count: Number(c.medianDays.toFixed(2)) },
      { range: "P90", count: Number(c.p90Days.toFixed(2)) },
    ];
  }, [analytics.cycleTime]);

  return (
    <div className="animate-slide-in">
      <PageHeader
        title="Analytics"
        description="Engineering metrics and performance insights"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              disabled={!selectedRepoId}
              onClick={async () => {
                const blob = await gitInsightApi.exportAnalytics("csv", selectedRepoId!, from, to);
                downloadBlob(blob, `analytics-${selectedRepoId}.csv`);
              }}
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              disabled={!selectedRepoId}
              onClick={async () => {
                const blob = await gitInsightApi.exportAnalytics("pdf", selectedRepoId!, from, to);
                downloadBlob(blob, `analytics-${selectedRepoId}.pdf`);
              }}
            >
              <Download className="h-3.5 w-3.5" /> PDF
            </Button>
          </div>
        }
      />

      <div className="flex items-center gap-3 mb-4">
        <select
          className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground"
          value={selectedRepoId || ""}
          onChange={(event) => setRepoId(event.target.value)}
        >
          {(repositoriesQuery.data || []).map((repo) => (
            <option key={repo.id} value={repo.id}>{repo.fullName}</option>
          ))}
        </select>
        <input value={from} onChange={(e) => setFrom(e.target.value)} type="date" className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground" />
        <input value={to} onChange={(e) => setTo(e.target.value)} type="date" className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <MetricCard title="Health Score" value={analytics.health ? analytics.health.score.toFixed(1) : "-"} icon={<TrendingUp className="h-4 w-4" />} status="success" />
        <MetricCard title="Avg Cycle Time" value={analytics.cycleTime ? `${analytics.cycleTime.averageDays.toFixed(1)}d` : "-"} icon={<Clock className="h-4 w-4" />} status="info" />
        <MetricCard title="Bug Ratio" value={analytics.bugDensity ? `${(analytics.bugDensity.ratio * 100).toFixed(1)}%` : "-"} icon={<Bug className="h-4 w-4" />} status="warning" />
        <MetricCard title="Throughput" value={analytics.velocity.reduce((acc, point) => acc + point.issuesClosed, 0).toString()} icon={<Zap className="h-4 w-4" />} status="success" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <div className="glass-panel rounded-lg p-5">
          <h3 className="text-sm font-medium text-foreground mb-4">Team Velocity</h3>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={analytics.velocity}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(228 15% 18%)" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(220 10% 55%)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(220 10% 55%)" }} axisLine={false} tickLine={false} />
              <Tooltip {...tooltipStyle} />
              <Line type="monotone" dataKey="issuesOpened" stroke="hsl(210 80% 55%)" strokeWidth={2.5} dot={{ fill: "hsl(210 80% 55%)", r: 3 }} />
              <Line type="monotone" dataKey="issuesClosed" stroke="hsl(175 75% 42%)" strokeWidth={2.5} dot={{ fill: "hsl(175 75% 42%)", r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-panel rounded-lg p-5">
          <h3 className="text-sm font-medium text-foreground mb-4">Cycle Time Distribution</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={cycleBars}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(228 15% 18%)" />
              <XAxis dataKey="range" tick={{ fontSize: 11, fill: "hsl(220 10% 55%)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(220 10% 55%)" }} axisLine={false} tickLine={false} />
              <Tooltip {...tooltipStyle} />
              <Bar dataKey="count" fill="hsl(210 80% 55%)" radius={[4, 4, 0, 0]} barSize={42} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="glass-panel rounded-lg p-5">
        <h3 className="text-sm font-medium text-foreground mb-4">Issues by Category</h3>
        <div className="flex items-center gap-8">
          <ResponsiveContainer width={220} height={200}>
            <PieChart>
              <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={85} strokeWidth={0}>
                {pieData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip {...tooltipStyle} />
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-2">
            {pieData.map((entry) => (
              <div key={entry.name} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: entry.color }} />
                <span className="text-sm text-foreground">{entry.name}</span>
                <span className="text-sm text-muted-foreground">{entry.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Analytics;
