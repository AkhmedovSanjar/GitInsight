import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { CycleTypeSummaryDto } from "@/services/api/types";

interface CycleCompositionPanelProps {
  type: CycleTypeSummaryDto;
}

const TASK_COLOR = "hsl(214 75% 55%)";
const BUG_COLOR = "hsl(24 90% 60%)";

function pct(num: number, denom: number): string {
  if (denom <= 0) return "—";
  return ((num / denom) * 100).toFixed(1) + "%";
}

const CycleCompositionPanel = ({ type }: CycleCompositionPanelProps) => {
  const { tasksTotal, bugsTotal, openAtEndTasks, openAtEndBugs } = type;
  const total = tasksTotal + bugsTotal;
  const openTotal = openAtEndTasks + openAtEndBugs;

  const pieData = [
    { name: "Tasks", value: tasksTotal, fill: TASK_COLOR },
    { name: "Bugs", value: bugsTotal, fill: BUG_COLOR },
  ];

  return (
    <div className="grid gap-3 lg:grid-cols-3">
      {/* Pie */}
      <div className="rounded-[22px] border border-border/70 bg-card/75 p-4 shadow-sm">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Tasks vs Bugs (%)</span>
          <span className="text-[11px] text-muted-foreground tabular-nums">{total} total</span>
        </div>
        <div className="h-44">
          {total === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">No issues in cycle.</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip
                  contentStyle={{
                    background: "hsl(228 20% 12%)",
                    border: "1px solid hsl(228 15% 20%)",
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: "hsl(220 15% 90%)",
                  }}
                />
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={36} outerRadius={64} stroke="none">
                  {pieData.map((slice, idx) => (
                    <Cell key={idx} fill={slice.fill} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Type counts */}
      <div className="rounded-[22px] border border-border/70 bg-card/75 p-4 shadow-sm">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Type</div>
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Tasks" value={tasksTotal} percent={pct(tasksTotal, total)} accent={TASK_COLOR} />
          <Stat label="Bugs" value={bugsTotal} percent={pct(bugsTotal, total)} accent={BUG_COLOR} />
        </div>
      </div>

      {/* Total summary */}
      <div className="rounded-[22px] border border-border/70 bg-card/75 p-4 shadow-sm">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Total summary</div>
        <table className="w-full text-xs">
          <thead>
            <tr className="text-[10px] uppercase tracking-wider text-muted-foreground">
              <th className="pb-1 text-left font-normal">Row</th>
              <th className="pb-1 text-right font-normal">Tasks</th>
              <th className="pb-1 text-right font-normal">Bugs</th>
              <th className="pb-1 text-right font-normal">Total</th>
              <th className="pb-1 text-right font-normal">Bug %</th>
            </tr>
          </thead>
          <tbody className="text-foreground">
            <tr className="border-t border-border/60">
              <td className="py-1.5 font-medium">All issues</td>
              <td className="py-1.5 text-right tabular-nums">{tasksTotal}</td>
              <td className="py-1.5 text-right tabular-nums">{bugsTotal}</td>
              <td className="py-1.5 text-right tabular-nums">{total}</td>
              <td className="py-1.5 text-right tabular-nums">{pct(bugsTotal, total)}</td>
            </tr>
            <tr className="border-t border-border/60">
              <td className="py-1.5 font-medium">Open at end</td>
              <td className="py-1.5 text-right tabular-nums">{openAtEndTasks}</td>
              <td className="py-1.5 text-right tabular-nums">{openAtEndBugs}</td>
              <td className="py-1.5 text-right tabular-nums">{openTotal}</td>
              <td className="py-1.5 text-right tabular-nums">{pct(openAtEndBugs, openTotal)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};

const Stat = ({ label, value, percent, accent }: { label: string; value: number; percent: string; accent: string }) => (
  <div className="rounded-xl border border-border/60 bg-background/40 px-3 py-2.5">
    <div className="flex items-center gap-1.5">
      <span className="h-2 w-2 rounded-full" style={{ background: accent }} aria-hidden />
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</span>
    </div>
    <div className="mt-1 flex items-baseline gap-2">
      <span className="text-2xl font-semibold leading-none tabular-nums text-foreground">{value}</span>
      <span className="text-xs text-muted-foreground tabular-nums">{percent}</span>
    </div>
  </div>
);

export default CycleCompositionPanel;
