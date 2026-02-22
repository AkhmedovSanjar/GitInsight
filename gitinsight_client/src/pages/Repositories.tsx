import PageHeader from "@/components/layout/PageHeader";
import StatusBadge from "@/components/data-display/StatusBadge";
import { Button } from "@/components/ui/button";
import { Plus, GitBranch, Star, ExternalLink } from "lucide-react";

const repos = [
  { name: "acme/frontend", lang: "TypeScript", stars: 245, issues: 1243, sync: "synced" as const, lastSync: "2 min ago", health: "healthy" as const },
  { name: "acme/api-server", lang: "Go", stars: 189, issues: 876, sync: "syncing" as const, lastSync: "Just now", health: "healthy" as const },
  { name: "acme/infrastructure", lang: "HCL", stars: 56, issues: 234, sync: "synced" as const, lastSync: "15 min ago", health: "healthy" as const },
  { name: "acme/mobile-app", lang: "Kotlin", stars: 312, issues: 567, sync: "error" as const, lastSync: "1h ago", health: "degraded" as const },
  { name: "acme/docs", lang: "MDX", stars: 34, issues: 123, sync: "synced" as const, lastSync: "30 min ago", health: "healthy" as const },
  { name: "acme/ml-pipeline", lang: "Python", stars: 78, issues: 89, sync: "stale" as const, lastSync: "2d ago", health: "degraded" as const },
  { name: "acme/design-tokens", lang: "TypeScript", stars: 23, issues: 45, sync: "synced" as const, lastSync: "1h ago", health: "healthy" as const },
];

const langColors: Record<string, string> = {
  TypeScript: "bg-info", Go: "bg-primary", HCL: "bg-chart-5", Kotlin: "bg-warning", MDX: "bg-success", Python: "bg-chart-4",
};

const Repositories = () => (
  <div className="animate-slide-in">
    <PageHeader
      title="Repositories"
      description="Connected GitHub repositories and sync status"
      actions={<Button size="sm" className="gap-1.5"><Plus className="h-3.5 w-3.5" /> Connect Repo</Button>}
    />
    <div className="glass-panel rounded-lg overflow-hidden">
      <table className="w-full">
        <thead>
          <tr className="border-b border-border">
            <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Repository</th>
            <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Language</th>
            <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Issues</th>
            <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Sync</th>
            <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Health</th>
            <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Last Sync</th>
            <th className="px-5 py-3"></th>
          </tr>
        </thead>
        <tbody>
          {repos.map((r) => (
            <tr key={r.name} className="border-b border-border/50 hover:bg-accent/30 transition-colors cursor-pointer">
              <td className="px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <GitBranch className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-mono font-medium text-foreground">{r.name}</span>
                  <div className="flex items-center gap-1 text-muted-foreground">
                    <Star className="h-3 w-3" />
                    <span className="text-xs">{r.stars}</span>
                  </div>
                </div>
              </td>
              <td className="px-5 py-3.5">
                <div className="flex items-center gap-1.5">
                  <span className={`h-2.5 w-2.5 rounded-full ${langColors[r.lang] || "bg-muted-foreground"}`} />
                  <span className="text-sm text-muted-foreground">{r.lang}</span>
                </div>
              </td>
              <td className="px-5 py-3.5 text-right">
                <span className="text-sm font-mono text-foreground">{r.issues.toLocaleString()}</span>
              </td>
              <td className="px-5 py-3.5"><StatusBadge status={r.sync} /></td>
              <td className="px-5 py-3.5"><StatusBadge status={r.health} /></td>
              <td className="px-5 py-3.5 text-right"><span className="text-xs text-muted-foreground">{r.lastSync}</span></td>
              <td className="px-5 py-3.5 text-right">
                <button className="p-1 rounded hover:bg-accent transition-colors text-muted-foreground hover:text-foreground">
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

export default Repositories;
