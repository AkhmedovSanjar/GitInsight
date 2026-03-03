import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ArrowDown, ArrowUp, Copy, Pencil, Plus, Trash2, Users, Columns3, Rows3, Rows2, Minimize2, Maximize2 } from "lucide-react";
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
import { useCreateDashboard, useDashboard, useDashboards, useDeleteDashboard, useLabels, useProjects, useRepositories, useUpdateDashboard } from "@/hooks/useGitInsight";

type FormMode = "create" | "edit" | null;
type RangePreset = "all" | "1y" | "6m" | "1m" | "custom";
type DateRange = { from: string; to: string; preset: RangePreset };
type TileLayout = { w: number; h: number };
type LabelFilterMode = "AllIssues" | "AllLabels" | "AnySelectedLabel" | "OnlySelectedLabel";
type IssueListMode = "configured" | "all";
type BoardDensity = "compact" | "comfortable" | "spacious";
type DashboardSort = "board" | "name" | "updated";
const DASHBOARD_RANGE_STORAGE_KEY = "gitinsight.dashboardRanges.v1";
const DASHBOARD_LAYOUT_STORAGE_KEY = "gitinsight.dashboardLayout.v1";
const DASHBOARD_BOARD_STORAGE_KEY = "gitinsight.dashboardBoard.v1";
type BoardViewState = { activeId: string; boardIds: string[]; search: string };

const chartTypes = ["Bar", "Line", "Area", "StackedBar", "Pie", "Radar", "Contributors", "Velocity", "Issues", "CommitsProgress", "LinesAddedProgress"] as const;
const piePalette = ["#3b82f6", "#10b981", "#f59e0b", "#a855f7", "#06b6d4", "#ef4444", "#84cc16", "#f97316", "#22c55e", "#6366f1"];

function getPresetRange(preset: Exclude<RangePreset, "custom">): { from: string; to: string } {
  const now = new Date();
  const to = now.toISOString().slice(0, 10);

  if (preset === "all") {
    return { from: "1970-01-01", to };
  }

  const fromDate = new Date(now);
  if (preset === "1y") {
    fromDate.setFullYear(now.getFullYear() - 1);
  } else if (preset === "6m") {
    fromDate.setMonth(now.getMonth() - 6);
  } else {
    fromDate.setMonth(now.getMonth() - 1);
  }

  return { from: fromDate.toISOString().slice(0, 10), to };
}

function isValidPreset(value: string): value is RangePreset {
  return value === "all" || value === "1y" || value === "6m" || value === "1m" || value === "custom";
}

function readStoredRanges(): Record<string, DateRange> {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    const raw = window.localStorage.getItem(DASHBOARD_RANGE_STORAGE_KEY);
    if (!raw) {
      return {};
    }

    const parsed = JSON.parse(raw) as Record<string, DateRange>;
    const result: Record<string, DateRange> = {};
    for (const [dashboardId, range] of Object.entries(parsed)) {
      if (!range || typeof range.from !== "string" || typeof range.to !== "string" || !isValidPreset(range.preset)) {
        continue;
      }

      result[dashboardId] = range;
    }

    return result;
  } catch {
    return {};
  }
}

function readStoredLayout(): Record<string, TileLayout> {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    const raw = window.localStorage.getItem(DASHBOARD_LAYOUT_STORAGE_KEY);
    if (!raw) {
      return {};
    }

    const parsed = JSON.parse(raw) as Record<string, TileLayout>;
    const result: Record<string, TileLayout> = {};
    for (const [dashboardId, tile] of Object.entries(parsed)) {
      if (!tile || typeof tile.w !== "number" || typeof tile.h !== "number") {
        continue;
      }

      result[dashboardId] = {
        w: Math.max(3, Math.min(12, Math.round(tile.w))),
        h: Math.max(2, Math.min(6, Math.round(tile.h))),
      };
    }
    return result;
  } catch {
    return {};
  }
}

function readStoredBoardView(): BoardViewState {
  if (typeof window === "undefined") {
    return { activeId: "", boardIds: [], search: "" };
  }

  try {
    const raw = window.localStorage.getItem(DASHBOARD_BOARD_STORAGE_KEY);
    if (!raw) {
      return { activeId: "", boardIds: [], search: "" };
    }

    const parsed = JSON.parse(raw) as Partial<BoardViewState>;
    return {
      activeId: typeof parsed.activeId === "string" ? parsed.activeId : "",
      boardIds: Array.isArray(parsed.boardIds) ? parsed.boardIds.filter((x) => typeof x === "string") : [],
      search: typeof parsed.search === "string" ? parsed.search : "",
    };
  } catch {
    return { activeId: "", boardIds: [], search: "" };
  }
}

const Dashboards = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mode, setMode] = useState<FormMode>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [dashboardType, setDashboardType] = useState("Overview");
  const [chartType, setChartType] = useState<string>("Bar");
  const [issueType, setIssueType] = useState("All");
  const [labelFilterMode, setLabelFilterMode] = useState<LabelFilterMode>("AllIssues");
  const [selectedLabelIds, setSelectedLabelIds] = useState<string[]>([]);
  const [labelFilter, setLabelFilter] = useState("");
  const [showContributors, setShowContributors] = useState(true);
  const [selectedRepositoryIds, setSelectedRepositoryIds] = useState<string[]>([]);
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [repositoryFilter, setRepositoryFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const [selectedDashboardId, setSelectedDashboardId] = useState<string>(() => {
    const stored = readStoredBoardView();
    return searchParams.get("active") || stored.activeId || "";
  });
  const [selectedDashboardIds, setSelectedDashboardIds] = useState<string[]>(() => {
    const fromQuery = searchParams.get("board")?.split(",").filter(Boolean) || [];
    if (fromQuery.length > 0) {
      return fromQuery;
    }
    return readStoredBoardView().boardIds;
  });
  const [rangesByDashboard, setRangesByDashboard] = useState<Record<string, DateRange>>(readStoredRanges);
  const [layoutByDashboard, setLayoutByDashboard] = useState<Record<string, TileLayout>>(readStoredLayout);
  const [dashboardSearch, setDashboardSearch] = useState(() => searchParams.get("q") || readStoredBoardView().search || "");
  const [draggedDashboardId, setDraggedDashboardId] = useState<string | null>(null);
  const [dragOverDashboardId, setDragOverDashboardId] = useState<string | null>(null);
  const [issueListModeByDashboard, setIssueListModeByDashboard] = useState<Record<string, IssueListMode>>({});
  const [issueListLabelByDashboard, setIssueListLabelByDashboard] = useState<Record<string, string>>({});
  const [boardDensity, setBoardDensity] = useState<BoardDensity>("comfortable");
  const [dashboardSort, setDashboardSort] = useState<DashboardSort>("board");
  const [chartTypeFilter, setChartTypeFilter] = useState<string>("all");

  const dashboardsQuery = useDashboards();
  const repositoriesQuery = useRepositories();
  const projectsQuery = useProjects();
  const selectedDashboardQuery = useDashboard(selectedDashboardId);
  const createDashboard = useCreateDashboard();
  const updateDashboard = useUpdateDashboard();
  const deleteDashboard = useDeleteDashboard();
  const labelsQuery = useLabels();

  const dashboards = dashboardsQuery.data || [];
  const repositories = repositoriesQuery.data || [];
  const projects = projectsQuery.data || [];
  const selectedDashboard = selectedDashboardQuery.data;
  const labels = labelsQuery.data || [];

  const defaultRange = getPresetRange("1y");
  const hasDashboardsLoaded = dashboardsQuery.isSuccess;

  useEffect(() => {
    if (!selectedDashboardId && dashboards.length > 0) {
      setSelectedDashboardId(dashboards[0].id);
    }
  }, [dashboards, selectedDashboardId]);

  useEffect(() => {
    if (!hasDashboardsLoaded) {
      return;
    }

    setSelectedDashboardIds((current) => {
      const dashboardIds = dashboards.map((d) => d.id);
      if (dashboardIds.length === 0) {
        return [];
      }
      if (current.length === 0) {
        return dashboardIds;
      }

      const available = new Set(dashboardIds);
      const kept = current.filter((id) => available.has(id));
      const appended = dashboardIds.filter((id) => !kept.includes(id));
      return [...kept, ...appended];
    });
  }, [dashboards, hasDashboardsLoaded]);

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
    if (!hasDashboardsLoaded) {
      return;
    }

    setRangesByDashboard((current) => {
      const next = { ...current };
      for (const dashboard of dashboards) {
        if (!next[dashboard.id]) {
          next[dashboard.id] = { from: defaultRange.from, to: defaultRange.to, preset: "1y" };
        }
      }

      // Keep persisted map aligned with currently available dashboards.
      for (const dashboardId of Object.keys(next)) {
        if (!dashboards.some((d) => d.id === dashboardId)) {
          delete next[dashboardId];
        }
      }

      return next;
    });
  }, [dashboards, defaultRange.from, defaultRange.to, hasDashboardsLoaded]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(DASHBOARD_RANGE_STORAGE_KEY, JSON.stringify(rangesByDashboard));
  }, [rangesByDashboard]);

  useEffect(() => {
    if (!hasDashboardsLoaded) {
      return;
    }

    setLayoutByDashboard((current) => {
      const next = { ...current };
      for (const dashboard of dashboards) {
        if (!next[dashboard.id]) {
          next[dashboard.id] = { w: 6, h: 4 };
        }
      }

      for (const dashboardId of Object.keys(next)) {
        if (!dashboards.some((d) => d.id === dashboardId)) {
          delete next[dashboardId];
        }
      }

      return next;
    });
  }, [dashboards, hasDashboardsLoaded]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(DASHBOARD_LAYOUT_STORAGE_KEY, JSON.stringify(layoutByDashboard));
  }, [layoutByDashboard]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(
      DASHBOARD_BOARD_STORAGE_KEY,
      JSON.stringify({
        activeId: selectedDashboardId,
        boardIds: selectedDashboardIds,
        search: dashboardSearch,
      } satisfies BoardViewState)
    );
  }, [dashboardSearch, selectedDashboardId, selectedDashboardIds]);

  useEffect(() => {
    if (mode === "edit" && selectedDashboard) {
      setName(selectedDashboard.name);
      setDescription(selectedDashboard.description || "");
      setDashboardType(selectedDashboard.dashboardType);
      setChartType(selectedDashboard.chartType || "Bar");
      setIssueType(selectedDashboard.issueType);
      setLabelFilterMode((selectedDashboard.labelFilterMode || "AllIssues") as LabelFilterMode);
      setSelectedLabelIds(selectedDashboard.labelIds || []);
      setShowContributors(selectedDashboard.showContributors);
      setSelectedRepositoryIds(selectedDashboard.repositoryIds || []);
      setSelectedProjectIds(selectedDashboard.projectIds || []);
    }
  }, [mode, selectedDashboard]);

  const visibleDashboards = useMemo(() => {
    const term = dashboardSearch.trim().toLowerCase();
    let filtered = !term
      ? dashboards
      : dashboards.filter((d) =>
        d.name.toLowerCase().includes(term) ||
        (d.description || "").toLowerCase().includes(term) ||
        d.dashboardType.toLowerCase().includes(term));

    if (chartTypeFilter !== "all") {
      filtered = filtered.filter((d) => (d.chartType || "").toLowerCase() === chartTypeFilter.toLowerCase());
    }

    if (dashboardSort === "name") {
      return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (dashboardSort === "updated") {
      return [...filtered].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }

    return filtered;
  }, [chartTypeFilter, dashboardSearch, dashboardSort, dashboards]);

  const selectedDashboardsForBoard = useMemo(() => {
    const byId = new Map(dashboards.map((d) => [d.id, d]));
    const visibleIds = new Set(visibleDashboards.map((d) => d.id));
    return selectedDashboardIds
      .map((id) => byId.get(id))
      .filter((d): d is NonNullable<typeof d> => Boolean(d) && visibleIds.has(d.id));
  }, [dashboards, selectedDashboardIds, visibleDashboards]);
  const hasVisibleSelection = selectedDashboardsForBoard.some((d) => d.id === selectedDashboardId);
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
  const filteredLabels = useMemo(() => {
    const term = labelFilter.trim().toLowerCase();
    const repositoryScoped = selectedRepositoryIds.length > 0
      ? labels.filter((label) => selectedRepositoryIds.includes(label.repositoryId))
      : labels;
    if (!term) {
      return repositoryScoped;
    }

    return repositoryScoped.filter((label) =>
      label.name.toLowerCase().includes(term) ||
      (label.description || "").toLowerCase().includes(term));
  }, [labelFilter, labels, selectedRepositoryIds]);
  const isLabelSelectionRequired = labelFilterMode === "AnySelectedLabel" || labelFilterMode === "OnlySelectedLabel";
  const isDashboardFormValid = name.trim().length > 0 && (!isLabelSelectionRequired || selectedLabelIds.length > 0);

  const boardMetricsQueries = useQueries({
    queries: selectedDashboardsForBoard.map((d) => ({
      queryKey: ["dashboardBoardMetrics", d.id, rangesByDashboard[d.id]?.from, rangesByDashboard[d.id]?.to],
      queryFn: () => gitInsightApi.getDashboardMetrics(d.id, rangesByDashboard[d.id]?.from, rangesByDashboard[d.id]?.to),
      enabled: Boolean(rangesByDashboard[d.id]),
      refetchInterval: 15000,
    })),
  });
  const boardDashboardDetailsQueries = useQueries({
    queries: selectedDashboardsForBoard.map((d) => ({
      queryKey: ["dashboardBoardDetail", d.id],
      queryFn: () => gitInsightApi.getDashboardById(d.id),
      enabled: Boolean(d.id),
      staleTime: 10000,
    })),
  });
  const boardIssuesQueries = useQueries({
    queries: selectedDashboardsForBoard.map((d) => ({
      queryKey: ["dashboardBoardIssues", d.id, issueListModeByDashboard[d.id] || "configured", issueListLabelByDashboard[d.id] || ""],
      queryFn: () => gitInsightApi.getDashboardIssues(d.id, issueListModeByDashboard[d.id] || "configured", issueListLabelByDashboard[d.id] || undefined, 0, 12),
      enabled: Boolean(d.id),
      staleTime: 10000,
    })),
  });

  const resetForm = () => {
    setName("");
    setDescription("");
    setDashboardType("Overview");
    setChartType("Bar");
    setIssueType("All");
    setLabelFilterMode("AllIssues");
    setSelectedLabelIds([]);
    setLabelFilter("");
    setShowContributors(true);
    setSelectedRepositoryIds([]);
    setSelectedProjectIds([]);
    setRepositoryFilter("");
    setProjectFilter("");
  };

  const toggleSelection = (current: string[], id: string, setter: (next: string[]) => void) => {
    setter(current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  };

  const issueBreakdown = (metrics: { issueCounts: { open: number; closed: number; pullRequests: number } }) =>
    [
      { name: "Open", value: metrics.issueCounts.open, fill: "#10b981" },
      { name: "Closed", value: metrics.issueCounts.closed, fill: "#3b82f6" },
      ...(metrics.issueCounts.pullRequests > 0 ? [{ name: "PRs", value: metrics.issueCounts.pullRequests, fill: "#a855f7" }] : []),
    ].filter((x) => x.value > 0);

  const labelBreakdown = (metrics: { labelBreakdown?: Array<{ name: string; count: number }> }) =>
    (metrics.labelBreakdown || [])
      .filter((x) => x.count > 0)
      .slice(0, 10)
      .map((x, index) => ({
        name: x.name,
        value: x.count,
        fill: piePalette[index % piePalette.length],
      }));

  const updateTileLayout = (dashboardId: string, updater: (current: TileLayout) => TileLayout) => {
    setLayoutByDashboard((current) => {
      const existing = current[dashboardId] || { w: 6, h: 4 };
      const nextLayout = updater(existing);
      const normalized = {
        w: Math.max(3, Math.min(12, nextLayout.w)),
        h: Math.max(2, Math.min(6, nextLayout.h)),
      };
      return { ...current, [dashboardId]: normalized };
    });
  };

  const moveDashboardByStep = (dashboardId: string, step: number) => {
    setSelectedDashboardIds((current) => {
      const from = current.indexOf(dashboardId);
      if (from < 0) {
        return current;
      }
      const to = Math.max(0, Math.min(current.length - 1, from + step));
      if (to === from) {
        return current;
      }

      const next = [...current];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  const moveDashboardByDrop = (targetId: string) => {
    if (!draggedDashboardId || draggedDashboardId === targetId) {
      return;
    }

    setSelectedDashboardIds((current) => {
      const from = current.indexOf(draggedDashboardId);
      const to = current.indexOf(targetId);
      if (from < 0 || to < 0) {
        return current;
      }

      const next = [...current];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  useEffect(() => {
    if (!hasDashboardsLoaded) {
      return;
    }

    if (visibleDashboards.length === 0) {
      setSelectedDashboardId("");
      return;
    }

    if (!visibleDashboards.some((d) => d.id === selectedDashboardId)) {
      setSelectedDashboardId(visibleDashboards[0].id);
    }
  }, [selectedDashboardId, visibleDashboards, hasDashboardsLoaded]);

  const handleDuplicateSelected = async () => {
    if (!selectedDashboardId || !hasVisibleSelection) {
      return;
    }

    const full = await gitInsightApi.getDashboardById(selectedDashboardId);
    const duplicated = await createDashboard.mutateAsync({
      name: `${full.name} Copy`,
      description: full.description || undefined,
      dashboardType: full.dashboardType,
      chartType: full.chartType,
      issueType: full.issueType,
      labelFilterMode: full.labelFilterMode || "AllIssues",
      labelIds: full.labelIds || [],
      showContributors: full.showContributors,
      repositoryIds: full.repositoryIds,
      projectIds: full.projectIds,
    });
    setSelectedDashboardId(duplicated.id);
  };

  const handleDeleteSelected = async () => {
    if (!selectedDashboardId || !hasVisibleSelection) {
      return;
    }

    const dashboardToDelete = dashboards.find((d) => d.id === selectedDashboardId);
    if (!dashboardToDelete) {
      return;
    }

    if (!window.confirm(`Delete dashboard '${dashboardToDelete.name}'?`)) {
      return;
    }

    await deleteDashboard.mutateAsync(selectedDashboardId);
    setSelectedDashboardIds((current) => current.filter((x) => x !== selectedDashboardId));
    setSelectedDashboardId("");
  };

  return (
    <div className="animate-slide-in">
      <div className="sticky top-14 z-10 mb-4 bg-background/95 pb-2 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mb-3 grid grid-cols-1 gap-3 lg:grid-cols-[1fr_auto_1fr] lg:items-center">
          <div className="lg:justify-self-start">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Dashboards</h1>
            <p className="text-sm text-muted-foreground mt-1">Chart-first dashboard board with selection-based actions</p>
          </div>
          <div className="lg:justify-self-center">
            <input
              value={dashboardSearch}
              onChange={(event) => setDashboardSearch(event.target.value)}
              placeholder="Search charts..."
              className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground w-full lg:w-[380px]"
            />
          </div>
          <div className="flex flex-wrap gap-2 lg:justify-self-end lg:justify-end">
            <Button size="sm" variant="outline" className="gap-1.5" disabled={!hasVisibleSelection || createDashboard.isPending} onClick={handleDuplicateSelected}>
              <Copy className="h-3.5 w-3.5" /> Duplicate
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5" disabled={!hasVisibleSelection} onClick={() => setMode("edit")}>
              <Pencil className="h-3.5 w-3.5" /> Edit
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5" disabled={!hasVisibleSelection || deleteDashboard.isPending} onClick={handleDeleteSelected}>
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </Button>
            <Button size="sm" className="gap-1.5" onClick={() => { setMode("create"); resetForm(); }}>
              <Plus className="h-3.5 w-3.5" /> New Dashboard
            </Button>
          </div>
        </div>
        <div className="glass-panel rounded-lg p-2.5 flex flex-wrap items-center gap-2">
          <div className="text-xs text-muted-foreground px-2">Chart filter</div>
          <Button size="sm" variant={chartTypeFilter === "all" ? "default" : "outline"} onClick={() => setChartTypeFilter("all")}>All</Button>
          {chartTypes.map((type) => (
            <Button key={type} size="sm" variant={chartTypeFilter.toLowerCase() === type.toLowerCase() ? "default" : "outline"} onClick={() => setChartTypeFilter(type)}>
              {type}
            </Button>
          ))}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div className="text-xs text-muted-foreground">Sort</div>
            <Button size="sm" variant={dashboardSort === "board" ? "default" : "outline"} onClick={() => setDashboardSort("board")}>Board</Button>
            <Button size="sm" variant={dashboardSort === "name" ? "default" : "outline"} onClick={() => setDashboardSort("name")}>Name</Button>
            <Button size="sm" variant={dashboardSort === "updated" ? "default" : "outline"} onClick={() => setDashboardSort("updated")}>Updated</Button>
            <div className="text-xs text-muted-foreground ml-2">Density</div>
            <Button size="icon" variant={boardDensity === "compact" ? "default" : "outline"} onClick={() => setBoardDensity("compact")} title="Compact">
              <Rows2 className="h-3.5 w-3.5" />
            </Button>
            <Button size="icon" variant={boardDensity === "comfortable" ? "default" : "outline"} onClick={() => setBoardDensity("comfortable")} title="Comfortable">
              <Rows3 className="h-3.5 w-3.5" />
            </Button>
            <Button size="icon" variant={boardDensity === "spacious" ? "default" : "outline"} onClick={() => setBoardDensity("spacious")} title="Spacious">
              <Columns3 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={Boolean(mode)} onOpenChange={(open) => { if (!open) setMode(null); }}>
        <DialogContent className="max-w-5xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{mode === "create" ? "Create Dashboard" : "Edit Dashboard"}</DialogTitle>
            <DialogDescription>
              Pick chart behavior, scope (repositories/projects), and optional label filters.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <div className="text-xs text-muted-foreground mb-1">Dashboard name</div>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Core Bugs" className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground" />
              </div>
              <div>
                <div className="text-xs text-muted-foreground mb-1">Description</div>
                <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional context" className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <div>
                <div className="text-xs text-muted-foreground mb-1">Dashboard type</div>
                <select value={dashboardType} onChange={(e) => setDashboardType(e.target.value)} className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground">
                  <option value="Overview">Overview</option>
                  <option value="Quantity">Quantity</option>
                  <option value="Delivery">Delivery</option>
                  <option value="Quality">Quality</option>
                  <option value="Team">Team</option>
                </select>
              </div>
              <div>
                <div className="text-xs text-muted-foreground mb-1">Chart type</div>
                <select value={chartType} onChange={(e) => setChartType(e.target.value)} className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground">
                  {chartTypes.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </div>
              <div>
                <div className="text-xs text-muted-foreground mb-1">Issue type</div>
                <select value={issueType} onChange={(e) => setIssueType(e.target.value)} className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground">
                  <option value="All">All issues</option>
                  <option value="Open">Open only</option>
                  <option value="Closed">Closed only</option>
                  <option value="Bug">Bugs</option>
                  <option value="PullRequest">Pull requests</option>
                </select>
              </div>
              <div>
                <div className="text-xs text-muted-foreground mb-1">Label filter mode</div>
                <select value={labelFilterMode} onChange={(e) => setLabelFilterMode(e.target.value as LabelFilterMode)} className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground">
                  <option value="AllIssues">No labels (status)</option>
                  <option value="AllLabels">All labels</option>
                  <option value="AnySelectedLabel">Any selected label</option>
                  <option value="OnlySelectedLabel">Only selected labels</option>
                </select>
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 text-sm text-foreground px-2 py-2">
                  <input type="checkbox" checked={showContributors} onChange={(e) => setShowContributors(e.target.checked)} />
                  Show contributors
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-md border border-border p-3">
                <div className="text-xs text-muted-foreground mb-2">Repositories ({selectedRepositoryIds.length})</div>
                <input
                  value={repositoryFilter}
                  onChange={(e) => setRepositoryFilter(e.target.value)}
                  placeholder="Search repositories..."
                  className="w-full bg-input border border-border rounded-md px-2 py-1.5 text-xs text-foreground mb-2"
                />
                <div className="max-h-36 overflow-auto space-y-1">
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
                <div className="text-xs text-muted-foreground mb-2">Projects ({selectedProjectIds.length})</div>
                <input
                  value={projectFilter}
                  onChange={(e) => setProjectFilter(e.target.value)}
                  placeholder="Search projects..."
                  className="w-full bg-input border border-border rounded-md px-2 py-1.5 text-xs text-foreground mb-2"
                />
                <div className="max-h-36 overflow-auto space-y-1">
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

            <div className="rounded-md border border-border p-3">
              <div className="text-xs text-muted-foreground mb-2">
                Labels ({selectedLabelIds.length}){isLabelSelectionRequired ? " - required for current mode" : ""}
              </div>
              <input
                value={labelFilter}
                onChange={(e) => setLabelFilter(e.target.value)}
                placeholder="Search labels..."
                className="w-full bg-input border border-border rounded-md px-2 py-1.5 text-xs text-foreground mb-2"
              />
              <div className="max-h-36 overflow-auto grid grid-cols-1 md:grid-cols-2 gap-1">
                {filteredLabels.map((label) => (
                  <label key={label.id} className="flex items-center gap-2 text-sm text-foreground">
                    <input type="checkbox" checked={selectedLabelIds.includes(label.id)} onChange={() => toggleSelection(selectedLabelIds, label.id, setSelectedLabelIds)} />
                    <span className="inline-block h-2.5 w-2.5 rounded-full border border-border" style={{ backgroundColor: `#${label.color}` }} />
                    {label.name}
                  </label>
                ))}
                {filteredLabels.length === 0 && (
                  <div className="text-xs text-muted-foreground">No labels match your search. Run sync if labels are missing.</div>
                )}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button size="sm" variant="outline" onClick={() => setMode(null)}>Cancel</Button>
            <Button
              size="sm"
              disabled={!isDashboardFormValid || createDashboard.isPending || updateDashboard.isPending}
              onClick={async () => {
                if (mode === "create") {
                  const created = await createDashboard.mutateAsync({
                    name: name.trim(),
                    description: description.trim() || undefined,
                    dashboardType,
                    chartType,
                    issueType,
                    labelFilterMode,
                    labelIds: selectedLabelIds,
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
                    labelFilterMode,
                    labelIds: selectedLabelIds,
                    showContributors,
                    repositoryIds: selectedRepositoryIds,
                    projectIds: selectedProjectIds,
                  });
                }
                setMode(null);
              }}
            >
              {mode === "create" ? "Create Dashboard" : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className={`grid grid-cols-12 gap-4 ${boardDensity === "compact" ? "auto-rows-[100px]" : boardDensity === "spacious" ? "auto-rows-[150px]" : "auto-rows-[120px]"}`}>
        {selectedDashboardsForBoard.map((dashboard, index) => {
          const metricsQuery = boardMetricsQueries[index];
          const detailQuery = boardDashboardDetailsQueries[index];
          const issuesQuery = boardIssuesQueries[index];
          const dashboardDetail = detailQuery?.data;
          const metrics = metricsQuery?.data;
          const issueList = issuesQuery?.data;
          const range = rangesByDashboard[dashboard.id] || { from: defaultRange.from, to: defaultRange.to, preset: "1y" };
          const tile = layoutByDashboard[dashboard.id] || { w: 6, h: 4 };
          const resolvedChartType = (dashboard.chartType || "Bar").toLowerCase();
          const isCommitChart = resolvedChartType === "commitsprogress" || resolvedChartType === "linesaddedprogress";
          const isQuantityDashboard = dashboard.dashboardType.toLowerCase() === "quantity" || resolvedChartType === "quantitycard";
          const velocity = metrics?.velocity || [];
          const commitProgress = metrics?.commitProgress || [];
          const totalCommits = commitProgress.reduce((sum, point) => sum + (point.commits || 0), 0);
          const totalLinesAdded = commitProgress.reduce((sum, point) => sum + (point.linesAdded || 0), 0);
          const activeCommitDays = commitProgress.filter((point) => (point.commits || 0) > 0).length;
          const avgCommitsPerActiveDay = activeCommitDays > 0 ? totalCommits / activeCommitDays : 0;
          const contributors = (metrics?.contributors || []).slice(0, 7).map((x) => ({ name: x.login, total: x.totalIssues }));
          const issues = metrics
            ? dashboard.labelFilterMode === "AllLabels"
              ? (() => {
                const labelData = labelBreakdown(metrics);
                return labelData.length > 0 ? labelData : issueBreakdown(metrics);
              })()
              : issueBreakdown(metrics)
            : [];
          const quantityCount = metrics
            ? dashboard.issueType.toLowerCase() === "open"
              ? metrics.issueCounts.open
              : dashboard.issueType.toLowerCase() === "closed"
                ? metrics.issueCounts.closed
                : metrics.issueCounts.total
            : 0;
          const listMode = issueListModeByDashboard[dashboard.id] || "configured";
          const listLabelId = issueListLabelByDashboard[dashboard.id] || "";
          const configuredLabelIds = dashboardDetail?.labelIds || [];
          const configuredLabelNames = new Set(configuredLabelIds);
          const labelOptions = labels
            .filter((label) => configuredLabelIds.length === 0 || configuredLabelNames.has(label.id))
            .map((label) => ({ id: label.id, name: label.name }));

          return (
            <div
              key={dashboard.id}
              className={`glass-panel rounded-xl p-4 h-full overflow-auto cursor-pointer transition-all duration-200 hover:shadow-lg hover:border-primary/20 ${selectedDashboardId === dashboard.id ? "ring-2 ring-primary shadow-[0_0_0_1px_hsl(var(--primary)/0.25)]" : ""} ${dragOverDashboardId === dashboard.id ? "ring-2 ring-primary/60" : ""}`}
              style={{ gridColumn: `span ${tile.w}`, gridRow: `span ${tile.h}` }}
              draggable
              onClick={() => setSelectedDashboardId(dashboard.id)}
              onDragStart={() => {
                setDraggedDashboardId(dashboard.id);
                setDragOverDashboardId(null);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverDashboardId !== dashboard.id) {
                  setDragOverDashboardId(dashboard.id);
                }
              }}
              onDragLeave={() => {
                if (dragOverDashboardId === dashboard.id) {
                  setDragOverDashboardId(null);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                moveDashboardByDrop(dashboard.id);
                setDraggedDashboardId(null);
                setDragOverDashboardId(null);
              }}
              onDragEnd={() => {
                setDraggedDashboardId(null);
                setDragOverDashboardId(null);
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{dashboard.name}</h3>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <Badge variant="outline">{dashboard.dashboardType}</Badge>
                    <Badge variant="secondary">{dashboard.chartType}</Badge>
                    <Badge variant="outline">{dashboard.issueType}</Badge>
                    <Badge variant="outline">{dashboard.labelFilterMode}</Badge>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="inline-flex items-center justify-center h-7 w-7 rounded border border-border text-muted-foreground hover:text-foreground hover:bg-accent"
                    title="Move up"
                    onClick={() => moveDashboardByStep(dashboard.id, -1)}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className="inline-flex items-center justify-center h-7 w-7 rounded border border-border text-muted-foreground hover:text-foreground hover:bg-accent"
                    title="Move down"
                    onClick={() => moveDashboardByStep(dashboard.id, 1)}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className="inline-flex items-center justify-center h-7 w-7 rounded border border-border text-muted-foreground hover:text-foreground hover:bg-accent"
                    title="Narrower"
                    onClick={() => updateTileLayout(dashboard.id, (current) => ({ ...current, w: current.w - 1 }))}
                  >
                    <Minimize2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className="inline-flex items-center justify-center h-7 w-7 rounded border border-border text-muted-foreground hover:text-foreground hover:bg-accent"
                    title="Wider"
                    onClick={() => updateTileLayout(dashboard.id, (current) => ({ ...current, w: current.w + 1 }))}
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className="inline-flex items-center justify-center h-7 w-7 rounded border border-border text-muted-foreground hover:text-foreground hover:bg-accent"
                    title="Shorter"
                    onClick={() => updateTileLayout(dashboard.id, (current) => ({ ...current, h: current.h - 1 }))}
                  >
                    H-
                  </button>
                  <button
                    type="button"
                    className="inline-flex items-center justify-center h-7 w-7 rounded border border-border text-muted-foreground hover:text-foreground hover:bg-accent"
                    title="Taller"
                    onClick={() => updateTileLayout(dashboard.id, (current) => ({ ...current, h: current.h + 1 }))}
                  >
                    H+
                  </button>
                  <select
                    value={dashboard.chartType || "Bar"}
                    disabled={!dashboardDetail || updateDashboard.isPending}
                    onChange={async (e) => {
                      if (!dashboardDetail) {
                        return;
                      }

                      await updateDashboard.mutateAsync({
                        dashboardId: dashboard.id,
                        name: dashboardDetail.name,
                        description: dashboardDetail.description || undefined,
                        dashboardType: dashboardDetail.dashboardType,
                        chartType: e.target.value,
                        issueType: dashboardDetail.issueType,
                        labelFilterMode: dashboardDetail.labelFilterMode,
                        labelIds: dashboardDetail.labelIds || [],
                        showContributors: dashboardDetail.showContributors,
                        repositoryIds: dashboardDetail.repositoryIds,
                        projectIds: dashboardDetail.projectIds,
                      });
                    }}
                    className="bg-input border border-border rounded-md px-2 py-1 text-xs text-foreground"
                  >
                    {chartTypes.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                  <select
                    value={listMode}
                    onChange={(e) => setIssueListModeByDashboard((current) => ({ ...current, [dashboard.id]: e.target.value as IssueListMode }))}
                    className="bg-input border border-border rounded-md px-2 py-1 text-xs text-foreground"
                  >
                    <option value="configured">Issues by dashboard labels</option>
                    <option value="all">All issues</option>
                  </select>
                  <select
                    value={listLabelId}
                    onChange={(e) => setIssueListLabelByDashboard((current) => ({ ...current, [dashboard.id]: e.target.value }))}
                    className="bg-input border border-border rounded-md px-2 py-1 text-xs text-foreground"
                  >
                    <option value="">All labels</option>
                    {labelOptions.map((label) => <option key={label.id} value={label.id}>{label.name}</option>)}
                  </select>
                  <select
                    value={range.preset}
                    onChange={(e) => {
                      const value = e.target.value as RangePreset;
                      if (value === "custom") {
                        setRangesByDashboard((current) => ({ ...current, [dashboard.id]: { ...range, preset: value } }));
                        return;
                      }
                      const presetRange = getPresetRange(value);
                      setRangesByDashboard((current) => ({ ...current, [dashboard.id]: { ...presetRange, preset: value } }));
                    }}
                    className="bg-input border border-border rounded-md px-2 py-1 text-xs text-foreground"
                  >
                    <option value="all">All time</option>
                    <option value="1y">1 year</option>
                    <option value="6m">6 months</option>
                    <option value="1m">1 month</option>
                    <option value="custom">Custom</option>
                  </select>
                  <input
                    type="date"
                    value={range.from}
                    onChange={(e) => setRangesByDashboard((current) => ({ ...current, [dashboard.id]: { ...range, from: e.target.value, preset: "custom" } }))}
                    className="bg-input border border-border rounded-md px-2 py-1 text-xs text-foreground"
                  />
                  <input
                    type="date"
                    value={range.to}
                    onChange={(e) => setRangesByDashboard((current) => ({ ...current, [dashboard.id]: { ...range, to: e.target.value, preset: "custom" } }))}
                    className="bg-input border border-border rounded-md px-2 py-1 text-xs text-foreground"
                  />
                </div>
              </div>

              {metricsQuery?.isLoading && <div className="text-xs text-muted-foreground">Loading metrics...</div>}
              {metrics && (
                <>
                  {isQuantityDashboard ? (
                    <div className="h-[calc(100%-52px)] min-h-[220px] rounded-md border border-border bg-gradient-to-b from-accent/30 to-accent/10 flex items-center justify-center text-center">
                      <div>
                        <div className="text-sm text-muted-foreground mb-2">{dashboard.issueType} Count</div>
                        <div className="text-8xl font-bold text-foreground leading-none">{quantityCount}</div>
                        <div className="text-xs text-muted-foreground mt-3">{dashboard.name}</div>
                      </div>
                    </div>
                  ) : resolvedChartType === "issues" ? (
                    <div className="rounded-md border border-border px-3 py-2 bg-accent/10 text-xs text-muted-foreground">
                      Issues-focused view. Use filters above to show all issues or by selected labels.
                    </div>
                  ) : (
                    <>
                      <div className={`grid gap-2 mb-3 ${isCommitChart ? "grid-cols-2 md:grid-cols-5" : "grid-cols-2 md:grid-cols-6"}`}>
                        <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">Repos</div><div className="text-sm">{metrics.repositoryCount}</div></div>
                        <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">Projects</div><div className="text-sm">{metrics.projectCount}</div></div>
                        {isCommitChart ? (
                          <>
                            <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">Commits</div><div className="text-sm">{totalCommits}</div></div>
                            <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">Lines Added</div><div className="text-sm">{totalLinesAdded}</div></div>
                            <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">Avg/Active Day</div><div className="text-sm">{avgCommitsPerActiveDay.toFixed(1)}</div></div>
                          </>
                        ) : (
                          <>
                            <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">Total</div><div className="text-sm">{metrics.issueCounts.total}</div></div>
                            <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">Open</div><div className="text-sm">{metrics.issueCounts.open}</div></div>
                            <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">Closed</div><div className="text-sm">{metrics.issueCounts.closed}</div></div>
                            <div className="rounded-md border border-border px-3 py-2"><div className="text-xs text-muted-foreground">PRs</div><div className="text-sm">{metrics.issueCounts.pullRequests}</div></div>
                          </>
                        )}
                      </div>

                      <div className="h-72 w-full rounded-md border border-border p-2 bg-accent/20">
                        <ResponsiveContainer width="100%" height="100%">
                          {resolvedChartType === "pie" ? (
                            <PieChart>
                              <Pie
                                data={issues}
                                dataKey="value"
                                nameKey="name"
                                cx="50%"
                                cy="52%"
                                outerRadius={96}
                                labelLine={false}
                                label={({ cx, cy, midAngle, innerRadius, outerRadius, value }) => {
                                  const rawValue = typeof value === "number" ? value : Number(value);
                                  if (!Number.isFinite(rawValue) || rawValue <= 0) {
                                    return null;
                                  }

                                  const radius = innerRadius + (outerRadius - innerRadius) * 0.62;
                                  const radians = Math.PI / 180;
                                  const x = cx + radius * Math.cos(-midAngle * radians);
                                  const y = cy + radius * Math.sin(-midAngle * radians);

                                  return (
                                    <text
                                      x={x}
                                      y={y}
                                      fill="#e2e8f0"
                                      textAnchor="middle"
                                      dominantBaseline="central"
                                      fontSize={12}
                                      fontWeight={600}
                                    >
                                      {rawValue}
                                    </text>
                                  );
                                }}
                              >
                                {issues.map((item) => <Cell key={item.name} fill={item.fill} />)}
                              </Pie>
                              <Tooltip />
                              <Legend formatter={(value, entry: any) => `${value} (${entry?.payload?.value ?? 0})`} />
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
                          ) : resolvedChartType === "commitsprogress" ? (
                            <LineChart data={commitProgress}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="date" />
                              <YAxis />
                              <Tooltip />
                              <Legend />
                              <Line type="monotone" dataKey="commits" stroke="#22c55e" strokeWidth={2.5} dot={false} name="Commits" />
                            </LineChart>
                          ) : resolvedChartType === "linesaddedprogress" ? (
                            <BarChart data={commitProgress}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="date" />
                              <YAxis />
                              <Tooltip />
                              <Legend />
                              <Bar dataKey="linesAdded" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Lines Added" />
                            </BarChart>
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
                </>
              )}

              {resolvedChartType === "issues" && (
                <div className="mt-3">
                  <div className="text-xs text-muted-foreground mb-2">Issues ({issueList?.total ?? 0})</div>
                  {issuesQuery?.isLoading && <div className="text-xs text-muted-foreground">Loading issues...</div>}
                  <div className="space-y-1">
                    {(issueList?.items || []).map((issue) => (
                      <div key={issue.id} className="rounded border border-border px-2 py-1">
                        {issue.url ? (
                          <a
                            href={issue.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-primary hover:underline"
                          >
                            #{issue.number} {issue.title}
                          </a>
                        ) : (
                          <div className="text-xs text-foreground">#{issue.number} {issue.title}</div>
                        )}
                        <div className="text-[11px] text-muted-foreground flex flex-wrap gap-1 mt-1">
                          {(issue.labels || []).length > 0 ? issue.labels.map((label) => (
                            <span key={`${issue.id}-${label}`} className="rounded border border-border px-1.5 py-0.5">{label}</span>
                          )) : <span>No labels</span>}
                        </div>
                      </div>
                    ))}
                    {issueList && issueList.items.length === 0 && (
                      <div className="text-xs text-muted-foreground">No issues for current label filter.</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {dashboards.length === 0 && !dashboardsQuery.isLoading && (
        <div className="glass-panel rounded-lg p-8 text-center">
          <div className="text-base font-medium text-foreground mb-1">No dashboards yet</div>
          <div className="text-sm text-muted-foreground mb-4">Create your first chart board to start tracking engineering flow.</div>
          <Button size="sm" className="gap-1.5" onClick={() => { setMode("create"); resetForm(); }}>
            <Plus className="h-3.5 w-3.5" /> Create Dashboard
          </Button>
        </div>
      )}
      {selectedDashboardsForBoard.length === 0 && !dashboardsQuery.isLoading && (
        <div className="text-sm text-muted-foreground mt-3">No charts match your search.</div>
      )}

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
