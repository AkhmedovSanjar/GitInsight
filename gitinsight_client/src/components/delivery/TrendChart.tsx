import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DeliveryTrendPointDto } from "@/services/api/types";

interface TrendChartProps {
  series: DeliveryTrendPointDto[];
}

function formatWeek(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

const TrendChart = ({ series }: TrendChartProps) => (
  <div className="rounded-[26px] border border-border/70 bg-card/75 p-4 shadow-sm">
    <div className="mb-3 flex items-center justify-between">
      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Cycle trend</div>
      <div className="text-xs text-muted-foreground">Issues opened and closed by week</div>
    </div>
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={series} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
          <CartesianGrid stroke="hsl(228 15% 22%)" strokeDasharray="3 4" />
          <XAxis
            dataKey="weekStart"
            tickFormatter={formatWeek}
            stroke="hsl(220 15% 60%)"
            fontSize={11}
          />
          <YAxis stroke="hsl(220 15% 60%)" fontSize={11} allowDecimals={false} />
          <Tooltip
            labelFormatter={formatWeek}
            contentStyle={{
              background: "hsl(228 20% 12%)",
              border: "1px solid hsl(228 15% 20%)",
              borderRadius: "8px",
              fontSize: "12px",
              color: "hsl(220 15% 90%)",
            }}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Line type="monotone" dataKey="opened" stroke="hsl(217 91% 60%)" strokeWidth={2} dot={false} name="Opened" />
          <Line type="monotone" dataKey="closed" stroke="hsl(142 70% 55%)" strokeWidth={2} dot={false} name="Closed" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  </div>
);

export default TrendChart;
