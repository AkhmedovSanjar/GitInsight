import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CycleRepoBreakdownDto } from "@/services/api/types";

interface TaskBugRatioByRepoChartProps {
  rows: CycleRepoBreakdownDto[];
}

const TASK_COLOR = "hsl(214 75% 55%)";
const BUG_COLOR = "hsl(24 90% 60%)";

const TaskBugRatioByRepoChart = ({ rows }: TaskBugRatioByRepoChartProps) => {
  const data = rows.map((row) => {
    const taskTotal = row.tasksOpen + row.tasksClosed;
    const bugTotal = row.bugsOpen + row.bugsClosed;
    const total = taskTotal + bugTotal;
    const taskPct = total > 0 ? (taskTotal / total) * 100 : 0;
    const bugPct = total > 0 ? (bugTotal / total) * 100 : 0;
    return {
      repo: row.repositoryFullName.split("/").pop() ?? row.repositoryFullName,
      "Task %": Number(taskPct.toFixed(1)),
      "Bug %": Number(bugPct.toFixed(1)),
    };
  });

  return (
    <div className="rounded-[22px] border border-border/70 bg-card/75 p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between">
        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Task % vs Bug % by Repo</div>
        <div className="text-[11px] text-muted-foreground">Within-repo composition</div>
      </div>
      <div className="h-72">
        {data.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-muted-foreground">No repos in scope.</div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
              <CartesianGrid stroke="hsl(228 15% 22%)" strokeDasharray="3 4" />
              <XAxis dataKey="repo" stroke="hsl(220 15% 60%)" fontSize={11} interval={0} angle={-15} textAnchor="end" height={50} />
              <YAxis stroke="hsl(220 15% 60%)" fontSize={11} domain={[0, 100]} unit="%" />
              <Tooltip
                contentStyle={{
                  background: "hsl(228 20% 12%)",
                  border: "1px solid hsl(228 15% 20%)",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "hsl(220 15% 90%)",
                }}
                formatter={(value: number) => `${value}%`}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="Task %" fill={TASK_COLOR} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Bug %" fill={BUG_COLOR} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

export default TaskBugRatioByRepoChart;
