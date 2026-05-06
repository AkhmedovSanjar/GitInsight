import { Clock } from "lucide-react";
import type { AgingBucketsDto } from "@/services/api/types";

interface AgingCardProps {
  data: AgingBucketsDto;
}

const AgingCard = ({ data }: AgingCardProps) => {
  const total = data.bucket0To7 + data.bucket8To30 + data.bucket30Plus;

  return (
    <div className="rounded-[26px] border border-border/70 bg-card/75 p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-muted-foreground" />
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Open issue aging</span>
        </div>
        <span className="text-xs text-muted-foreground">{total} open</span>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Bucket label="0-7 days" value={data.bucket0To7} tone="ok" />
        <Bucket label="8-30 days" value={data.bucket8To30} tone="warn" />
        <Bucket label="30+ days" value={data.bucket30Plus} tone="alert" />
      </div>
    </div>
  );
};

interface BucketProps {
  label: string;
  value: number;
  tone: "ok" | "warn" | "alert";
}

const Bucket = ({ label, value, tone }: BucketProps) => {
  const ringByTone =
    tone === "ok"
      ? "ring-emerald-500/30 text-emerald-300"
      : tone === "warn"
        ? "ring-amber-500/30 text-amber-300"
        : "ring-rose-500/30 text-rose-300";

  return (
    <div className={`rounded-2xl border border-border/60 bg-background/40 px-4 py-3 ring-1 ${ringByTone}`}>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
    </div>
  );
};

export default AgingCard;
