import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Plus, Folders, ArrowRight, Gauge, Users } from "lucide-react";
import { useCreateDashboard, useDashboardMetrics, useDashboards, useProjects, useRepositories } from "@/hooks/useGitInsight";

const Dashboards = () => {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [dashboardType, setDashboardType] = useState("Overview");
  const [issueType, setIssueType] = useState("All");
  const [showContributors, setShowContributors] = useState(true);
  const [selectedRepositoryIds, setSelectedRepositoryIds] = useState<string[]>([]);
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [selectedDashboardId, setSelectedDashboardId] = useState<string>("");
  const [showCreate, setShowCreate] = useState(false);
  const dashboardsQuery = useDashboards();
  const repositoriesQuery = useRepositories();
  const projectsQuery = useProjects();
  const createDashboard = useCreateDashboard();
  const metricsQuery = useDashboardMetrics(selectedDashboardId);

  const dashboards = useMemo(() => dashboardsQuery.data || [], [dashboardsQuery.data]);
  const repositories = repositoriesQuery.data || [];
  const projects = projectsQuery.data || [];

  useEffect(() => {
    if (!selectedDashboardId && dashboards.length > 0) {
      setSelectedDashboardId(dashboards[0].id);
    }
  }, [dashboards, selectedDashboardId]);

  const toggleSelection = (current: string[], id: string, setter: (next: string[]) => void) => {
    setter(current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  };

  return (
    <div className="animate-slide-in">
      <PageHeader
        title="Dashboards"
        description="Create focused dashboards by repositories/projects with live issue metrics"
        actions={
          <Button size="sm" className="gap-1.5" onClick={() => setShowCreate((v) => !v)}>
            <Plus className="h-3.5 w-3.5" /> New Dashboard
          </Button>
        }
      />

      {showCreate && (
        <div className="glass-panel rounded-lg p-4 mb-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Dashboard name"
              className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground"
            />
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Description"
              className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <select
              value={dashboardType}
              onChange={(event) => setDashboardType(event.target.value)}
              className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground"
            >
              <option value="Overview">Overview</option>
              <option value="Delivery">Delivery</option>
              <option value="Quality">Quality</option>
              <option value="Team">Team</option>
            </select>
            <select
              value={issueType}
              onChange={(event) => setIssueType(event.target.value)}
              className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground"
            >
              <option value="All">All issues</option>
              <option value="Open">Open only</option>
              <option value="Closed">Closed only</option>
              <option value="Bug">Bugs</option>
              <option value="PullRequest">Pull requests</option>
            </select>
            <label className="flex items-center gap-2 text-sm text-foreground px-2">
              <input
                type="checkbox"
                checked={showContributors}
                onChange={(event) => setShowContributors(event.target.checked)}
              />
              Show contributors
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-md border border-border p-3">
              <div className="text-xs text-muted-foreground mb-2">Select repositories</div>
              <div className="max-h-40 overflow-auto space-y-1">
                {repositories.map((repo) => (
                  <label key={repo.id} className="flex items-center gap-2 text-sm text-foreground">
                    <input
                      type="checkbox"
                      checked={selectedRepositoryIds.includes(repo.id)}
                      onChange={() => toggleSelection(selectedRepositoryIds, repo.id, setSelectedRepositoryIds)}
                    />
                    {repo.fullName}
                  </label>
                ))}
              </div>
            </div>
            <div className="rounded-md border border-border p-3">
              <div className="text-xs text-muted-foreground mb-2">Select projects</div>
              <div className="max-h-40 overflow-auto space-y-1">
                {projects.map((project) => (
                  <label key={project.id} className="flex items-center gap-2 text-sm text-foreground">
                    <input
                      type="checkbox"
                      checked={selectedProjectIds.includes(project.id)}
                      onChange={() => toggleSelection(selectedProjectIds, project.id, setSelectedProjectIds)}
                    />
                    {project.title}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <Button
            size="sm"
            disabled={!name.trim() || createDashboard.isPending}
            onClick={async () => {
              const created = await createDashboard.mutateAsync({
                name: name.trim(),
                description: description.trim() || undefined,
                dashboardType,
                issueType,
                showContributors,
                repositoryIds: selectedRepositoryIds,
                projectIds: selectedProjectIds,
              });
              setName("");
              setDescription("");
              setSelectedRepositoryIds([]);
              setSelectedProjectIds([]);
              setSelectedDashboardId(created.id);
              setShowCreate(false);
            }}
          >
            Create Dashboard
          </Button>
        </div>
      )}

      {dashboardsQuery.isLoading && <div className="text-sm text-muted-foreground">Loading dashboards...</div>}
      {dashboardsQuery.isError && <div className="text-sm text-destructive">Failed to load dashboards.</div>}

      {selectedDashboardId && (
        <div className="glass-panel rounded-lg p-4 mb-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-foreground">Dynamic Dashboard Metrics</h3>
            <Gauge className="h-4 w-4 text-primary" />
          </div>
          {metricsQuery.isLoading && <div className="text-xs text-muted-foreground">Loading metrics...</div>}
          {metricsQuery.data && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-6 gap-2 mb-3">
                <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">Repos</div><div className="text-sm">{metricsQuery.data.repositoryCount}</div></div>
                <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">Projects</div><div className="text-sm">{metricsQuery.data.projectCount}</div></div>
                <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">Total</div><div className="text-sm">{metricsQuery.data.issueCounts.total}</div></div>
                <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">Open</div><div className="text-sm">{metricsQuery.data.issueCounts.open}</div></div>
                <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">Closed</div><div className="text-sm">{metricsQuery.data.issueCounts.closed}</div></div>
                <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">PRs</div><div className="text-sm">{metricsQuery.data.issueCounts.pullRequests}</div></div>
              </div>
              {metricsQuery.data.contributors.length > 0 && (
                <div>
                  <div className="text-xs text-muted-foreground mb-2 flex items-center gap-1"><Users className="h-3.5 w-3.5" /> Top contributors</div>
                  <div className="space-y-1">
                    {metricsQuery.data.contributors.slice(0, 5).map((contributor) => (
                      <div key={contributor.login} className="text-xs text-foreground flex items-center justify-between">
                        <span>{contributor.login}</span>
                        <span>{contributor.totalIssues}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {dashboards.map((d) => (
          <button
            key={d.id}
            onClick={() => setSelectedDashboardId(d.id)}
            className="glass-panel rounded-lg p-5 hover:border-primary/20 transition-colors group text-left"
          >
            <div className="flex items-start justify-between mb-3">
              <div className="h-9 w-9 rounded-md bg-primary/10 flex items-center justify-center text-primary">
                <Folders className="h-4 w-4" />
              </div>
            </div>
            <h3 className="text-sm font-medium text-foreground mb-1">{d.name}</h3>
            <div className="text-xs text-muted-foreground mb-2">{d.dashboardType} · {d.issueType}</div>
            <div className="text-xs text-muted-foreground mb-4">
              {d.repositoryCount} repos · {d.projectCount} projects · Updated {new Date(d.updatedAt).toLocaleString()}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Dashboard</span>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

export default Dashboards;
