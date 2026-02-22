import { useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Filter, CircleDot, Search, Tag, User, Calendar } from "lucide-react";
import { cn } from "@/lib/utils";

const issues = [
  { id: 1042, title: "Fix authentication redirect loop on OAuth callback", repo: "acme/frontend", labels: ["bug", "auth"], assignee: "JD", state: "open", priority: "high", updated: "2h ago" },
  { id: 1038, title: "Implement rate limiting for API endpoints", repo: "acme/api-server", labels: ["enhancement", "security"], assignee: "SK", state: "open", priority: "high", updated: "4h ago" },
  { id: 1035, title: "Database migration fails on PostgreSQL 16", repo: "acme/api-server", labels: ["bug", "database"], assignee: "ML", state: "open", priority: "critical", updated: "1d ago" },
  { id: 1029, title: "Add dark mode support to component library", repo: "acme/design-tokens", labels: ["enhancement", "ui"], assignee: "AR", state: "open", priority: "medium", updated: "2d ago" },
  { id: 1024, title: "Memory leak in WebSocket connection handler", repo: "acme/api-server", labels: ["bug", "performance"], assignee: "JD", state: "open", priority: "high", updated: "3d ago" },
  { id: 1019, title: "Update Kubernetes manifests for v2 deployment", repo: "acme/infrastructure", labels: ["ops", "k8s"], assignee: "TK", state: "closed", priority: "medium", updated: "4d ago" },
  { id: 1015, title: "Improve search performance with full-text indexing", repo: "acme/api-server", labels: ["enhancement", "performance"], assignee: "ML", state: "open", priority: "medium", updated: "5d ago" },
  { id: 1008, title: "Add integration tests for payment flow", repo: "acme/frontend", labels: ["testing"], assignee: "SK", state: "closed", priority: "low", updated: "1w ago" },
];

const labelColors: Record<string, string> = {
  bug: "bg-destructive/15 text-destructive border-destructive/20",
  enhancement: "bg-info/15 text-info border-info/20",
  security: "bg-warning/15 text-warning border-warning/20",
  auth: "bg-chart-5/15 text-chart-5 border-chart-5/20",
  database: "bg-warning/15 text-warning border-warning/20",
  ui: "bg-primary/15 text-primary border-primary/20",
  performance: "bg-success/15 text-success border-success/20",
  ops: "bg-muted-foreground/15 text-muted-foreground border-border",
  k8s: "bg-info/15 text-info border-info/20",
  testing: "bg-success/15 text-success border-success/20",
};

const priorityDot: Record<string, string> = {
  critical: "bg-destructive",
  high: "bg-warning",
  medium: "bg-info",
  low: "bg-muted-foreground",
};

const Issues = () => {
  const [filter, setFilter] = useState<"all" | "open" | "closed">("all");
  const filtered = filter === "all" ? issues : issues.filter((i) => i.state === filter);

  return (
    <div className="animate-slide-in">
      <PageHeader title="Issues" description="Browse and filter issues across all repositories" />

      {/* Filter Bar */}
      <div className="flex items-center gap-3 mb-4">
        <div className="flex items-center gap-1 glass-panel rounded-md p-1">
          {(["all", "open", "closed"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "px-3 py-1.5 rounded text-xs font-medium transition-colors capitalize",
                filter === f ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {f} {f === "all" ? `(${issues.length})` : `(${issues.filter((i) => i.state === f).length})`}
            </button>
          ))}
        </div>
        <div className="flex-1" />
        <div className="flex items-center gap-2 glass-panel rounded-md px-3 py-1.5">
          <Search className="h-3.5 w-3.5 text-muted-foreground" />
          <input type="text" placeholder="Filter issues…" className="bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none w-48" />
        </div>
        <Button variant="outline" size="sm" className="gap-1.5"><Filter className="h-3.5 w-3.5" /> Filters</Button>
      </div>

      {/* Issue List */}
      <div className="glass-panel rounded-lg overflow-hidden">
        {filtered.map((issue, i) => (
          <div
            key={issue.id}
            className={cn(
              "flex items-center gap-4 px-5 py-3.5 hover:bg-accent/30 transition-colors cursor-pointer",
              i < filtered.length - 1 && "border-b border-border/50"
            )}
          >
            <CircleDot className={cn("h-4 w-4 flex-shrink-0", issue.state === "open" ? "text-success" : "text-muted-foreground")} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span className={cn("h-2 w-2 rounded-full flex-shrink-0", priorityDot[issue.priority])} />
                <span className="text-sm font-medium text-foreground truncate">{issue.title}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="font-mono">#{issue.id}</span>
                <span>·</span>
                <span className="font-mono">{issue.repo}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {issue.labels.map((l) => (
                <span key={l} className={cn("px-2 py-0.5 rounded-full text-[10px] font-medium border", labelColors[l] || "bg-muted text-muted-foreground border-border")}>
                  {l}
                </span>
              ))}
            </div>
            <div className="h-6 w-6 rounded-full bg-primary/20 flex items-center justify-center text-primary text-[10px] font-bold flex-shrink-0">
              {issue.assignee}
            </div>
            <span className="text-xs text-muted-foreground flex-shrink-0 w-16 text-right">{issue.updated}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Issues;
