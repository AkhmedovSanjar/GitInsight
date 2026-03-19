import { ReactNode } from "react";
import { cn } from "@/lib/utils";

type StatTone = "default" | "info" | "success" | "warning" | "danger";

export type StatPillItem = {
  label: string;
  value: ReactNode;
  tone?: StatTone;
};

const toneClasses: Record<StatTone, string> = {
  default: "border-border/70 bg-background/70",
  info: "border-primary/20 bg-primary/5",
  success: "border-emerald-500/20 bg-emerald-500/10",
  warning: "border-amber-500/20 bg-amber-500/10",
  danger: "border-destructive/20 bg-destructive/10",
};

interface StatPillRowProps {
  items: StatPillItem[];
  className?: string;
}

export const StatPillRow = ({ items, className }: StatPillRowProps) => (
  <div className={cn("flex flex-wrap gap-2", className)}>
    {items.map((item) => (
      <div
        key={item.label}
        className={cn(
          "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 shadow-sm",
          toneClasses[item.tone || "default"],
        )}
      >
        <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{item.label}</span>
        <span className="text-sm font-semibold text-foreground">{item.value}</span>
      </div>
    ))}
  </div>
);

interface FilterToolbarProps {
  children: ReactNode;
  className?: string;
}

export const FilterToolbar = ({ children, className }: FilterToolbarProps) => (
  <div
    className={cn(
      "rounded-[24px] border border-border/70 bg-card/75 p-3 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-card/70",
      className,
    )}
  >
    {children}
  </div>
);

interface DataPanelProps {
  title?: string;
  description?: string;
  actions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}

export const DataPanel = ({ title, description, actions, footer, children, className, bodyClassName }: DataPanelProps) => (
  <section className={cn("rounded-[28px] border border-border/70 bg-card/75 shadow-sm", className)}>
    {(title || description || actions) && (
      <div className="flex flex-col gap-3 border-b border-border/60 px-5 py-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          {title && <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-foreground">{title}</h2>}
          {description && <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    )}
    <div className={cn("px-5 py-4", bodyClassName)}>{children}</div>
    {footer && <div className="border-t border-border/60 px-5 py-3">{footer}</div>}
  </section>
);

interface InlineNoticeProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  tone?: StatTone;
  className?: string;
}

export const InlineNotice = ({ title, description, icon, action, tone = "info", className }: InlineNoticeProps) => (
  <div
    className={cn(
      "flex items-start gap-3 rounded-[24px] border p-4 shadow-sm",
      toneClasses[tone],
      className,
    )}
  >
    {icon && <div className="mt-0.5 text-foreground/80">{icon}</div>}
    <div className="flex-1">
      <div className="text-sm font-medium text-foreground">{title}</div>
      {description && <div className="mt-1 text-sm leading-6 text-muted-foreground">{description}</div>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  </div>
);
