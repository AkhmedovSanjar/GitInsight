import { useMemo, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Plus, Folders, MoreHorizontal, ArrowRight } from "lucide-react";
import { useCreateDashboard, useDashboards } from "@/hooks/useGitInsight";

const Dashboards = () => {
  const [name, setName] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const dashboardsQuery = useDashboards();
  const createDashboard = useCreateDashboard();

  const dashboards = useMemo(() => dashboardsQuery.data || [], [dashboardsQuery.data]);

  return (
    <div className="animate-slide-in">
      <PageHeader
        title="Dashboards"
        description="Organize and track issues across repositories"
        actions={
          <Button size="sm" className="gap-1.5" onClick={() => setShowCreate((v) => !v)}>
            <Plus className="h-3.5 w-3.5" /> New Dashboard
          </Button>
        }
      />

      {showCreate && (
        <div className="glass-panel rounded-lg p-4 mb-4 flex items-center gap-3">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Dashboard name"
            className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground w-72"
          />
          <Button
            size="sm"
            disabled={!name.trim() || createDashboard.isPending}
            onClick={async () => {
              await createDashboard.mutateAsync({ name: name.trim() });
              setName("");
              setShowCreate(false);
            }}
          >
            Create
          </Button>
        </div>
      )}

      {dashboardsQuery.isLoading && <div className="text-sm text-muted-foreground">Loading dashboards...</div>}
      {dashboardsQuery.isError && <div className="text-sm text-destructive">Failed to load dashboards.</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {dashboards.map((d) => (
          <div key={d.id} className="glass-panel rounded-lg p-5 hover:border-primary/20 transition-colors group">
            <div className="flex items-start justify-between mb-3">
              <div className="h-9 w-9 rounded-md bg-primary/10 flex items-center justify-center text-primary">
                <Folders className="h-4 w-4" />
              </div>
              <button className="p-1 rounded hover:bg-accent transition-colors opacity-0 group-hover:opacity-100">
                <MoreHorizontal className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>
            <h3 className="text-sm font-medium text-foreground mb-1">{d.name}</h3>
            <div className="text-xs text-muted-foreground mb-4">Updated {new Date(d.updatedAt).toLocaleString()}</div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Dashboard</span>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Dashboards;
