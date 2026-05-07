import { Bug, CheckCircle2, CircleDashed, ClipboardList, ListChecks, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import type { BucketCountsDto, DeliveryCardBucketsDto, DeliveryCardsDto } from "@/services/api/types";

interface KpiCardsProps {
  data: DeliveryCardsDto;
  buckets: DeliveryCardBucketsDto;
}

type Tone = "info" | "success" | "neutral" | "destructive" | "warning";

const KpiCards = ({ data, buckets }: KpiCardsProps) => (
  <div className="grid gap-3 md:grid-cols-3">
    <KpiCard title="Tasks open" value={data.tasksOpen} icon={<ClipboardList className="h-4 w-4" />} tone="info" buckets={buckets.tasksOpen} />
    <KpiCard title="Tasks closed" value={data.tasksClosed} icon={<CheckCircle2 className="h-4 w-4" />} tone="success" buckets={buckets.tasksClosed} />
    <KpiCard title="Tasks total" value={data.tasksTotal} icon={<ListChecks className="h-4 w-4" />} tone="neutral" buckets={buckets.tasksTotal} />
    <KpiCard title="Bugs open" value={data.bugsOpen} icon={<Bug className="h-4 w-4" />} tone="destructive" buckets={buckets.bugsOpen} />
    <KpiCard title="Bugs closed" value={data.bugsClosed} icon={<ShieldAlert className="h-4 w-4" />} tone="warning" buckets={buckets.bugsClosed} />
    <KpiCard title="Bugs total" value={data.bugsTotal} icon={<CircleDashed className="h-4 w-4" />} tone="neutral" buckets={buckets.bugsTotal} />
  </div>
);

interface KpiCardProps {
  title: string;
  value: number;
  icon: ReactNode;
  tone: Tone;
  buckets: BucketCountsDto;
}

const toneStyles: Record<Tone, { iconWrap: string; value: string }> = {
  info: { iconWrap: "bg-sky-500/10 text-sky-300", value: "text-foreground" },
  success: { iconWrap: "bg-emerald-500/10 text-emerald-300", value: "text-foreground" },
  neutral: { iconWrap: "bg-muted/40 text-muted-foreground", value: "text-foreground" },
  destructive: { iconWrap: "bg-rose-500/10 text-rose-300", value: "text-foreground" },
  warning: { iconWrap: "bg-amber-500/10 text-amber-300", value: "text-foreground" },
};

const KpiCard = ({ title, value, icon, tone, buckets }: KpiCardProps) => {
  const styles = toneStyles[tone];
  return (
    <div className="rounded-[22px] border border-border/70 bg-card/75 px-4 py-3 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{title}</div>
          <div className={`mt-1 text-3xl font-semibold leading-none tabular-nums ${styles.value}`}>{value}</div>
        </div>
        <div className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl ${styles.iconWrap}`}>{icon}</div>
      </div>
      <BucketRow buckets={buckets} />
    </div>
  );
};

const BucketRow = ({ buckets }: { buckets: BucketCountsDto }) => (
  <div className="mt-3 grid grid-cols-5 gap-1.5">
    <BucketChip label="7d" value={buckets.days7} />
    <BucketChip label="2w" value={buckets.days14} />
    <BucketChip label="4w" value={buckets.days28} />
    <BucketChip label="6w" value={buckets.days42} />
    <BucketChip label="8w" value={buckets.days56} />
  </div>
);

const BucketChip = ({ label, value }: { label: string; value: number }) => (
  <div className="flex flex-col items-center rounded-lg border border-border/50 bg-background/40 px-1.5 py-1">
    <span className="text-sm font-semibold leading-none tabular-nums">{value}</span>
    <span className="mt-0.5 text-[9px] uppercase tracking-wider text-muted-foreground">{label}</span>
  </div>
);

export default KpiCards;
