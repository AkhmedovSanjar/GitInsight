import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MultiCycleBugPointDto } from "@/services/api/types";

interface BugTrendChartProps {
  data: MultiCycleBugPointDto[];
}

const BugTrendChart = ({ data }: BugTrendChartProps) => (
  <div className="rounded-[26px] border border-border/70 bg-card/75 p-4 shadow-sm">
    <div className="mb-3 flex items-center justify-between">
      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Bug trend</div>
      <div className="text-xs text-muted-foreground">Bugs opened vs closed per cycle</div>
    </div>
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
          <CartesianGrid stroke="hsl(228 15% 22%)" strokeDasharray="3 4" />
          <XAxis dataKey="cycleName" stroke="hsl(220 15% 60%)" fontSize={11} />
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
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar dataKey="bugsOpened" fill="hsl(0 75% 60%)" radius={[6, 6, 0, 0]} name="Opened" />
          <Bar dataKey="bugsClosed" fill="hsl(142 70% 55%)" radius={[6, 6, 0, 0]} name="Closed" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  </div>
);

export default BugTrendChart;
