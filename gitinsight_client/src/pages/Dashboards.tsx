import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQueries } from "@tanstack/react-query";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis } from "recharts";
import GridLayout, { WidthProvider, type Layout } from "react-grid-layout";
import { Copy, GripVertical, Maximize2, Minimize2, Pencil, Plus, Trash2, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useAppConfigStore } from "@/store/useAppConfigStore";
import { gitInsightApi } from "@/services/api/gitInsightApi";
import { useCreateDashboard, useDashboard, useDashboards, useDeleteDashboard, useDeleteSubDashboard, useLabels, useProjects, useRepositories, useSubDashboards, useUpdateDashboard, useUpdateSubDashboard } from "@/hooks/useGitInsight";
import { buildDashboardStatItems, buildDashboardTitle, buildIssueTimeSeriesSummary, buildLinesAddedSeries, chartTypeOptions, clampTileLayout, dashboardTypeOptions, getChartOption, getInitialSelection, getIssueListScrollClasses, getIssueMetricDisplayModeOption, getIssueMetricKeyOption, getIssueTypeOption, getScopedItems, getVisibleDashboardControls, isIssueTimeSeriesChart, issueMetricDisplayModeOptions, issueMetricKeyOptions, issueTypeOptions, labelFilterModeOptions, mergeVisibleDashboardOrder, normalizeDashboardLayouts, normalizeDashboardRanges, packDashboardLayouts, type DashboardDateRange, type DashboardRangePreset, type DashboardTileLayout } from "@/pages/dashboards/dashboardUtils";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";

type FormMode = "create" | "edit" | null;
type RangePreset = DashboardRangePreset;
type DateRange = DashboardDateRange;
type TileLayout = DashboardTileLayout;
type IssueListMode = "configured" | "all";
type BoardDensity = "compact" | "comfortable" | "spacious";
type DashboardSort = "board" | "name" | "updated";
type LabelFilterMode = "AllIssues" | "AllLabels" | "AnySelectedLabel" | "OnlySelectedLabel";

const RANGE_KEY = "gitinsight.dashboardRanges.v2";
const LAYOUT_KEY = "gitinsight.dashboardLayout.v2";
const BOARD_KEY = "gitinsight.dashboardBoard.v2";
const LAST_SUBDASHBOARD_KEY = "gitinsight.activeSubDashboard";
const PIE = ["#14b8a6", "#3b82f6", "#f59e0b", "#22c55e", "#ef4444", "#8b5cf6", "#06b6d4", "#f97316"];
const DashboardGridLayout = WidthProvider(GridLayout);

function getScopedStorageKey(baseKey: string, subDashboardId: string) {
  return `${baseKey}.${subDashboardId}`;
}

function dedupeIds(ids: string[]) {
  return ids.filter((id, index) => ids.indexOf(id) === index);
}

function arraysEqual(left: string[], right: string[]) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function getPresetRange(preset: Exclude<RangePreset, "custom">) {
  const now = new Date();
  const to = now.toISOString().slice(0, 10);
  if (preset === "all") return { from: "1970-01-01", to };
  const from = new Date(now);
  if (preset === "1y") from.setFullYear(now.getFullYear() - 1);
  else if (preset === "6m") from.setMonth(now.getMonth() - 6);
  else from.setMonth(now.getMonth() - 1);
  return { from: from.toISOString().slice(0, 10), to };
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch {
    return fallback;
  }
}

function formatMatrixPercent(value: number, total: number) {
  if (total === 0) {
    return "0%";
  }

  return `${Math.round(value * 100)}%`;
}

function getMatrixBarStyle(bugPercentage: number, total: number) {
  if (total === 0) {
    return "linear-gradient(90deg, rgba(148,163,184,0.18) 0%, rgba(148,163,184,0.18) 100%)";
  }

  const bug = Math.round(bugPercentage * 1000) / 10;
  const taskStart = Math.max(0, Math.min(100, bug));
  return `linear-gradient(90deg, rgba(20,184,166,0.9) 0%, rgba(20,184,166,0.9) ${taskStart}%, rgba(59,130,246,0.88) ${taskStart}%, rgba(59,130,246,0.88) 100%)`;
}

function getToolbarChipClass(active: boolean) {
  return cn(
    "rounded-full border px-3.5 transition-all",
    active
      ? "border-primary/35 bg-primary text-primary-foreground shadow-[0_10px_24px_-18px_hsl(var(--primary)/0.95)] hover:bg-primary/90 hover:text-primary-foreground"
      : "border-border/70 bg-background/70 text-muted-foreground hover:border-primary/25 hover:bg-background hover:text-foreground"
  );
}

function OptionGroup({ label, value, options, onChange, cols = "md:grid-cols-2" }: { label: string; value: string; options: Array<{ value: string; label: string; description: string }>; onChange: (value: string) => void; cols?: string }) {
  return (
    <div className="space-y-2">
      <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">{label}</div>
      <div className={cn("grid gap-2", cols)}>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <Tooltip key={option.value}>
              <TooltipTrigger asChild>
                <button type="button" onClick={() => onChange(option.value)} className={cn("rounded-2xl border px-4 py-3 text-left transition-all", active ? "border-primary bg-card shadow-[0_0_0_1px_hsl(var(--primary)/0.2)]" : "border-border bg-card hover:border-primary/35 hover:bg-accent/40")}>
                  <div className="text-sm font-semibold text-foreground">{option.label}</div>
                  <div className="mt-1 text-xs leading-5 text-muted-foreground">{option.description}</div>
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs text-xs leading-5">{option.description}</TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </div>
  );
}

const Dashboards = () => {
  const navigate = useNavigate();
  const { subDashboardId = "" } = useParams<{ subDashboardId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mode, setMode] = useState<FormMode>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isRenameWorkspaceOpen, setIsRenameWorkspaceOpen] = useState(false);
  const [workspaceName, setWorkspaceName] = useState("");
  const [isDeleteWorkspaceOpen, setIsDeleteWorkspaceOpen] = useState(false);
  const [dashboardType, setDashboardType] = useState("Overview");
  const [chartType, setChartType] = useState("Bar");
  const [issueType, setIssueType] = useState("All");
  const [labelFilterMode, setLabelFilterMode] = useState<LabelFilterMode>("AllIssues");
  const [selectedLabelIds, setSelectedLabelIds] = useState<string[]>([]);
  const [labelFilter, setLabelFilter] = useState("");
  const [showContributors, setShowContributors] = useState(true);
  const [issueMetricKey, setIssueMetricKey] = useState("BugTotal");
  const [issueMetricDisplayMode, setIssueMetricDisplayMode] = useState("DailyChart");
  const [selectedRepositoryIds, setSelectedRepositoryIds] = useState<string[]>([]);
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [repositoryFilter, setRepositoryFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const scopedBoardKey = getScopedStorageKey(BOARD_KEY, subDashboardId || "unknown");
  const scopedRangeKey = getScopedStorageKey(RANGE_KEY, subDashboardId || "unknown");
  const scopedLayoutKey = getScopedStorageKey(LAYOUT_KEY, subDashboardId || "unknown");
  const persistenceScopeKey = `${scopedBoardKey}|${scopedRangeKey}|${scopedLayoutKey}`;
  const [selectedDashboardId, setSelectedDashboardId] = useState<string>("");
  const [selectedDashboardIds, setSelectedDashboardIds] = useState<string[]>([]);
  const [dashboardSearch, setDashboardSearch] = useState("");
  const [rangesByDashboard, setRangesByDashboard] = useState<Record<string, DateRange>>({});
  const [layoutByDashboard, setLayoutByDashboard] = useState<Record<string, TileLayout>>({});
  const [issueListModeByDashboard, setIssueListModeByDashboard] = useState<Record<string, IssueListMode>>({});
  const [issueListLabelByDashboard, setIssueListLabelByDashboard] = useState<Record<string, string>>({});
  const [hydratedScopeKey, setHydratedScopeKey] = useState("");
  const [boardDensity, setBoardDensity] = useState<BoardDensity>("comfortable");
  const [dashboardSort, setDashboardSort] = useState<DashboardSort>("board");
  const [chartTypeFilter, setChartTypeFilter] = useState("all");
  const defaultRepositoryIds = useAppConfigStore((s) => s.defaultRepositoryIds);
  const defaultProjectIds = useAppConfigStore((s) => s.defaultProjectIds);
  const subDashboardsQuery = useSubDashboards();
  const dashboardsQuery = useDashboards(subDashboardId);
  const repositoriesQuery = useRepositories();
  const projectsQuery = useProjects();
  const labelsQuery = useLabels();
  const selectedDashboardQuery = useDashboard(selectedDashboardId);
  const createDashboard = useCreateDashboard();
  const updateDashboard = useUpdateDashboard();
  const deleteDashboard = useDeleteDashboard();
  const updateSubDashboard = useUpdateSubDashboard();
  const deleteSubDashboard = useDeleteSubDashboard();

  const subDashboards = subDashboardsQuery.data || [];
  const dashboards = dashboardsQuery.data || [];
  const repositories = repositoriesQuery.data || [];
  const projects = projectsQuery.data || [];
  const labels = labelsQuery.data || [];
  const selectedDashboard = selectedDashboardQuery.data;
  const defaultRange = getPresetRange("1y");
  const searchParamsKey = searchParams.toString();
  const activeSubDashboard = subDashboards.find((item) => item.id === subDashboardId);
  const fallbackSubDashboard = subDashboards.find((item) => item.isSystemDefault) || subDashboards[0];
  const isPersistenceHydrated = hydratedScopeKey === persistenceScopeKey;

  useEffect(() => {
    const stored = readJson(scopedBoardKey, { activeId: "", boardIds: [], search: "" });
    const storedRanges = readJson<Record<string, DateRange>>(scopedRangeKey, {});
    const storedLayouts = readJson<Record<string, TileLayout>>(scopedLayoutKey, {});

    setHydratedScopeKey("");
    const storedBoardIds = dedupeIds(searchParams.get("board")?.split(",").filter(Boolean) || stored.boardIds || []);
    const nextActiveDashboardId = searchParams.get("active") || stored.activeId || "";
    const nextDashboardSearch = searchParams.get("q") || stored.search || "";

    setSelectedDashboardId((current) => current === nextActiveDashboardId ? current : nextActiveDashboardId);
    setSelectedDashboardIds((current) => arraysEqual(current, storedBoardIds) ? current : storedBoardIds);
    setDashboardSearch((current) => current === nextDashboardSearch ? current : nextDashboardSearch);
    setRangesByDashboard(storedRanges);
    setLayoutByDashboard(storedLayouts);
    setHydratedScopeKey(persistenceScopeKey);
  }, [persistenceScopeKey, scopedBoardKey, scopedLayoutKey, scopedRangeKey, searchParams, searchParamsKey, subDashboardId]);

  useEffect(() => {
    if (subDashboardsQuery.isLoading || subDashboardsQuery.isFetching) {
      return;
    }

    if (!subDashboardId || !activeSubDashboard) {
      if (fallbackSubDashboard) {
        navigate(`/dashboards/${fallbackSubDashboard.id}`, { replace: true });
      }
      return;
    }

    if (typeof window !== "undefined") {
      window.localStorage.setItem(LAST_SUBDASHBOARD_KEY, subDashboardId);
    }
  }, [activeSubDashboard, fallbackSubDashboard, navigate, subDashboardId, subDashboardsQuery.isFetching, subDashboardsQuery.isLoading]);

  useEffect(() => {
    if (!activeSubDashboard) {
      return;
    }

    setWorkspaceName(activeSubDashboard.name);
  }, [activeSubDashboard]);

  useEffect(() => {
    if (dashboards.length > 0 && (!selectedDashboardId || !dashboards.some((d) => d.id === selectedDashboardId))) {
      setSelectedDashboardId(dashboards[0].id);
    }
  }, [dashboards, selectedDashboardId]);

  useEffect(() => {
    if (dashboards.length === 0) return;
    setSelectedDashboardIds((current) => {
      const ids = dashboards.map((d) => d.id);
      const uniqueCurrent = dedupeIds(current);
      if (uniqueCurrent.length === 0) return ids;
      const kept = uniqueCurrent.filter((id) => ids.includes(id));
      return [...kept, ...ids.filter((id) => !kept.includes(id))];
    });
  }, [dashboards]);

  useEffect(() => {
    if (!isPersistenceHydrated) {
      return;
    }

    const next = new URLSearchParams();
    if (selectedDashboardId) next.set("active", selectedDashboardId);
    const uniqueBoardIds = dedupeIds(selectedDashboardIds);
    if (uniqueBoardIds.length) next.set("board", uniqueBoardIds.join(","));
    if (dashboardSearch.trim()) next.set("q", dashboardSearch.trim());
    if (next.toString() !== searchParamsKey) {
      setSearchParams(next, { replace: true });
    }
  }, [dashboardSearch, isPersistenceHydrated, searchParamsKey, selectedDashboardId, selectedDashboardIds, setSearchParams]);

  useEffect(() => {
    if (!isPersistenceHydrated) return;
    if (typeof window !== "undefined") {
      window.localStorage.setItem(scopedBoardKey, JSON.stringify({ activeId: selectedDashboardId, boardIds: dedupeIds(selectedDashboardIds), search: dashboardSearch }));
    }
  }, [dashboardSearch, isPersistenceHydrated, scopedBoardKey, selectedDashboardId, selectedDashboardIds]);

  useEffect(() => {
    if (!isPersistenceHydrated) return;
    if (dashboards.length === 0) return;
    const dashboardIds = dashboards.map((dashboard) => dashboard.id);
    setRangesByDashboard((current) => normalizeDashboardRanges(dashboardIds, current, { from: defaultRange.from, to: defaultRange.to, preset: "1y" }));
  }, [dashboards, defaultRange.from, defaultRange.to, isPersistenceHydrated]);

  useEffect(() => {
    if (!isPersistenceHydrated) return;
    if (typeof window !== "undefined") window.localStorage.setItem(scopedRangeKey, JSON.stringify(rangesByDashboard));
  }, [isPersistenceHydrated, rangesByDashboard, scopedRangeKey]);

  useEffect(() => {
    if (!isPersistenceHydrated) return;
    if (dashboards.length === 0) return;
    setLayoutByDashboard((current) => normalizeDashboardLayouts(dashboards.map((dashboard) => dashboard.id), current));
  }, [dashboards, isPersistenceHydrated]);

  useEffect(() => {
    if (!isPersistenceHydrated) return;
    if (typeof window !== "undefined") window.localStorage.setItem(scopedLayoutKey, JSON.stringify(layoutByDashboard));
  }, [isPersistenceHydrated, layoutByDashboard, scopedLayoutKey]);

  useEffect(() => {
    if (mode === "edit" && selectedDashboard) {
      setName(selectedDashboard.name);
      setDescription(selectedDashboard.description || "");
      setDashboardType(selectedDashboard.dashboardType);
      setChartType(selectedDashboard.chartType || "Bar");
      setIssueType(selectedDashboard.issueType || "All");
      setLabelFilterMode((selectedDashboard.labelFilterMode || "AllIssues") as LabelFilterMode);
      setSelectedLabelIds(selectedDashboard.labelIds || []);
      setShowContributors(selectedDashboard.showContributors);
      setIssueMetricKey(selectedDashboard.issueMetricKey || "BugTotal");
      setIssueMetricDisplayMode(selectedDashboard.issueMetricDisplayMode || "DailyChart");
      setSelectedRepositoryIds(selectedDashboard.repositoryIds || []);
      setSelectedProjectIds(selectedDashboard.projectIds || []);
      setRepositoryFilter("");
      setProjectFilter("");
      setLabelFilter("");
    }
  }, [mode, selectedDashboard]);

  const visibleDashboards = useMemo(() => {
    const term = dashboardSearch.trim().toLowerCase();
    let filtered = dashboards.filter((dashboard) => !term || [dashboard.name, dashboard.description || "", dashboard.dashboardType, dashboard.chartType].some((value) => value.toLowerCase().includes(term)));
    if (chartTypeFilter !== "all") filtered = filtered.filter((dashboard) => dashboard.chartType.toLowerCase() === chartTypeFilter.toLowerCase());
    if (dashboardSort === "name") return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
    if (dashboardSort === "updated") return [...filtered].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return filtered;
  }, [chartTypeFilter, dashboardSearch, dashboardSort, dashboards]);

  const selectedDashboardsForBoard = useMemo(() => {
    const byId = new Map(dashboards.map((d) => [d.id, d]));
    const visible = new Set(visibleDashboards.map((d) => d.id));
    return dedupeIds(selectedDashboardIds).map((id) => byId.get(id)).filter((d): d is NonNullable<typeof d> => Boolean(d) && visible.has(d.id));
  }, [dashboards, selectedDashboardIds, visibleDashboards]);

  const createRepos = useMemo(() => getScopedItems(repositories, defaultRepositoryIds, "create"), [defaultRepositoryIds, repositories]);
  const createProjects = useMemo(() => getScopedItems(projects, defaultProjectIds, "create"), [defaultProjectIds, projects]);
  const editRepos = useMemo(() => getScopedItems(repositories, defaultRepositoryIds, "edit", selectedDashboard?.repositoryIds || []), [defaultRepositoryIds, repositories, selectedDashboard?.repositoryIds]);
  const editProjects = useMemo(() => getScopedItems(projects, defaultProjectIds, "edit", selectedDashboard?.projectIds || []), [defaultProjectIds, projects, selectedDashboard?.projectIds]);
  const availableRepositories = mode === "edit" ? editRepos : createRepos;
  const availableProjects = mode === "edit" ? editProjects : createProjects;
  const visibleControls = getVisibleDashboardControls(chartType);
  const labelRepositoryIds = selectedRepositoryIds.length ? selectedRepositoryIds : availableRepositories.map((repository) => repository.id);
  const filteredLabels = useMemo(() => {
    const scoped = labelRepositoryIds.length ? labels.filter((label) => labelRepositoryIds.includes(label.repositoryId)) : labels;
    const term = labelFilter.trim().toLowerCase();
    return scoped.filter((label) => !term || label.name.toLowerCase().includes(term) || (label.description || "").toLowerCase().includes(term));
  }, [labelFilter, labelRepositoryIds, labels]);
  const isLabelSelectionRequired = labelFilterMode === "AnySelectedLabel" || labelFilterMode === "OnlySelectedLabel";
  const isFormValid = name.trim().length > 0 && (!isLabelSelectionRequired || selectedLabelIds.length > 0);

  const boardMetricsQueries = useQueries({ queries: selectedDashboardsForBoard.map((dashboard) => ({ queryKey: ["dashboardBoardMetrics", dashboard.id, rangesByDashboard[dashboard.id]?.from, rangesByDashboard[dashboard.id]?.to], queryFn: () => gitInsightApi.getDashboardMetrics(dashboard.id, rangesByDashboard[dashboard.id]?.from, rangesByDashboard[dashboard.id]?.to), enabled: Boolean(rangesByDashboard[dashboard.id]), staleTime: 10000 })) });
  const boardDashboardDetailsQueries = useQueries({ queries: selectedDashboardsForBoard.map((dashboard) => ({ queryKey: ["dashboardBoardDetail", dashboard.id], queryFn: () => gitInsightApi.getDashboardById(dashboard.id), enabled: Boolean(dashboard.id), staleTime: 10000 })) });
  const boardIssuesQueries = useQueries({
    queries: selectedDashboardsForBoard.map((dashboard) => {
      const isIssueMetricList = dashboard.chartType === "IssueMetric" && dashboard.issueMetricDisplayMode === "List";
      const range = rangesByDashboard[dashboard.id];
      return {
        queryKey: [
          "dashboardBoardIssues",
          dashboard.id,
          issueListModeByDashboard[dashboard.id] || "configured",
          issueListLabelByDashboard[dashboard.id] || "",
          range?.from,
          range?.to,
          dashboard.issueMetricKey || "",
          dashboard.issueMetricDisplayMode || "",
        ],
        queryFn: () => gitInsightApi.getDashboardIssues(
          dashboard.id,
          issueListModeByDashboard[dashboard.id] || "configured",
          issueListLabelByDashboard[dashboard.id] || undefined,
          0,
          12,
          isIssueMetricList ? range?.from : undefined,
          isIssueMetricList ? range?.to : undefined,
          isIssueMetricList ? dashboard.issueMetricKey : undefined,
        ),
        enabled: Boolean(dashboard.id) && (dashboard.chartType === "Issues" || isIssueMetricList),
        staleTime: 10000,
      };
    }),
  });

  const startCreateDashboard = () => {
    setMode("create");
    setName("");
    setDescription("");
    setDashboardType("Overview");
    setChartType("Bar");
    setIssueType("All");
    setLabelFilterMode("AllIssues");
    setSelectedLabelIds([]);
    setLabelFilter("");
    setShowContributors(true);
    setIssueMetricKey("BugTotal");
    setIssueMetricDisplayMode("DailyChart");
    setSelectedRepositoryIds(getInitialSelection(createRepos));
    setSelectedProjectIds(getInitialSelection(createProjects));
    setRepositoryFilter("");
    setProjectFilter("");
  };

  const handleDuplicateDashboard = async () => {
    if (!selectedDashboardId) return;
    const full = await gitInsightApi.getDashboardById(selectedDashboardId);
    const duplicated = await createDashboard.mutateAsync({
      subDashboardId: activeSubDashboard?.id || full.subDashboardId,
      name: `${full.name} Copy`,
      description: full.description || undefined,
      dashboardType: full.dashboardType,
      chartType: full.chartType,
      issueType: full.issueType,
      labelFilterMode: full.labelFilterMode || "AllIssues",
      labelIds: full.labelIds || [],
      showContributors: full.showContributors,
      issueMetricKey: full.issueMetricKey,
      issueMetricDisplayMode: full.issueMetricDisplayMode,
      repositoryIds: full.repositoryIds,
      projectIds: full.projectIds,
    });
    setSelectedDashboardIds((current) => dedupeIds([...current, duplicated.id]));
    setSelectedDashboardId(duplicated.id);
  };

  const handleRenameWorkspace = async () => {
    if (!activeSubDashboard || activeSubDashboard.isSystemDefault) {
      setIsRenameWorkspaceOpen(false);
      return;
    }

    await updateSubDashboard.mutateAsync({
      subDashboardId: activeSubDashboard.id,
      name: workspaceName.trim() || activeSubDashboard.name,
    });
    setIsRenameWorkspaceOpen(false);
  };

  const handleDeleteWorkspace = async () => {
    if (!activeSubDashboard || activeSubDashboard.isSystemDefault) {
      setIsDeleteWorkspaceOpen(false);
      return;
    }

    await deleteSubDashboard.mutateAsync(activeSubDashboard.id);
    setIsDeleteWorkspaceOpen(false);
    if (fallbackSubDashboard && fallbackSubDashboard.id !== activeSubDashboard.id) {
      navigate(`/dashboards/${fallbackSubDashboard.id}`, { replace: true });
    } else {
      navigate("/dashboards", { replace: true });
    }
  };

  const handleDashboardTypeChange = (value: string) => {
    setDashboardType(value);
    if (value === "Metrics" && chartType !== "IssueMetric") {
      setChartType("IssueMetric");
      setIssueType("All");
      setShowContributors(false);
    }
  };

  const handleChartTypeChange = (value: string) => {
    setChartType(value);
    if (value === "IssueMetric") {
      setDashboardType("Metrics");
      setIssueType("All");
      setShowContributors(false);
    }
  };

  const toggleSelection = (current: string[], id: string, setter: (next: string[]) => void) => setter(current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  const updateTileLayout = (dashboardId: string, updater: (tile: TileLayout) => Partial<TileLayout>) => setLayoutByDashboard((current) => ({ ...current, [dashboardId]: clampTileLayout(updater(current[dashboardId] || { w: 6, h: 4 })) }));
  const boardRowHeight = boardDensity === "compact" ? 118 : boardDensity === "spacious" ? 176 : 146;
  const packedBoardLayouts = useMemo(() => packDashboardLayouts(selectedDashboardsForBoard.map((dashboard) => dashboard.id), layoutByDashboard), [layoutByDashboard, selectedDashboardsForBoard]);
  const boardGridLayout = useMemo<Layout[]>(() => selectedDashboardsForBoard.map((dashboard) => {
    const tile = packedBoardLayouts[dashboard.id] || { x: 0, y: 0, w: 6, h: 4 };
    return { i: dashboard.id, x: tile.x, y: tile.y, w: tile.w, h: tile.h };
  }), [packedBoardLayouts, selectedDashboardsForBoard]);
  const handleBoardDragStop = (nextLayout: Layout[]) => {
    const reorderedVisibleIds = [...nextLayout]
      .sort((left, right) => left.y - right.y || left.x - right.x)
      .map((item) => item.i);

    setSelectedDashboardIds((current) => mergeVisibleDashboardOrder(
      current,
      selectedDashboardsForBoard.map((dashboard) => dashboard.id),
      reorderedVisibleIds,
    ));
  };

  if (!activeSubDashboard && subDashboardsQuery.isFetching) {
    return (
      <TooltipProvider delayDuration={120}>
        <div className="rounded-[24px] border border-border/70 bg-card/70 px-4 py-10 text-center text-sm text-muted-foreground">
          Preparing your dashboard workspace...
        </div>
      </TooltipProvider>
    );
  }

  return (
    <TooltipProvider delayDuration={120}>
      <div className="animate-slide-in space-y-6">
        <div className="sticky top-14 z-10 space-y-4 bg-background/95 pb-2 backdrop-blur supports-[backdrop-filter]:bg-background/85">
          <div className="rounded-[24px] border border-border/70 bg-card/78 px-4 py-4 shadow-sm sm:px-5">
            <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/90">Dashboards Workspace</div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                  <h1 className="text-[1.85rem] font-semibold leading-none tracking-tight text-foreground sm:text-[2rem]">{activeSubDashboard?.name || "Dashboards"}</h1>
                  {activeSubDashboard?.isSystemDefault && <Badge variant="secondary" className="rounded-full px-2.5 py-0.5 text-[11px]">General</Badge>}
                  <span className="inline-flex items-center rounded-full border border-border/70 bg-background/80 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                    {dashboards.length} dashboard{dashboards.length === 1 ? "" : "s"}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" className="gap-1.5 shadow-sm" onClick={startCreateDashboard}>
                  <Plus className="h-3.5 w-3.5" />
                  New Dashboard
                </Button>
                <Button size="sm" variant="outline" className="gap-1.5 bg-background/75" disabled={!selectedDashboardId || createDashboard.isPending} onClick={handleDuplicateDashboard}>
                  <Copy className="h-3.5 w-3.5" />
                  Duplicate
                </Button>
                <Button size="sm" variant="outline" className="gap-1.5 bg-background/75" disabled={!selectedDashboardId} onClick={() => setMode("edit")}>
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5 border-destructive/35 bg-background/75 text-destructive hover:border-destructive/55 hover:bg-destructive/10 hover:text-destructive"
                  disabled={!selectedDashboardId || deleteDashboard.isPending}
                  onClick={async () => {
                    if (!selectedDashboardId) return;
                    const dashboard = dashboards.find((item) => item.id === selectedDashboardId);
                    if (!dashboard || !window.confirm(`Delete dashboard '${dashboard.name}'?`)) return;
                    await deleteDashboard.mutateAsync(selectedDashboardId);
                    setSelectedDashboardIds((current) => current.filter((id) => id !== selectedDashboardId));
                    setSelectedDashboardId("");
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              </div>
            </div>
          </div>
          <div className="rounded-[20px] border border-border/65 bg-background/45 px-3 py-3">
            <div className="mb-2 text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">Chart Type</div>
            <div className="flex flex-wrap gap-1.5">
              {["all", ...chartTypeOptions.map((option) => option.value)].map((value) => (
                <Button
                  key={value}
                  size="sm"
                  variant="outline"
                  className={getToolbarChipClass(chartTypeFilter.toLowerCase() === value.toLowerCase())}
                  onClick={() => setChartTypeFilter(value)}
                >
                  {value === "all" ? "All Charts" : getChartOption(value).label}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <Dialog open={Boolean(mode)} onOpenChange={(open) => !open && setMode(null)}>
          <DialogContent className="max-h-[88vh] max-w-5xl overflow-y-auto border border-border bg-background p-5 shadow-2xl">
            <DialogHeader>
              <DialogTitle>{mode === "create" ? "Create Dashboard" : "Edit Dashboard"}</DialogTitle>
              <DialogDescription>Hover each option for context. The dialog only shows controls that affect the selected chart type.</DialogDescription>
            </DialogHeader>
            <div className="space-y-5">
              <div className="grid gap-3 md:grid-cols-2">
                <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Dashboard name" className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground" />
                <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Optional description" className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground" />
              </div>
              <OptionGroup label="Dashboard type" value={dashboardType} options={dashboardTypeOptions} onChange={handleDashboardTypeChange} cols="md:grid-cols-3" />
              <OptionGroup label="Chart type" value={chartType} options={chartTypeOptions} onChange={handleChartTypeChange} cols="md:grid-cols-3" />
              {visibleControls.issueType && <OptionGroup label="Issue type" value={issueType} options={issueTypeOptions} onChange={setIssueType} cols="md:grid-cols-3" />}
              {visibleControls.labelFilterMode && <OptionGroup label="Label behavior" value={labelFilterMode} options={labelFilterModeOptions} onChange={(value) => setLabelFilterMode(value as LabelFilterMode)} />}
              {chartType === "IssueMetric" && <OptionGroup label="Metric" value={issueMetricKey} options={issueMetricKeyOptions} onChange={setIssueMetricKey} cols="md:grid-cols-3" />}
              {chartType === "IssueMetric" && <OptionGroup label="Display mode" value={issueMetricDisplayMode} options={issueMetricDisplayModeOptions} onChange={setIssueMetricDisplayMode} />}
              {visibleControls.contributors && <label className="flex items-start gap-3 rounded-2xl border border-border bg-card px-3 py-3"><input type="checkbox" checked={showContributors} onChange={(event) => setShowContributors(event.target.checked)} className="mt-1" /><div><div className="text-sm font-semibold text-foreground">Show contributors</div><div className="mt-1 text-xs text-muted-foreground">Keep contributor stats for issue-driven charts. Commit charts ignore this toggle.</div></div></label>}
              <div className="grid gap-3 xl:grid-cols-2">
                <div className="rounded-2xl border border-border bg-card p-3.5">
                  <div className="flex items-center justify-between"><div className="text-sm font-semibold text-foreground">Repositories</div><div className="text-xs text-muted-foreground">{selectedRepositoryIds.length} selected</div></div>
                  <input value={repositoryFilter} onChange={(event) => setRepositoryFilter(event.target.value)} placeholder="Search repositories..." className="mt-2.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground" />
                  <div className="mt-2 flex gap-2"><Button size="sm" variant="outline" onClick={() => setSelectedRepositoryIds(getInitialSelection(availableRepositories))}>Select all</Button><Button size="sm" variant="outline" onClick={() => setSelectedRepositoryIds([])}>Clear</Button></div>
                  <div className="mt-3 max-h-52 space-y-2 overflow-auto pr-1">{availableRepositories.filter((repository) => { const term = repositoryFilter.trim().toLowerCase(); return !term || repository.fullName.toLowerCase().includes(term) || (repository.language || "").toLowerCase().includes(term); }).map((repository) => <label key={repository.id} className={cn("flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2", selectedRepositoryIds.includes(repository.id) ? "border-primary/50 bg-primary/5" : "border-border bg-background hover:bg-accent/40")}><input type="checkbox" checked={selectedRepositoryIds.includes(repository.id)} onChange={() => toggleSelection(selectedRepositoryIds, repository.id, setSelectedRepositoryIds)} className="mt-0.5" /><div className="min-w-0"><div className="truncate text-sm font-medium text-foreground">{repository.fullName}</div>{repository.language && <div className="text-xs text-muted-foreground">{repository.language}</div>}</div></label>)}</div>
                </div>
                <div className="rounded-2xl border border-border bg-card p-3.5">
                  <div className="flex items-center justify-between"><div className="text-sm font-semibold text-foreground">Projects</div><div className="text-xs text-muted-foreground">{selectedProjectIds.length} selected</div></div>
                  <input value={projectFilter} onChange={(event) => setProjectFilter(event.target.value)} placeholder="Search projects..." className="mt-2.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground" />
                  <div className="mt-2 flex gap-2"><Button size="sm" variant="outline" onClick={() => setSelectedProjectIds(getInitialSelection(availableProjects))}>Select all</Button><Button size="sm" variant="outline" onClick={() => setSelectedProjectIds([])}>Clear</Button></div>
                  <div className="mt-3 max-h-52 space-y-2 overflow-auto pr-1">{availableProjects.filter((project) => { const term = projectFilter.trim().toLowerCase(); return !term || project.title.toLowerCase().includes(term) || (project.repositoryFullName || "").toLowerCase().includes(term); }).map((project) => <label key={project.id} className={cn("flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2", selectedProjectIds.includes(project.id) ? "border-primary/50 bg-primary/5" : "border-border bg-background hover:bg-accent/40")}><input type="checkbox" checked={selectedProjectIds.includes(project.id)} onChange={() => toggleSelection(selectedProjectIds, project.id, setSelectedProjectIds)} className="mt-0.5" /><div className="min-w-0"><div className="truncate text-sm font-medium text-foreground">{project.title}</div>{project.repositoryFullName && <div className="text-xs text-muted-foreground">{project.repositoryFullName}</div>}</div></label>)}</div>
                </div>
              </div>
              {visibleControls.labels && <div className="rounded-2xl border border-border bg-card p-3.5"><div className="flex items-center justify-between"><div className="text-sm font-semibold text-foreground">Labels</div><div className="text-xs text-muted-foreground">{selectedLabelIds.length} selected{isLabelSelectionRequired ? " • required" : ""}</div></div><input value={labelFilter} onChange={(event) => setLabelFilter(event.target.value)} placeholder="Search labels..." className="mt-2.5 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground" /><div className="mt-3 grid max-h-56 gap-2 overflow-auto pr-1 md:grid-cols-2">{filteredLabels.map((label) => <label key={label.id} className={cn("flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2", selectedLabelIds.includes(label.id) ? "border-primary/50 bg-primary/5" : "border-border bg-background hover:bg-accent/40")}><input type="checkbox" checked={selectedLabelIds.includes(label.id)} onChange={() => toggleSelection(selectedLabelIds, label.id, setSelectedLabelIds)} className="mt-0.5" /><span className="mt-1 inline-flex h-2.5 w-2.5 rounded-full border border-border/60" style={{ backgroundColor: `#${label.color}` }} /><div className="min-w-0"><div className="truncate text-sm font-medium text-foreground">{label.name}</div>{label.description && <div className="truncate text-xs text-muted-foreground">{label.description}</div>}</div></label>)}</div></div>}
            </div>
            <DialogFooter>
              <Button size="sm" variant="outline" onClick={() => setMode(null)}>Cancel</Button>
              <Button size="sm" disabled={!isFormValid || createDashboard.isPending || updateDashboard.isPending} onClick={async () => { const payload = { subDashboardId: activeSubDashboard?.id, name: name.trim(), description: description.trim() || undefined, dashboardType, chartType, issueType: visibleControls.issueType ? issueType : "All", labelFilterMode: visibleControls.labelFilterMode ? labelFilterMode : "AllIssues", labelIds: visibleControls.labels ? selectedLabelIds : [], showContributors: visibleControls.contributors ? showContributors : false, issueMetricKey: chartType === "IssueMetric" ? issueMetricKey : undefined, issueMetricDisplayMode: chartType === "IssueMetric" ? issueMetricDisplayMode : undefined, repositoryIds: selectedRepositoryIds, projectIds: selectedProjectIds }; if (mode === "create") { const created = await createDashboard.mutateAsync(payload); setSelectedDashboardIds((current) => dedupeIds([...current, created.id])); setSelectedDashboardId(created.id); } else if (selectedDashboardId) await updateDashboard.mutateAsync({ dashboardId: selectedDashboardId, ...payload }); setMode(null); }}>{mode === "create" ? "Create Dashboard" : "Save Changes"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={isRenameWorkspaceOpen} onOpenChange={setIsRenameWorkspaceOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Rename SubDashboard</DialogTitle>
              <DialogDescription>Update the name that appears in the Dashboards menu and page header.</DialogDescription>
            </DialogHeader>
            <input
              value={workspaceName}
              onChange={(event) => setWorkspaceName(event.target.value)}
              className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground"
              placeholder="Workspace name"
            />
            <DialogFooter>
              <Button size="sm" variant="outline" onClick={() => setIsRenameWorkspaceOpen(false)}>Cancel</Button>
              <Button size="sm" onClick={handleRenameWorkspace} disabled={updateSubDashboard.isPending}>Save Name</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={isDeleteWorkspaceOpen} onOpenChange={setIsDeleteWorkspaceOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Delete SubDashboard</DialogTitle>
              <DialogDescription>
                This will permanently delete <strong>{activeSubDashboard?.name}</strong> and its {dashboards.length} dashboard{dashboards.length === 1 ? "" : "s"}.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button size="sm" variant="outline" onClick={() => setIsDeleteWorkspaceOpen(false)}>Cancel</Button>
              <Button size="sm" variant="destructive" onClick={handleDeleteWorkspace} disabled={deleteSubDashboard.isPending}>Delete Workspace</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <DashboardGridLayout
          className="layout -mx-2"
          layout={boardGridLayout}
          cols={12}
          rowHeight={boardRowHeight}
          margin={[16, 16]}
          containerPadding={[0, 0]}
          compactType="vertical"
          draggableHandle=".dashboard-drag-handle"
          draggableCancel="button, input, select, textarea, a"
          isResizable={false}
          onDragStop={handleBoardDragStop}
        >
          {selectedDashboardsForBoard.map((dashboard, index) => {
            const metrics = boardMetricsQueries[index]?.data;
            const metricsLoading = boardMetricsQueries[index]?.isLoading;
            const detail = boardDashboardDetailsQueries[index]?.data;
            const issueList = boardIssuesQueries[index]?.data;
            const issuesLoading = boardIssuesQueries[index]?.isLoading;
            const range = rangesByDashboard[dashboard.id] || { from: defaultRange.from, to: defaultRange.to, preset: "1y" };
            const controls = getChartOption(dashboard.chartType || "Bar").controls;
            const type = (dashboard.chartType || "Bar").toLowerCase();
            const isIssueMetric = type === "issuemetric";
            const resolvedIssueMetricKey = detail?.issueMetricKey || dashboard.issueMetricKey || "BugTotal";
            const resolvedIssueMetricDisplayMode = detail?.issueMetricDisplayMode || dashboard.issueMetricDisplayMode || "DailyChart";
            const issueMetricOption = getIssueMetricKeyOption(resolvedIssueMetricKey);
            const issueMetricDisplayModeOption = getIssueMetricDisplayModeOption(resolvedIssueMetricDisplayMode);
            const isIssueMetricList = isIssueMetric && resolvedIssueMetricDisplayMode === "List";
            const showIssueListPanel = controls.issueList || isIssueMetricList;
            const issueTypeOption = getIssueTypeOption(dashboard.issueType);
            const quantityCount = metrics ? dashboard.issueType.toLowerCase() === "pullrequest" ? metrics.issueCounts.pullRequests : metrics.issueCounts.total : 0;
            const commitProgress = metrics?.commitProgress || [];
            const issueTimeSeriesSummary = buildIssueTimeSeriesSummary(metrics?.velocity || []);
            const linesAddedProgress = buildLinesAddedSeries(commitProgress);
            const issueMetricSeries = metrics?.issueMetricSeries || [];
            const issueMetricSummaryValue = resolvedIssueMetricKey.endsWith("Total")
              ? issueMetricSeries[issueMetricSeries.length - 1]?.count ?? 0
              : issueMetricSeries.reduce((sum, point) => sum + point.count, 0);
            const breakdown = !metrics ? [] : dashboard.issueType.toLowerCase() === "pullrequest" ? [{ name: "Pull Requests", value: metrics.issueCounts.pullRequests, fill: "#8b5cf6" }] : dashboard.labelFilterMode === "AllLabels" && metrics.labelBreakdown.length > 0 ? metrics.labelBreakdown.slice(0, 8).map((item, i) => ({ name: item.name, value: item.count, fill: PIE[i % PIE.length] })) : [{ name: "Open", value: metrics.issueCounts.open, fill: "#14b8a6" }, { name: "Closed", value: metrics.issueCounts.closed, fill: "#3b82f6" }].filter((item) => item.value > 0);
            const contributors = (metrics?.contributors || []).slice(0, 5).map((item) => ({ name: item.login, total: item.totalIssues }));
            const chartTitle = buildDashboardTitle(dashboard.name, isIssueMetricList ? "Issues" : dashboard.chartType, issueList?.total);
            const issueListScroll = getIssueListScrollClasses();
            const isIssueTimeSeries = isIssueTimeSeriesChart(dashboard.chartType || "Bar");
            const statItems = isIssueMetric
              ? buildDashboardStatItems([
                  { label: "Repositories", value: metrics?.repositoryCount ?? 0 },
                  { label: "Projects", value: metrics?.projectCount ?? 0 },
                  { label: isIssueMetricList ? "Matching Issues" : resolvedIssueMetricKey.endsWith("Total") ? "Count on End Date" : "Events in Range", value: isIssueMetricList ? issueList?.total ?? 0 : issueMetricSummaryValue },
                  { label: "Metric", value: issueMetricOption.label },
                ])
              : controls.issueList
              ? buildDashboardStatItems([
                  { label: "Repositories", value: metrics?.repositoryCount ?? 0 },
                  { label: "Projects", value: metrics?.projectCount ?? 0 },
                  { label: "Matching Issues", value: issueList?.total ?? metrics?.issueCounts.total ?? 0 },
                  { label: "Selection", value: issueTypeOption.label },
                ])
              : isIssueTimeSeries
                ? buildDashboardStatItems([
                    { label: "Repositories", value: metrics?.repositoryCount ?? 0 },
                    { label: "Projects", value: metrics?.projectCount ?? 0 },
                    { label: issueTimeSeriesSummary.openedLabel, value: issueTimeSeriesSummary.opened },
                    { label: issueTimeSeriesSummary.closedLabel, value: issueTimeSeriesSummary.closed },
                  ])
              : buildDashboardStatItems([
                  { label: "Repositories", value: metrics?.repositoryCount ?? 0 },
                  { label: "Projects", value: metrics?.projectCount ?? 0 },
                  { label: dashboard.issueType === "PullRequest" ? "Pull Requests" : "Matching Issues", value: dashboard.issueType === "PullRequest" ? metrics?.issueCounts.pullRequests ?? 0 : metrics?.issueCounts.total ?? 0 },
                  { label: type === "commitsprogress" ? "Commits" : type === "linesaddedprogress" ? "Lines Added" : "Selection", value: type === "commitsprogress" ? commitProgress.reduce((sum, point) => sum + point.commits, 0) : type === "linesaddedprogress" ? commitProgress.reduce((sum, point) => sum + point.linesAdded, 0) : issueTypeOption.label },
                ]);
            const labelOptions = labels.filter((label) => !detail?.labelIds?.length || detail.labelIds.includes(label.id));
            return (
              <section key={dashboard.id} className={cn("glass-panel flex h-full min-h-0 flex-col overflow-hidden rounded-[28px] border border-border/70 p-4 shadow-sm transition-all", selectedDashboardId === dashboard.id && "ring-2 ring-primary/60 shadow-[0_0_0_1px_hsl(var(--primary)/0.25)]")} onClick={() => setSelectedDashboardId(dashboard.id)}>
                <div className="dashboard-drag-handle flex cursor-grab flex-wrap items-start justify-between gap-3 active:cursor-grabbing">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border/70 bg-background/60 text-muted-foreground">
                        <GripVertical className="h-3.5 w-3.5" />
                      </span>
                      <h3 className="truncate text-lg font-semibold text-foreground">{chartTitle}</h3>
                      <Badge variant="outline" className="rounded-full px-2.5 py-0.5 text-[11px]">{getChartOption(dashboard.chartType).label}</Badge>
                      {isIssueMetric && <Badge variant="secondary" className="rounded-full px-2.5 py-0.5 text-[11px]">{issueMetricOption.label}</Badge>}
                      {isIssueMetric && <Badge variant="secondary" className="rounded-full px-2.5 py-0.5 text-[11px]">{issueMetricDisplayModeOption.label}</Badge>}
                      {controls.issueType && <Badge variant="secondary" className="rounded-full px-2.5 py-0.5 text-[11px]">{issueTypeOption.label}</Badge>}
                    </div>
                    {dashboard.description && <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">{dashboard.description}</p>}
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {[{ icon: Minimize2, title: "Reduce width", action: () => updateTileLayout(dashboard.id, (current) => ({ ...current, w: current.w - 1 })), label: "W-" }, { icon: Maximize2, title: "Increase width", action: () => updateTileLayout(dashboard.id, (current) => ({ ...current, w: current.w + 1 })), label: "W+" }, { icon: null, title: "Reduce height", action: () => updateTileLayout(dashboard.id, (current) => ({ ...current, h: current.h - 1 })), label: "H-" }, { icon: null, title: "Increase height", action: () => updateTileLayout(dashboard.id, (current) => ({ ...current, h: current.h + 1 })), label: "H+" }].map((item, idx) => <Tooltip key={idx}><TooltipTrigger asChild><button type="button" className={cn("inline-flex items-center justify-center rounded-full border border-border/70 bg-background/70 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground", item.icon ? "h-8 w-8" : "h-8 min-w-[2.35rem] px-2 text-[11px] font-semibold tracking-[0.12em]")} onClick={(event) => { event.stopPropagation(); item.action(); }}>{item.icon ? <item.icon className="h-3.5 w-3.5" /> : item.label}</button></TooltipTrigger><TooltipContent>{item.title}</TooltipContent></Tooltip>)}
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border/60 bg-background/55 px-3 py-2">
                  <select value={dashboard.chartType || "Bar"} disabled={!detail || updateDashboard.isPending} onChange={async (event) => { event.stopPropagation(); if (!detail) return; const nextChartType = event.target.value; await updateDashboard.mutateAsync({ dashboardId: dashboard.id, subDashboardId: detail.subDashboardId, name: detail.name, description: detail.description || undefined, dashboardType: nextChartType === "IssueMetric" ? "Metrics" : detail.dashboardType, chartType: nextChartType, issueType: nextChartType === "IssueMetric" ? "All" : detail.issueType, labelFilterMode: detail.labelFilterMode, labelIds: detail.labelIds || [], showContributors: nextChartType === "IssueMetric" ? false : detail.showContributors, issueMetricKey: nextChartType === "IssueMetric" ? (detail.issueMetricKey || "BugTotal") : undefined, issueMetricDisplayMode: nextChartType === "IssueMetric" ? (detail.issueMetricDisplayMode || "DailyChart") : undefined, repositoryIds: detail.repositoryIds, projectIds: detail.projectIds }); }} className="rounded-xl border border-border bg-card px-3 py-2 text-xs text-foreground">{chartTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
                  {isIssueMetric && detail && <>
                    <select value={resolvedIssueMetricKey} disabled={updateDashboard.isPending} onChange={async (event) => { event.stopPropagation(); await updateDashboard.mutateAsync({ dashboardId: dashboard.id, subDashboardId: detail.subDashboardId, name: detail.name, description: detail.description || undefined, dashboardType: "Metrics", chartType: "IssueMetric", issueType: "All", labelFilterMode: detail.labelFilterMode, labelIds: detail.labelIds || [], showContributors: false, issueMetricKey: event.target.value, issueMetricDisplayMode: resolvedIssueMetricDisplayMode, repositoryIds: detail.repositoryIds, projectIds: detail.projectIds }); }} className="rounded-xl border border-border bg-card px-3 py-2 text-xs text-foreground">{issueMetricKeyOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
                    <select value={resolvedIssueMetricDisplayMode} disabled={updateDashboard.isPending} onChange={async (event) => { event.stopPropagation(); await updateDashboard.mutateAsync({ dashboardId: dashboard.id, subDashboardId: detail.subDashboardId, name: detail.name, description: detail.description || undefined, dashboardType: "Metrics", chartType: "IssueMetric", issueType: "All", labelFilterMode: detail.labelFilterMode, labelIds: detail.labelIds || [], showContributors: false, issueMetricKey: resolvedIssueMetricKey, issueMetricDisplayMode: event.target.value, repositoryIds: detail.repositoryIds, projectIds: detail.projectIds }); }} className="rounded-xl border border-border bg-card px-3 py-2 text-xs text-foreground">{issueMetricDisplayModeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
                  </>}
                  {controls.issueList && <>
                    <select value={issueListModeByDashboard[dashboard.id] || "configured"} onChange={(event) => setIssueListModeByDashboard((current) => ({ ...current, [dashboard.id]: event.target.value as IssueListMode }))} className="rounded-xl border border-border bg-card px-3 py-2 text-xs text-foreground"><option value="configured">Dashboard labels</option><option value="all">All filtered issues</option></select>
                    <select value={issueListLabelByDashboard[dashboard.id] || ""} onChange={(event) => setIssueListLabelByDashboard((current) => ({ ...current, [dashboard.id]: event.target.value }))} className="rounded-xl border border-border bg-card px-3 py-2 text-xs text-foreground"><option value="">All labels</option>{labelOptions.map((label) => <option key={label.id} value={label.id}>{label.name}</option>)}</select>
                  </>}
                  {controls.range && <>
                    <select value={range.preset} onChange={(event) => { const next = event.target.value as RangePreset; if (next === "custom") setRangesByDashboard((current) => ({ ...current, [dashboard.id]: { ...range, preset: "custom" } })); else setRangesByDashboard((current) => ({ ...current, [dashboard.id]: { ...getPresetRange(next), preset: next } })); }} className="rounded-xl border border-border bg-card px-3 py-2 text-xs text-foreground"><option value="all">All time</option><option value="1y">1 year</option><option value="6m">6 months</option><option value="1m">1 month</option><option value="custom">Custom</option></select>
                    <input type="date" value={range.from} onChange={(event) => setRangesByDashboard((current) => ({ ...current, [dashboard.id]: { ...range, from: event.target.value, preset: "custom" } }))} className="rounded-xl border border-border bg-card px-3 py-2 text-xs text-foreground" />
                    <input type="date" value={range.to} onChange={(event) => setRangesByDashboard((current) => ({ ...current, [dashboard.id]: { ...range, to: event.target.value, preset: "custom" } }))} className="rounded-xl border border-border bg-card px-3 py-2 text-xs text-foreground" />
                  </>}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {statItems.map((item) => (
                    <div key={item.label} className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background/70 px-2.5 py-1">
                      <span className="text-[9px] uppercase tracking-[0.14em] text-muted-foreground">{item.label}</span>
                      <span className="text-[12px] font-semibold text-foreground">{item.value}</span>
                    </div>
                  ))}
                </div>
                {metricsLoading && <div className="mt-4 text-sm text-muted-foreground">Loading metrics...</div>}
                {metrics && (dashboard.dashboardType.toLowerCase() === "quantity" ? <div className="mt-4 flex min-h-0 flex-1 items-center justify-center rounded-[24px] border border-border/70 bg-gradient-to-br from-primary/[0.08] via-card to-chart-2/10 p-6 text-center"><div><div className="text-sm font-medium text-muted-foreground">{dashboard.issueType === "PullRequest" ? "Pull Request Count" : `${issueTypeOption.label} Count`}</div><div className="mt-3 text-7xl font-semibold tracking-tight text-foreground">{quantityCount}</div></div></div> : isIssueMetric && !isIssueMetricList ? <div className="mt-4 min-h-0 flex-1 rounded-[24px] border border-border/70 bg-gradient-to-br from-background via-card to-accent/25 p-3"><ResponsiveContainer width="100%" height="100%"><LineChart data={issueMetricSeries}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis allowDecimals={false} /><RechartsTooltip /><Legend /><Line type="monotone" dataKey="count" name={issueMetricOption.label} stroke="#14b8a6" strokeWidth={2.5} dot={false} /></LineChart></ResponsiveContainer></div> : isIssueMetricList ? <>
                </> : controls.issueList ? <>
                </> : <>
                  <div className="mt-4 min-h-0 flex-1 rounded-[24px] border border-border/70 bg-gradient-to-br from-background via-card to-accent/25 p-3">
                    <ResponsiveContainer width="100%" height="100%">{type === "pie" ? <PieChart><Pie data={breakdown} dataKey="value" nameKey="name" outerRadius={94}>{breakdown.map((item) => <Cell key={item.name} fill={item.fill} />)}</Pie><RechartsTooltip /><Legend /></PieChart> : type === "radar" ? <RadarChart data={breakdown}><PolarGrid /><PolarAngleAxis dataKey="name" /><PolarRadiusAxis /><Radar dataKey="value" fill="#14b8a6" fillOpacity={0.4} stroke="#14b8a6" /><RechartsTooltip /></RadarChart> : type === "contributors" ? <BarChart data={contributors}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis /><RechartsTooltip /><Bar dataKey="total" fill="#14b8a6" radius={[6, 6, 0, 0]} /></BarChart> : type === "line" ? <LineChart data={metrics.velocity}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis /><RechartsTooltip /><Legend /><Line type="monotone" dataKey="issuesOpened" name={issueTimeSeriesSummary.openedLabel} stroke="#14b8a6" strokeWidth={2.4} /><Line type="monotone" dataKey="issuesClosed" name={issueTimeSeriesSummary.closedLabel} stroke="#3b82f6" strokeWidth={2.4} /></LineChart> : type === "area" ? <AreaChart data={metrics.velocity}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis /><RechartsTooltip /><Legend /><Area type="monotone" dataKey="issuesOpened" name={issueTimeSeriesSummary.openedLabel} fill="#14b8a6" stroke="#14b8a6" fillOpacity={0.3} /><Area type="monotone" dataKey="issuesClosed" name={issueTimeSeriesSummary.closedLabel} fill="#3b82f6" stroke="#3b82f6" fillOpacity={0.25} /></AreaChart> : type === "stackedbar" ? <BarChart data={metrics.velocity}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis /><RechartsTooltip /><Legend /><Bar dataKey="issuesOpened" name={issueTimeSeriesSummary.openedLabel} stackId="issues" fill="#14b8a6" /><Bar dataKey="issuesClosed" name={issueTimeSeriesSummary.closedLabel} stackId="issues" fill="#3b82f6" /></BarChart> : type === "velocity" ? <BarChart data={metrics.velocity}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis /><RechartsTooltip /><Legend /><Bar dataKey="issuesOpened" name={issueTimeSeriesSummary.openedLabel} fill="#14b8a6" radius={[6, 6, 0, 0]} /><Bar dataKey="issuesClosed" name={issueTimeSeriesSummary.closedLabel} fill="#3b82f6" radius={[6, 6, 0, 0]} /></BarChart> : type === "commitsprogress" ? <LineChart data={commitProgress}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis /><RechartsTooltip /><Legend /><Line type="monotone" dataKey="commits" stroke="#22c55e" strokeWidth={2.5} dot={false} /></LineChart> : type === "linesaddedprogress" ? <BarChart data={linesAddedProgress}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="dateMs" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={(value) => new Date(value).toLocaleDateString()} /><YAxis /><RechartsTooltip labelFormatter={(value) => new Date(value as number).toLocaleDateString()} /><Legend /><Bar dataKey="linesAdded" fill="#3b82f6" radius={[6, 6, 0, 0]} name="Lines Added" /></BarChart> : <BarChart data={breakdown}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis /><RechartsTooltip /><Bar dataKey="value" radius={[6, 6, 0, 0]}>{breakdown.map((item) => <Cell key={item.name} fill={item.fill} />)}</Bar></BarChart>}</ResponsiveContainer>
                  </div>
                  {controls.contributors && detail?.showContributors && contributors.length > 0 && type !== "issues" && !isIssueMetric && <div className="mt-4 shrink-0 rounded-[22px] border border-border/70 bg-background/60 p-3"><div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground"><Users className="h-3.5 w-3.5" />Top contributors</div><div className="grid gap-2 md:grid-cols-2">{contributors.map((contributor) => <div key={contributor.name} className="flex items-center justify-between rounded-2xl border border-border/60 bg-card/70 px-3 py-2"><div className="text-sm font-medium text-foreground">{contributor.name}</div><div className="text-xs font-medium text-muted-foreground">{contributor.total}</div></div>)}</div></div>}
                </>)}
                {showIssueListPanel && <div className={issueListScroll.panel}><div className="flex items-center justify-between"><div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">{isIssueMetricList ? issueMetricOption.label : "Issue list"}</div><div className="text-xs text-muted-foreground">{issueList?.total ?? 0} results</div></div>{issuesLoading && <div className="mt-3 text-sm text-muted-foreground">Loading issues...</div>}<div className={issueListScroll.list}>{(issueList?.items || []).map((issue) => <div key={issue.id} className="rounded-2xl border border-border/70 bg-card/75 px-3 py-3"><div className="min-w-0">{issue.url ? <a href={issue.url} target="_blank" rel="noreferrer" className="text-sm font-medium text-primary hover:underline">#{issue.number} {issue.title}</a> : <div className="text-sm font-medium text-foreground">#{issue.number} {issue.title}</div>}<div className="mt-1 text-xs text-muted-foreground">{issue.state} • {issue.authorLogin || "unknown"}</div></div><div className="mt-2 flex flex-wrap gap-1.5">{issue.labels.length > 0 ? issue.labels.map((label) => <span key={`${issue.id}-${label}`} className="rounded-full border border-border/70 px-2 py-0.5 text-[11px] text-muted-foreground">{label}</span>) : <span className="text-xs text-muted-foreground">No labels</span>}</div></div>)}{issueList && issueList.items.length === 0 && !issuesLoading && <div className="rounded-2xl border border-dashed border-border/70 px-3 py-6 text-center text-sm text-muted-foreground">No issues match the current dashboard and label filters.</div>}</div></div>}
              </section>
            );
          })}
        </DashboardGridLayout>
        {dashboards.length === 0 && !dashboardsQuery.isLoading && <div className="mt-6 rounded-[32px] border border-dashed border-border/80 bg-gradient-to-br from-card via-card/95 to-accent/20 p-10 text-center shadow-sm"><div className="text-xs font-medium uppercase tracking-[0.24em] text-muted-foreground">Empty Workspace</div><div className="mt-3 text-2xl font-semibold text-foreground">{activeSubDashboard?.name || "This SubDashboard"} is ready</div><div className="mt-2 text-sm leading-6 text-muted-foreground">Create a few dashboards here to keep related charts, issue flows, and commit metrics together in one focused view.</div><div className="mt-6 flex flex-wrap items-center justify-center gap-2"><Button className="gap-1.5" onClick={startCreateDashboard}><Plus className="h-3.5 w-3.5" />Create Dashboard</Button>{!activeSubDashboard?.isSystemDefault && <Button variant="outline" className="gap-1.5" onClick={() => setIsRenameWorkspaceOpen(true)}><Pencil className="h-3.5 w-3.5" />Rename SubDashboard</Button>}</div></div>}
        {selectedDashboardsForBoard.length === 0 && dashboards.length > 0 && !dashboardsQuery.isLoading && <div className="mt-6 rounded-[24px] border border-border/70 bg-card/70 px-4 py-8 text-center text-sm text-muted-foreground">No dashboards match the current search and chart filters.</div>}
        {(dashboardsQuery.isLoading || repositoriesQuery.isLoading || projectsQuery.isLoading) && <div className="mt-6 text-sm text-muted-foreground">Loading dashboard resources...</div>}
        {(dashboardsQuery.isError || repositoriesQuery.isError || projectsQuery.isError) && <div className="mt-6 text-sm text-destructive">Failed to load dashboard resources.</div>}
      </div>
    </TooltipProvider>
  );
};

export default Dashboards;
