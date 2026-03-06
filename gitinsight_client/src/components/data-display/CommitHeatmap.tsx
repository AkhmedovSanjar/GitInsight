import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface CommitHeatmapProps {
  data: { date: string; commits: number }[];
  weeks?: number;
}

const DAYS = ["", "Mon", "", "Wed", "", "Fri", ""];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function getIntensity(count: number, max: number): string {
  if (count === 0) return "bg-muted";
  const ratio = count / Math.max(max, 1);
  if (ratio < 0.25) return "bg-primary/25";
  if (ratio < 0.5) return "bg-primary/50";
  if (ratio < 0.75) return "bg-primary/75";
  return "bg-primary";
}

export default function CommitHeatmap({ data, weeks = 52 }: CommitHeatmapProps) {
  const { grid, max, monthLabels } = useMemo(() => {
    const commitMap = new Map<string, number>();
    for (const d of data) {
      commitMap.set(d.date, (commitMap.get(d.date) ?? 0) + d.commits);
    }

    const today = new Date();
    const totalDays = weeks * 7;
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - totalDays + 1);

    // Align to Sunday
    const dayOfWeek = startDate.getDay();
    startDate.setDate(startDate.getDate() - dayOfWeek);

    const grid: { date: string; count: number; dayOfWeek: number }[][] = [];
    let maxVal = 0;
    const monthLabels: { label: string; weekIndex: number }[] = [];
    let lastMonth = -1;

    const current = new Date(startDate);
    let weekIndex = 0;

    while (current <= today || grid.length < weeks) {
      const week: { date: string; count: number; dayOfWeek: number }[] = [];
      for (let dow = 0; dow < 7; dow++) {
        const dateStr = current.toISOString().slice(0, 10);
        const count = commitMap.get(dateStr) ?? 0;
        if (count > maxVal) maxVal = count;

        const month = current.getMonth();
        if (month !== lastMonth && dow === 0) {
          monthLabels.push({ label: MONTHS[month], weekIndex });
          lastMonth = month;
        }

        week.push({ date: dateStr, count, dayOfWeek: dow });
        current.setDate(current.getDate() + 1);
      }
      grid.push(week);
      weekIndex++;
      if (grid.length >= weeks + 2) break;
    }

    return { grid, max: maxVal, monthLabels };
  }, [data, weeks]);

  const totalCommits = data.reduce((s, d) => s + d.commits, 0);

  return (
    <div className="glass-panel rounded-lg p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-foreground">Commit Activity</h3>
        <span className="text-xs text-muted-foreground">{totalCommits.toLocaleString()} commits in the last {weeks} weeks</span>
      </div>
      <div className="overflow-x-auto">
        <div className="inline-flex flex-col gap-0.5">
          {/* Month labels */}
          <div className="flex ml-8">
            {monthLabels.map((m, i) => (
              <span
                key={i}
                className="text-[10px] text-muted-foreground"
                style={{ position: "relative", left: `${m.weekIndex * 13}px` }}
              >
                {m.label}
              </span>
            ))}
          </div>
          <div className="flex gap-0.5">
            {/* Day labels */}
            <div className="flex flex-col gap-0.5 mr-1">
              {DAYS.map((d, i) => (
                <div key={i} className="h-[11px] w-6 flex items-center justify-end">
                  <span className="text-[9px] text-muted-foreground">{d}</span>
                </div>
              ))}
            </div>
            {/* Grid */}
            {grid.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-0.5">
                {week.map((day) => (
                  <Tooltip key={day.date}>
                    <TooltipTrigger asChild>
                      <div
                        className={cn("h-[11px] w-[11px] rounded-[2px] transition-colors", getIntensity(day.count, max))}
                      />
                    </TooltipTrigger>
                    <TooltipContent side="top" className="text-xs">
                      <strong>{day.count}</strong> commits on {day.date}
                    </TooltipContent>
                  </Tooltip>
                ))}
              </div>
            ))}
          </div>
          {/* Legend */}
          <div className="flex items-center gap-1 mt-2 ml-8">
            <span className="text-[10px] text-muted-foreground mr-1">Less</span>
            <div className="h-[11px] w-[11px] rounded-[2px] bg-muted" />
            <div className="h-[11px] w-[11px] rounded-[2px] bg-primary/25" />
            <div className="h-[11px] w-[11px] rounded-[2px] bg-primary/50" />
            <div className="h-[11px] w-[11px] rounded-[2px] bg-primary/75" />
            <div className="h-[11px] w-[11px] rounded-[2px] bg-primary" />
            <span className="text-[10px] text-muted-foreground ml-1">More</span>
          </div>
        </div>
      </div>
    </div>
  );
}
