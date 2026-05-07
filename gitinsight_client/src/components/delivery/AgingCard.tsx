import { Clock } from "lucide-react";
import type { AgingBucketsDto } from "@/services/api/types";

interface AgingCardProps {
  data: AgingBucketsDto;
}

const AgingCard = ({ data }: AgingCardProps) => {
  const headline = data.totalOpen;

  return (
    <div className="rounded-[22px] border border-border/70 bg-card/75 px-4 py-3 shadow-sm">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Open issue aging</span>
        </div>
        <span className="text-[11px] text-muted-foreground tabular-nums">{headline} open</span>
      </div>
      <div className="grid grid-cols-5 gap-2">
        <Bucket label="≤ 7d" value={data.days7} tone={0} />
        <Bucket label="≤ 2w" value={data.days14} tone={1} />
        <Bucket label="≤ 4w" value={data.days28} tone={2} />
        <Bucket label="≤ 6w" value={data.days42} tone={3} />
        <Bucket label="≤ 8w" value={data.days56} tone={4} />
      </div>
    </div>
  );
};

interface BucketProps {
  label: string;
  value: number;
  tone: 0 | 1 | 2 | 3 | 4;
}

const Bucket = ({ label, value, tone }: BucketProps) => {
  const ringByTone = [
    "ring-emerald-500/30 text-emerald-300",
    "ring-emerald-500/20 text-emerald-200",
    "ring-amber-500/25 text-amber-200",
    "ring-orange-500/25 text-orange-200",
    "ring-rose-500/30 text-rose-300",
  ][tone];

  return (
    <div className={`rounded-xl border border-border/60 bg-background/40 px-2.5 py-2 ring-1 ${ringByTone}`}>
      <div className="text-lg font-semibold leading-tight tabular-nums">{value}</div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
    </div>
  );
};

export default AgingCard;
