import PageHeader from "@/components/layout/PageHeader";
import MetricCard from "@/components/data-display/MetricCard";
import { Button } from "@/components/ui/button";
import { Download, TrendingUp, Clock, Bug, Zap } from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
  BarChart, Bar,
} from "recharts";

const velocityData = [
  { week: "W1", velocity: 42 }, { week: "W2", velocity: 38 }, { week: "W3", velocity: 51 },
  { week: "W4", velocity: 45 }, { week: "W5", velocity: 55 }, { week: "W6", velocity: 48 },
  { week: "W7", velocity: 62 }, { week: "W8", velocity: 58 },
];

const cycleTimeData = [
  { range: "<1d", count: 45 }, { range: "1-3d", count: 78 }, { range: "3-7d", count: 56 },
  { range: "1-2w", count: 34 }, { range: "2-4w", count: 12 }, { range: ">4w", count: 5 },
];

const issuesByLabel = [
  { name: "Bug", value: 35, color: "hsl(0 72% 55%)" },
  { name: "Enhancement", value: 28, color: "hsl(210 80% 55%)" },
  { name: "Task", value: 20, color: "hsl(175 75% 42%)" },
  { name: "Docs", value: 10, color: "hsl(152 65% 42%)" },
  { name: "Other", value: 7, color: "hsl(220 10% 55%)" },
];

const tooltipStyle = {
  contentStyle: {
    background: "hsl(228 20% 12%)",
    border: "1px solid hsl(228 15% 20%)",
    borderRadius: "8px",
    fontSize: "12px",
    color: "hsl(220 15% 90%)",
  },
};

const Analytics = () => (
  <div className="animate-slide-in">
    <PageHeader
      title="Analytics"
      description="Engineering metrics and performance insights"
      actions={
        <Button variant="outline" size="sm" className="gap-1.5"><Download className="h-3.5 w-3.5" /> Export</Button>
      }
    />

    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <MetricCard title="Velocity" value="58" change={12} changeLabel="vs last period" icon={<TrendingUp className="h-4 w-4" />} status="success" />
      <MetricCard title="Avg Cycle Time" value="3.8d" change={-15} changeLabel="faster" icon={<Clock className="h-4 w-4" />} status="success" />
      <MetricCard title="Bug Rate" value="12%" change={-3} icon={<Bug className="h-4 w-4" />} status="success" />
      <MetricCard title="Throughput" value="142" change={8} changeLabel="issues/week" icon={<Zap className="h-4 w-4" />} status="info" />
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
      {/* Velocity Chart */}
      <div className="glass-panel rounded-lg p-5">
        <h3 className="text-sm font-medium text-foreground mb-4">Team Velocity</h3>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={velocityData}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(228 15% 18%)" />
            <XAxis dataKey="week" tick={{ fontSize: 11, fill: "hsl(220 10% 55%)" }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: "hsl(220 10% 55%)" }} axisLine={false} tickLine={false} />
            <Tooltip {...tooltipStyle} />
            <Line type="monotone" dataKey="velocity" stroke="hsl(175 75% 42%)" strokeWidth={2.5} dot={{ fill: "hsl(175 75% 42%)", r: 4 }} activeDot={{ r: 6 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Cycle Time Distribution */}
      <div className="glass-panel rounded-lg p-5">
        <h3 className="text-sm font-medium text-foreground mb-4">Cycle Time Distribution</h3>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={cycleTimeData}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(228 15% 18%)" />
            <XAxis dataKey="range" tick={{ fontSize: 11, fill: "hsl(220 10% 55%)" }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: "hsl(220 10% 55%)" }} axisLine={false} tickLine={false} />
            <Tooltip {...tooltipStyle} />
            <Bar dataKey="count" fill="hsl(210 80% 55%)" radius={[4, 4, 0, 0]} barSize={32} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>

    {/* Issues by Label */}
    <div className="glass-panel rounded-lg p-5">
      <h3 className="text-sm font-medium text-foreground mb-4">Issues by Category</h3>
      <div className="flex items-center gap-8">
        <ResponsiveContainer width={200} height={200}>
          <PieChart>
            <Pie data={issuesByLabel} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={85} strokeWidth={0}>
              {issuesByLabel.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip {...tooltipStyle} />
          </PieChart>
        </ResponsiveContainer>
        <div className="space-y-2">
          {issuesByLabel.map((entry) => (
            <div key={entry.name} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: entry.color }} />
              <span className="text-sm text-foreground">{entry.name}</span>
              <span className="text-sm text-muted-foreground">{entry.value}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

export default Analytics;
