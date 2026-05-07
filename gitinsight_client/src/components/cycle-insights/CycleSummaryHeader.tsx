import { CalendarDays, Flag, Snowflake } from "lucide-react";
import type { CycleSummaryDto } from "@/services/api/types";

interface CycleSummaryHeaderProps {
  cycle: CycleSummaryDto;
}

function formatDate(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

const CycleSummaryHeader = ({ cycle }: CycleSummaryHeaderProps) => (
  <div className="flex flex-wrap items-center gap-2 rounded-[20px] border border-border/70 bg-card/75 px-4 py-2.5 shadow-sm">
    <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Cycle</span>
    <span className="text-sm font-semibold text-foreground">{cycle.name}</span>
    <span className="ml-auto inline-flex flex-wrap items-center gap-2">
      <Chip icon={<CalendarDays className="h-3.5 w-3.5" />} label="Feature start" value={formatDate(cycle.featureStartUtc)} />
      <Chip icon={<Flag className="h-3.5 w-3.5" />} label="Feature end" value={formatDate(cycle.featureEndUtc)} />
      <Chip icon={<Snowflake className="h-3.5 w-3.5" />} label="Cooldown end" value={formatDate(cycle.cooldownEndUtc)} />
    </span>
  </div>
);

const Chip = ({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) => (
  <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/50 px-2.5 py-1 text-[11px] text-muted-foreground">
    {icon}
    <span className="uppercase tracking-wider">{label}:</span>
    <span className="font-medium text-foreground tabular-nums">{value}</span>
  </span>
);

export default CycleSummaryHeader;
