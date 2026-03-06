import { ReactNode } from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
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
  success: "text-success",
  warning: "text-warning",
  destructive: "text-destructive",
  info: "text-info",
  neutral: "text-muted-foreground",
};

const MetricCard = ({ title, value, change, changeLabel, icon, status = "neutral", sparkData }: MetricCardProps) => {
  const TrendIcon = change && change > 0 ? TrendingUp : change && change < 0 ? TrendingDown : Minus;
  const trendColor = change && change > 0 ? "text-success" : change && change < 0 ? "text-destructive" : "text-muted-foreground";

  return (
    <div className="glass-panel rounded-lg p-5 hover:border-primary/20 transition-colors group">
      <div className="flex items-start justify-between mb-3">
        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{title}</span>
        {icon && <span className={statusClasses[status]}>{icon}</span>}
      </div>
      <div className="flex items-end justify-between">
        <div className="flex items-end gap-3">
          <span className="text-3xl font-semibold tracking-tight text-foreground">{value}</span>
          {change !== undefined && (
            <span className={`flex items-center gap-1 text-xs font-medium ${trendColor} mb-1`}>
              <TrendIcon className="h-3 w-3" />
              {Math.abs(change)}%
              {changeLabel && <span className="text-muted-foreground ml-1">{changeLabel}</span>}
            </span>
          )}
        </div>
        {sparkData && sparkData.length >= 2 && (
          <SparkLine data={sparkData} className="opacity-60 group-hover:opacity-100 transition-opacity" />
        )}
      </div>
    </div>
  );
};

export default MetricCard;
