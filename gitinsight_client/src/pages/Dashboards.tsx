import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { ArrowRight, Folders, Gauge, Pencil, Plus, Trash2, Users } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useQueries } from "@tanstack/react-query";
import { gitInsightApi } from "@/services/api/gitInsightApi";
import { useCreateDashboard, useDashboard, useDashboards, useDeleteDashboard, useProjects, useRepositories, useUpdateDashboard } from "@/hooks/useGitInsight";

type FormMode = "create" | "edit" | null;
type DateRange = { from: string; to: string };

const chartTypes = ["Bar", "Line", "Area", "StackedBar", "Pie", "Radar", "Contributors", "Velocity"] as const;

const Dashboards = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mode, setMode] = useState<FormMode>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [dashboardType, setDashboardType] = useState("Overview");
  const [chartType, setChartType] = useState<string>("Bar");
  const [issueType, setIssueType] = useState("All");
  const [showContributors, setShowContributors] = useState(true);
  const [selectedRepositoryIds, setSelectedRepositoryIds] = useState<string[]>([]);
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [repositoryFilter, setRepositoryFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const [selectedDashboardId, setSelectedDashboardId] = useState<string>(searchParams.get("active") || "");
  const [selectedDashboardIds, setSelectedDashboardIds] = useState<string[]>(searchParams.get("board")?.split(",").filter(Boolean) || []);
  const [rangesByDashboard, setRangesByDashboard] = useState<Record<string, DateRange>>({});
  const [dashboardSearch, setDashboardSearch] = useState(searchParams.get("q") || "");

  const dashboardsQuery = useDashboards();
  const repositoriesQuery = useRepositories();
  const projectsQuery = useProjects();
  const selectedDashboardQuery = useDashboard(selectedDashboardId);
  const createDashboard = useCreateDashboard();
  const updateDashboard = useUpdateDashboard();
  const deleteDashboard = useDeleteDashboard();

  const dashboards = dashboardsQuery.data || [];
  const repositories = repositoriesQuery.data || [];
  const projects = projectsQuery.data || [];
  const selectedDashboard = selectedDashboardQuery.data;

  const defaultFrom = new Date(Date.now() - 56 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const defaultTo = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (!selectedDashboardId && dashboards.length > 0) {
      setSelectedDashboardId(dashboards[0].id);
      setSelectedDashboardIds([dashboards[0].id]);
    }
  }, [dashboards, selectedDashboardId]);

  useEffect(() => {
    const next = new URLSearchParams();
    if (selectedDashboardId) {
      next.set("active", selectedDashboardId);
    }
    if (selectedDashboardIds.length > 0) {
      next.set("board", selectedDashboardIds.join(","));
    }
    if (dashboardSearch.trim()) {
      next.set("q", dashboardSearch.trim());
    }
    setSearchParams(next, { replace: true });
  }, [dashboardSearch, selectedDashboardId, selectedDashboardIds, setSearchParams]);

  useEffect(() => {
    setRangesByDashboard((current) => {
      const next = { ...current };
      for (const dashboard of dashboards) {
        if (!next[dashboard.id]) {
          next[dashboard.id] = { from: defaultFrom, to: defaultTo };
        }
      }
      return next;
    });
  }, [dashboards, defaultFrom, defaultTo]);

  useEffect(() => {
    if (mode === "edit" && selectedDashboard) {
      setName(selectedDashboard.name);
      setDescription(selectedDashboard.description || "");
      setDashboardType(selectedDashboard.dashboardType);
      setChartType(selectedDashboard.chartType || "Bar");
      setIssueType(selectedDashboard.issueType);
      setShowContributors(selectedDashboard.showContributors);
      setSelectedRepositoryIds(selectedDashboard.repositoryIds || []);
      setSelectedProjectIds(selectedDashboard.projectIds || []);
    }
  }, [mode, selectedDashboard]);

  const visibleDashboards = useMemo(() => {
    const term = dashboardSearch.trim().toLowerCase();
    if (!term) {
      return dashboards;
    }

    return dashboards.filter((d) =>
      d.name.toLowerCase().includes(term) ||
      (d.description || "").toLowerCase().includes(term) ||
      d.dashboardType.toLowerCase().includes(term));
  }, [dashboardSearch, dashboards]);

  const selectedDashboardsForBoard = useMemo(
    () => dashboards.filter((d) => selectedDashboardIds.includes(d.id)),
    [dashboards, selectedDashboardIds]
  );
  const filteredRepositories = useMemo(() => {
    const term = repositoryFilter.trim().toLowerCase();
    if (!term) {
      return repositories;
    }

    return repositories.filter((repo) =>
      repo.fullName.toLowerCase().includes(term) ||
      (repo.language || "").toLowerCase().includes(term)
    );
  }, [repositories, repositoryFilter]);

  const filteredProjects = useMemo(() => {
    const term = projectFilter.trim().toLowerCase();
    if (!term) {
      return projects;
    }

    return projects.filter((project) =>
      project.title.toLowerCase().includes(term) ||
      (project.repositoryFullName || "").toLowerCase().includes(term) ||
      project.status.toLowerCase().includes(term)
    );
  }, [projectFilter, projects]);

  const boardMetricsQueries = useQueries({
    queries: selectedDashboardsForBoard.map((d) => ({
      queryKey: ["dashboardBoardMetrics", d.id, rangesByDashboard[d.id]?.from, rangesByDashboard[d.id]?.to],
      queryFn: () => gitInsightApi.getDashboardMetrics(d.id, rangesByDashboard[d.id]?.from, rangesByDashboard[d.id]?.to),
      enabled: Boolean(rangesByDashboard[d.id]),
      refetchInterval: 15000,
    })),
  });

  const resetForm = () => {
    setName("");
    setDescription("");
    setDashboardType("Overview");
    setChartType("Bar");
    setIssueType("All");
    setShowContributors(true);
    setSelectedRepositoryIds([]);
    setSelectedProjectIds([]);
    setRepositoryFilter("");
    setProjectFilter("");
  };

  const toggleSelection = (current: string[], id: string, setter: (next: string[]) => void) => {
    setter(current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  };

  const toggleDashboardBoardSelection = (id: string) => {
    setSelectedDashboardIds((current) => current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  };

  const issueBreakdown = (metrics: { issueCounts: { open: number; closed: number; pullRequests: number } }) => [
    { name: "Open", value: metrics.issueCounts.open, fill: "#10b981" },
    { name: "Closed", value: metrics.issueCounts.closed, fill: "#3b82f6" },
    { name: "PRs", value: metrics.issueCounts.pullRequests, fill: "#a855f7" },
  ];

  return (
    <div className="animate-slide-in">
      <PageHeader
        title="Dashboards"
        description="Advanced dashboard board with per-dashboard charts and progress ranges"
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="gap-1.5" disabled={!selectedDashboardId} onClick={() => setMode("edit")}>
              <Pencil className="h-3.5 w-3.5" /> Edit
            </Button>
            <Button size="sm" className="gap-1.5" onClick={() => { setMode("create"); resetForm(); }}>
              <Plus className="h-3.5 w-3.5" /> New Dashboard
            </Button>
          </div>
        }
      />

      <div className="mb-4 glass-panel rounded-lg p-3 flex flex-wrap items-center gap-2">
        <input
          value={dashboardSearch}
          onChange={(event) => setDashboardSearch(event.target.value)}
          placeholder="Search dashboards..."
          className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground w-64"
        />
        <span className="text-xs text-muted-foreground px-2">Board dashboards: {selectedDashboardIds.length}</span>
        <Button size="sm" variant="outline" onClick={() => setSelectedDashboardIds(dashboards.map((x) => x.id))}>Select All</Button>
        <Button size="sm" variant="outline" onClick={() => setSelectedDashboardIds(selectedDashboardId ? [selectedDashboardId] : [])}>Keep Active</Button>
      </div>

      {mode && (
        <div className="glass-panel rounded-lg p-4 mb-4 space-y-4">
          <div className="text-sm font-medium text-foreground">{mode === "create" ? "Create Dashboard" : "Edit Dashboard"}</div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Dashboard name" className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground" />
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <select value={dashboardType} onChange={(e) => setDashboardType(e.target.value)} className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground">
              <option value="Overview">Overview</option>
              <option value="Delivery">Delivery</option>
              <option value="Quality">Quality</option>
              <option value="Team">Team</option>
            </select>
            <select value={chartType} onChange={(e) => setChartType(e.target.value)} className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground">
              {chartTypes.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
            <select value={issueType} onChange={(e) => setIssueType(e.target.value)} className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground">
              <option value="All">All issues</option>
              <option value="Open">Open only</option>
              <option value="Closed">Closed only</option>
              <option value="Bug">Bugs</option>
              <option value="PullRequest">Pull requests</option>
            </select>
            <label className="flex items-center gap-2 text-sm text-foreground px-2">
              <input type="checkbox" checked={showContributors} onChange={(e) => setShowContributors(e.target.checked)} />
              Show contributors
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-md border border-border p-3">
              <div className="text-xs text-muted-foreground mb-2">Select repositories ({selectedRepositoryIds.length})</div>
              <input
                value={repositoryFilter}
                onChange={(e) => setRepositoryFilter(e.target.value)}
                placeholder="Search repositories..."
                className="w-full bg-input border border-border rounded-md px-2 py-1.5 text-xs text-foreground mb-2"
              />
              <div className="max-h-40 overflow-auto space-y-1">
                {filteredRepositories.map((repo) => (
                  <label key={repo.id} className="flex items-center gap-2 text-sm text-foreground">
                    <input type="checkbox" checked={selectedRepositoryIds.includes(repo.id)} onChange={() => toggleSelection(selectedRepositoryIds, repo.id, setSelectedRepositoryIds)} />
                    {repo.fullName}
                  </label>
                ))}
                {filteredRepositories.length === 0 && (
                  <div className="text-xs text-muted-foreground">No repositories match your search.</div>
                )}
              </div>
            </div>
            <div className="rounded-md border border-border p-3">
              <div className="text-xs text-muted-foreground mb-2">Select projects ({selectedProjectIds.length})</div>
              <input
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                placeholder="Search projects..."
                className="w-full bg-input border border-border rounded-md px-2 py-1.5 text-xs text-foreground mb-2"
              />
              <div className="max-h-40 overflow-auto space-y-1">
                {filteredProjects.map((project) => (
                  <label key={project.id} className="flex items-center gap-2 text-sm text-foreground">
                    <input type="checkbox" checked={selectedProjectIds.includes(project.id)} onChange={() => toggleSelection(selectedProjectIds, project.id, setSelectedProjectIds)} />
                    {project.title}
                  </label>
                ))}
                {filteredProjects.length === 0 && (
                  <div className="text-xs text-muted-foreground">No projects match your search.</div>
                )}
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={!name.trim() || createDashboard.isPending || updateDashboard.isPending}
              onClick={async () => {
                if (mode === "create") {
                  const created = await createDashboard.mutateAsync({
                    name: name.trim(),
                    description: description.trim() || undefined,
                    dashboardType,
                    chartType,
                    issueType,
                    showContributors,
                    repositoryIds: selectedRepositoryIds,
                    projectIds: selectedProjectIds,
                  });
                  setSelectedDashboardId(created.id);
                } else if (selectedDashboardId) {
                  await updateDashboard.mutateAsync({
                    dashboardId: selectedDashboardId,
                    name: name.trim(),
                    description: description.trim() || undefined,
                    dashboardType,
                    chartType,
                    issueType,
                    showContributors,
                    repositoryIds: selectedRepositoryIds,
                    projectIds: selectedProjectIds,
                  });
                }
                setMode(null);
              }}
            >
              {mode === "create" ? "Create Dashboard" : "Save Dashboard"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setMode(null)}>Cancel</Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
        {visibleDashboards.map((d) => (
          <button key={d.id} onClick={() => setSelectedDashboardId(d.id)} className="glass-panel rounded-lg p-5 hover:border-primary/20 transition-colors group text-left">
            <div className="flex items-start justify-between mb-3">
              <div className="h-9 w-9 rounded-md bg-primary/10 flex items-center justify-center text-primary">
                <Folders className="h-4 w-4" />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs text-muted-foreground inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                <input type="checkbox" checked={selectedDashboardIds.includes(d.id)} onChange={() => toggleDashboardBoardSelection(d.id)} />
                Board
                </label>
                <button
                  type="button"
                  onClick={async (event) => {
                    event.stopPropagation();
                    if (window.confirm(`Delete dashboard '${d.name}'?`)) {
                      await deleteDashboard.mutateAsync(d.id);
                      setSelectedDashboardIds((current) => current.filter((x) => x !== d.id));
                      if (selectedDashboardId === d.id) {
                        setSelectedDashboardId("");
                      }
                    }
                  }}
                  className="text-muted-foreground hover:text-destructive"
                  title="Delete dashboard"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            <h3 className="text-sm font-medium text-foreground mb-1">{d.name}</h3>
            <div className="text-xs text-muted-foreground mb-2">{d.dashboardType} · {d.chartType} · {d.issueType}</div>
            <div className="text-xs text-muted-foreground mb-4">{d.repositoryCount} repos · {d.projectCount} projects · Updated {new Date(d.updatedAt).toLocaleString()}</div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Open Dashboard</span>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {selectedDashboardsForBoard.map((dashboard, index) => {
          const metricsQuery = boardMetricsQueries[index];
          const metrics = metricsQuery?.data;
          const range = rangesByDashboard[dashboard.id] || { from: defaultFrom, to: defaultTo };
          const resolvedChartType = (dashboard.chartType || "Bar").toLowerCase();
          const velocity = metrics?.velocity || [];
          const contributors = (metrics?.contributors || []).slice(0, 7).map((x) => ({ name: x.login, total: x.totalIssues }));
          const issues = metrics ? issueBreakdown(metrics) : [];

          return (
            <div key={dashboard.id} className="glass-panel rounded-lg p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-sm font-medium text-foreground">{dashboard.name}</h3>
                  <div className="text-xs text-muted-foreground">{dashboard.dashboardType} · {dashboard.chartType} · {dashboard.issueType}</div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={range.from}
                    onChange={(e) => setRangesByDashboard((current) => ({ ...current, [dashboard.id]: { ...range, from: e.target.value } }))}
                    className="bg-input border border-border rounded-md px-2 py-1 text-xs text-foreground"
                  />
                  <input
                    type="date"
                    value={range.to}
                    onChange={(e) => setRangesByDashboard((current) => ({ ...current, [dashboard.id]: { ...range, to: e.target.value } }))}
                    className="bg-input border border-border rounded-md px-2 py-1 text-xs text-foreground"
                  />
                </div>
              </div>

              {metricsQuery?.isLoading && <div className="text-xs text-muted-foreground">Loading metrics...</div>}
              {metrics && (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-6 gap-2 mb-3">
                    <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">Repos</div><div className="text-sm">{metrics.repositoryCount}</div></div>
                    <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">Projects</div><div className="text-sm">{metrics.projectCount}</div></div>
                    <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">Total</div><div className="text-sm">{metrics.issueCounts.total}</div></div>
                    <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">Open</div><div className="text-sm">{metrics.issueCounts.open}</div></div>
                    <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">Closed</div><div className="text-sm">{metrics.issueCounts.closed}</div></div>
                    <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">PRs</div><div className="text-sm">{metrics.issueCounts.pullRequests}</div></div>
                  </div>

                  <div className="h-72 w-full rounded-md border border-border p-2 bg-accent/20">
                    <ResponsiveContainer width="100%" height="100%">
                      {resolvedChartType === "pie" ? (
                        <PieChart>
                          <Pie data={issues} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label>
                            {issues.map((item) => <Cell key={item.name} fill={item.fill} />)}
                          </Pie>
                          <Tooltip />
                          <Legend />
                        </PieChart>
                      ) : resolvedChartType === "radar" ? (
                        <RadarChart data={issues}>
                          <PolarGrid />
                          <PolarAngleAxis dataKey="name" />
                          <PolarRadiusAxis />
                          <Radar dataKey="value" fill="#3b82f6" fillOpacity={0.5} stroke="#60a5fa" />
                          <Tooltip />
                        </RadarChart>
                      ) : resolvedChartType === "contributors" ? (
                        <BarChart data={contributors}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" />
                          <YAxis />
                          <Tooltip />
                          <Bar dataKey="total" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      ) : resolvedChartType === "line" ? (
                        <LineChart data={velocity}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" />
                          <YAxis />
                          <Tooltip />
                          <Legend />
                          <Line type="monotone" dataKey="issuesOpened" stroke="#3b82f6" strokeWidth={2} />
                          <Line type="monotone" dataKey="issuesClosed" stroke="#10b981" strokeWidth={2} />
                        </LineChart>
                      ) : resolvedChartType === "area" ? (
                        <AreaChart data={velocity}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" />
                          <YAxis />
                          <Tooltip />
                          <Legend />
                          <Area type="monotone" dataKey="issuesOpened" fill="#3b82f6" stroke="#3b82f6" fillOpacity={0.3} />
                          <Area type="monotone" dataKey="issuesClosed" fill="#10b981" stroke="#10b981" fillOpacity={0.3} />
                        </AreaChart>
                      ) : resolvedChartType === "stackedbar" ? (
                        <BarChart data={velocity}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" />
                          <YAxis />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="issuesOpened" stackId="a" fill="#3b82f6" />
                          <Bar dataKey="issuesClosed" stackId="a" fill="#10b981" />
                        </BarChart>
                      ) : resolvedChartType === "velocity" ? (
                        <BarChart data={velocity}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" />
                          <YAxis />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="issuesOpened" fill="#3b82f6" />
                          <Bar dataKey="issuesClosed" fill="#10b981" />
                        </BarChart>
                      ) : (
                        <BarChart data={issues}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" />
                          <YAxis />
                          <Tooltip />
                          <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                            {issues.map((item) => <Cell key={item.name} fill={item.fill} />)}
                          </Bar>
                        </BarChart>
                      )}
                    </ResponsiveContainer>
                  </div>

                  {(metrics.contributors || []).length > 0 && (
                    <div className="mt-3">
                      <div className="text-xs text-muted-foreground mb-2 flex items-center gap-1"><Users className="h-3.5 w-3.5" /> Top contributors</div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-1">
                        {metrics.contributors.slice(0, 6).map((contributor) => (
                          <div key={contributor.login} className="text-xs text-foreground flex items-center justify-between rounded border border-border px-2 py-1">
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
          );
        })}
      </div>

      {(dashboardsQuery.isLoading || repositoriesQuery.isLoading || projectsQuery.isLoading) && (
        <div className="text-sm text-muted-foreground mt-3">Loading dashboards data...</div>
      )}
      {(dashboardsQuery.isError || repositoriesQuery.isError || projectsQuery.isError) && (
        <div className="text-sm text-destructive mt-3">Failed to load dashboard resources.</div>
      )}
    </div>
  );
};

export default Dashboards;
