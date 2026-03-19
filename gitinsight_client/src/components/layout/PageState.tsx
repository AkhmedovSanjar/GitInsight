import { ReactNode } from "react";
import { AlertTriangle, Inbox, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface StateBoxProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

const StateBox = ({ title, description, icon, action }: StateBoxProps) => (
  <div
    className="rounded-[28px] border border-border/70 bg-[radial-gradient(circle_at_top_left,hsl(var(--primary)/0.12),transparent_40%),linear-gradient(180deg,hsl(var(--card)/0.92),hsl(var(--background)/0.94))] p-6 shadow-sm animate-fade-in"
    role="status"
    aria-label={title}
  >
    <div className="flex items-start gap-4">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-border/60 bg-background/70 text-muted-foreground">
        {icon}
      </div>
      <div className="flex-1">
        <div className="text-base font-semibold text-foreground">{title}</div>
        {description && <div className="mt-1 text-sm leading-6 text-muted-foreground">{description}</div>}
        {action && <div className="mt-4">{action}</div>}
      </div>
    </div>
  </div>
);

interface LoadingStateProps {
  title?: string;
  description?: string;
}

export const LoadingState = ({ title = "Loading", description }: LoadingStateProps) => (
  <StateBox
    title={title}
    description={description}
    icon={<Loader2 className="h-4 w-4 animate-spin" />}
  />
);

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
}

export const ErrorState = ({ title = "Something went wrong", description, onRetry }: ErrorStateProps) => (
  <StateBox
    title={title}
    description={description}
    icon={<AlertTriangle className="h-4 w-4 text-warning" />}
    action={onRetry ? <Button size="sm" variant="outline" onClick={onRetry}>Retry</Button> : undefined}
  />
);

interface EmptyStateProps {
  title?: string;
  description?: string;
  action?: ReactNode;
}

export const EmptyState = ({ title = "No data", description, action }: EmptyStateProps) => (
  <StateBox
    title={title}
    description={description}
    icon={<Inbox className="h-4 w-4" />}
    action={action}
  />
);
