import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TasksVsBugsRatioPointDto } from "@/services/api/types";

interface RatioChartProps {
  data: TasksVsBugsRatioPointDto[];
}

const RatioChart = ({ data }: RatioChartProps) => {
  const chartData = data.map((point) => {
    const total = point.tasksClosed + point.bugsClosed;
    const tasksPct = total === 0 ? 0 : Math.round((point.tasksClosed / total) * 1000) / 10;
    const bugsPct = total === 0 ? 0 : Math.round((point.bugsClosed / total) * 1000) / 10;
    return {
      cycleName: point.cycleName,
      tasksPct,
      bugsPct,
      total,
    };
  });

  return (
    <div className="rounded-[26px] border border-border/70 bg-card/75 p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Tasks vs bugs ratio</div>
        <div className="text-xs text-muted-foreground">% of closed work per cycle</div>
      </div>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
            <CartesianGrid stroke="hsl(228 15% 22%)" strokeDasharray="3 4" />
            <XAxis dataKey="cycleName" stroke="hsl(220 15% 60%)" fontSize={11} />
            <YAxis stroke="hsl(220 15% 60%)" fontSize={11} unit="%" domain={[0, 100]} />
            <Tooltip
              formatter={(value: number, name: string) => [`${value.toFixed(1)}%`, name]}
              contentStyle={{
                background: "hsl(228 20% 12%)",
                border: "1px solid hsl(228 15% 20%)",
                borderRadius: "8px",
                fontSize: "12px",
                color: "hsl(220 15% 90%)",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Bar dataKey="tasksPct" stackId="ratio" fill="hsl(217 91% 60%)" radius={[0, 0, 0, 0]} name="Tasks %" />
            <Bar dataKey="bugsPct" stackId="ratio" fill="hsl(0 75% 60%)" radius={[6, 6, 0, 0]} name="Bugs %" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default RatioChart;
