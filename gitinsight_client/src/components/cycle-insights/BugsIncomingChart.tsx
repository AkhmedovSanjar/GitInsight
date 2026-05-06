import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { BugsIncomingPointDto } from "@/services/api/types";

interface BugsIncomingChartProps {
  data: BugsIncomingPointDto[];
}

const BugsIncomingChart = ({ data }: BugsIncomingChartProps) => {
  const chartData = data.map((point) => ({
    weekIndex: point.weekIndex,
    label: `W${point.weekIndex}`,
    bugsCreated: point.bugsCreated,
  }));

  return (
    <div className="rounded-[26px] border border-border/70 bg-card/75 p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Bugs incoming</div>
        <div className="text-xs text-muted-foreground">Bugs created per week of cycle</div>
      </div>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
            <CartesianGrid stroke="hsl(228 15% 22%)" strokeDasharray="3 4" />
            <XAxis dataKey="label" stroke="hsl(220 15% 60%)" fontSize={11} />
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
            <Bar dataKey="bugsCreated" fill="hsl(0 75% 60%)" radius={[6, 6, 0, 0]} name="Bugs created" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default BugsIncomingChart;
