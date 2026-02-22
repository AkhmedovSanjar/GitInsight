import { cn } from "@/lib/utils";

type BadgeStatus = "synced" | "syncing" | "error" | "pending" | "stale" | "healthy" | "degraded";

interface StatusBadgeProps {
  status: BadgeStatus;
  label?: string;
  className?: string;
}

const statusConfig: Record<BadgeStatus, { color: string; dot: string; defaultLabel: string }> = {
  synced: { color: "text-success bg-success/10 border-success/20", dot: "bg-success", defaultLabel: "Synced" },
  syncing: { color: "text-info bg-info/10 border-info/20", dot: "bg-info animate-pulse-glow", defaultLabel: "Syncing" },
  error: { color: "text-destructive bg-destructive/10 border-destructive/20", dot: "bg-destructive", defaultLabel: "Error" },
  pending: { color: "text-warning bg-warning/10 border-warning/20", dot: "bg-warning", defaultLabel: "Pending" },
  stale: { color: "text-muted-foreground bg-muted border-border", dot: "bg-muted-foreground", defaultLabel: "Stale" },
  healthy: { color: "text-success bg-success/10 border-success/20", dot: "bg-success", defaultLabel: "Healthy" },
  degraded: { color: "text-warning bg-warning/10 border-warning/20", dot: "bg-warning", defaultLabel: "Degraded" },
};

const StatusBadge = ({ status, label, className }: StatusBadgeProps) => {
  const config = statusConfig[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border", config.color, className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", config.dot)} />
      {label || config.defaultLabel}
    </span>
  );
};

export default StatusBadge;
