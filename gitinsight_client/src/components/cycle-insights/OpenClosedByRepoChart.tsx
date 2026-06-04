import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CycleRepoBreakdownDto } from "@/services/api/types";

interface OpenClosedByRepoChartProps {
  rows: CycleRepoBreakdownDto[];
}

const COLORS = {
  tasksOpen: "hsl(214 75% 55%)",
  tasksClosed: "hsl(24 90% 60%)",
  bugsOpen: "hsl(140 55% 50%)",
  bugsClosed: "hsl(195 70% 55%)",
};

const OpenClosedByRepoChart = ({ rows }: OpenClosedByRepoChartProps) => {
  const data = rows.map((row) => ({
    repo: row.repositoryFullName.split("/").pop() ?? row.repositoryFullName,
    "Tasks opened": row.tasksOpen,
    "Tasks closed": row.tasksClosed,
    "Bugs opened": row.bugsOpen,
    "Bugs closed": row.bugsClosed,
  }));

  return (
    <div className="rounded-[22px] border border-border/70 bg-card/75 p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between">
        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Opened / Closed Tasks and Bugs by Repo</div>
        <div className="text-[11px] text-muted-foreground">Cycle-window counts</div>
      </div>
      <div className="h-72">
        {data.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-muted-foreground">No repos in scope.</div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
              <CartesianGrid stroke="hsl(228 15% 22%)" strokeDasharray="3 4" />
              <XAxis dataKey="repo" stroke="hsl(220 15% 60%)" fontSize={11} interval={0} angle={-15} textAnchor="end" height={50} />
              <YAxis stroke="hsl(220 15% 60%)" fontSize={11} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  background: "hsl(228 20% 12%)",
                  border: "1px solid hsl(228 15% 20%)",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "hsl(220 15% 90%)",
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="Tasks opened" fill={COLORS.tasksOpen} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Tasks closed" fill={COLORS.tasksClosed} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Bugs opened" fill={COLORS.bugsOpen} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Bugs closed" fill={COLORS.bugsClosed} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

export default OpenClosedByRepoChart;
