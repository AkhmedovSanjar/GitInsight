import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Plus, Folders, MoreHorizontal, ArrowRight } from "lucide-react";

const dashboards = [
  { id: 1, name: "Frontend Sprint 24", repos: 3, folders: 12, issues: 89, updated: "2h ago" },
  { id: 2, name: "API Reliability Q1", repos: 2, folders: 8, issues: 156, updated: "1d ago" },
  { id: 3, name: "Mobile Release 4.2", repos: 1, folders: 5, issues: 34, updated: "3h ago" },
  { id: 4, name: "Infrastructure Debt", repos: 4, folders: 15, issues: 67, updated: "5h ago" },
  { id: 5, name: "Bug Triage - Feb 2026", repos: 6, folders: 3, issues: 211, updated: "30 min ago" },
  { id: 6, name: "Design System Migration", repos: 2, folders: 7, issues: 45, updated: "4d ago" },
];

const Dashboards = () => (
  <div className="animate-slide-in">
    <PageHeader
      title="Dashboards"
      description="Organize and track issues across repositories"
      actions={<Button size="sm" className="gap-1.5"><Plus className="h-3.5 w-3.5" /> New Dashboard</Button>}
    />
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {dashboards.map((d) => (
        <div key={d.id} className="glass-panel rounded-lg p-5 hover:border-primary/20 transition-colors group cursor-pointer">
          <div className="flex items-start justify-between mb-3">
            <div className="h-9 w-9 rounded-md bg-primary/10 flex items-center justify-center text-primary">
              <Folders className="h-4 w-4" />
            </div>
            <button className="p-1 rounded hover:bg-accent transition-colors opacity-0 group-hover:opacity-100">
              <MoreHorizontal className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
          <h3 className="text-sm font-medium text-foreground mb-1">{d.name}</h3>
          <div className="flex items-center gap-3 text-xs text-muted-foreground mb-4">
            <span>{d.repos} repos</span>
            <span>·</span>
            <span>{d.folders} folders</span>
            <span>·</span>
            <span>{d.issues} issues</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Updated {d.updated}</span>
            <ArrowRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export default Dashboards;
