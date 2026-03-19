import { ReactNode } from "react";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import SparkLine from "./SparkLine";

interface MetricCardProps {
  title: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  icon?: ReactNode;
  status?: "success" | "warning" | "destructive" | "info" | "neutral";
  sparkData?: number[];
}

const statusClasses = {
  success: "border-emerald-500/20 bg-emerald-500/10 text-emerald-200",
  warning: "border-amber-500/20 bg-amber-500/10 text-amber-200",
  destructive: "border-destructive/20 bg-destructive/10 text-destructive",
  info: "border-primary/20 bg-primary/10 text-primary",
  neutral: "border-border/70 bg-background/70 text-muted-foreground",
};

const MetricCard = ({ title, value, change, changeLabel, icon, status = "neutral", sparkData }: MetricCardProps) => {
  const TrendIcon = change && change > 0 ? TrendingUp : change && change < 0 ? TrendingDown : Minus;
  const trendColor = change && change > 0 ? "text-success" : change && change < 0 ? "text-destructive" : "text-muted-foreground";

  return (
    <div className="rounded-[26px] border border-border/70 bg-card/75 p-5 shadow-sm transition-colors hover:border-primary/30">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">{title}</div>
          <div className="mt-3 flex items-end gap-3">
            <span className="text-3xl font-semibold tracking-tight text-foreground">{value}</span>
            {change !== undefined && (
              <span className={`mb-1 inline-flex items-center gap-1 text-xs font-medium ${trendColor}`}>
                <TrendIcon className="h-3 w-3" />
                {Math.abs(change)}%
                {changeLabel && <span className="text-muted-foreground">{changeLabel}</span>}
              </span>
            )}
          </div>
        </div>
        {icon && (
          <div className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl border ${statusClasses[status]}`}>
            {icon}
          </div>
        )}
      </div>
      {sparkData && sparkData.length >= 2 && (
        <div className="mt-4">
          <SparkLine data={sparkData} className="opacity-70" />
        </div>
      )}
    </div>
  );
};

export default MetricCard;
