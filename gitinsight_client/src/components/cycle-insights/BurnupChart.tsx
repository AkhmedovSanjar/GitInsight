import { Area, CartesianGrid, ComposedChart, Legend, Line, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CycleBurnupDto } from "@/services/api/types";

interface BurnupChartProps {
  data: CycleBurnupDto;
}

const BurnupChart = ({ data }: BurnupChartProps) => {
  const chartData = data.days.map((day) => ({
    dayIndex: day.dayIndex,
    label: `Day ${day.dayIndex + 1}`,
    scope: day.scopeCumulative,
    closed: day.closedCumulative,
  }));

  const lastIndex = chartData.length > 0 ? chartData[chartData.length - 1].dayIndex : 0;
  const cooldownStart = data.cooldownStartDayIndex;

  return (
    <div className="rounded-[26px] border border-border/70 bg-card/75 p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Cycle burnup</div>
        <div className="text-xs text-muted-foreground">Tasks scope vs closed across the cycle</div>
      </div>
      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
            <CartesianGrid stroke="hsl(228 15% 22%)" strokeDasharray="3 4" />
            <XAxis dataKey="dayIndex" stroke="hsl(220 15% 60%)" fontSize={11} tickFormatter={(v) => `D${Number(v) + 1}`} />
            <YAxis stroke="hsl(220 15% 60%)" fontSize={11} allowDecimals={false} />
            <Tooltip
              labelFormatter={(value) => `Day ${Number(value) + 1}`}
              contentStyle={{
                background: "hsl(228 20% 12%)",
                border: "1px solid hsl(228 15% 20%)",
                borderRadius: "8px",
                fontSize: "12px",
                color: "hsl(220 15% 90%)",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            {cooldownStart < lastIndex && (
              <ReferenceArea
                x1={cooldownStart}
                x2={lastIndex}
                fill="hsl(35 90% 55%)"
                fillOpacity={0.08}
                stroke="hsl(35 90% 55%)"
                strokeOpacity={0.3}
                strokeDasharray="3 3"
                label={{ value: "Cooldown", position: "insideTopRight", fill: "hsl(35 90% 65%)", fontSize: 11 }}
              />
            )}
            <Area type="monotone" dataKey="scope" stroke="hsl(217 91% 60%)" strokeWidth={2} fill="hsl(217 91% 60%)" fillOpacity={0.18} name="Scope" />
            <Line type="monotone" dataKey="closed" stroke="hsl(142 70% 55%)" strokeWidth={2} dot={false} name="Closed" />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default BurnupChart;
