import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQueries } from "@tanstack/react-query";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis } from "recharts";
import GridLayout, { WidthProvider, type Layout } from "react-grid-layout";
import { Copy, GripVertical, MoreHorizontal, Pencil, Plus, Trash2, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useAppConfigStore } from "@/store/useAppConfigStore";
import { gitInsightApi } from "@/services/api/gitInsightApi";
import { useCreateDashboard, useDashboard, useDashboards, useDeleteDashboard, useDeleteSubDashboard, useLabels, useProjects, useRepositories, useSubDashboards, useUpdateDashboard, useUpdateSubDashboard } from "@/hooks/useGitInsight";
import { buildDashboardHeroSummary, buildDashboardStatItems, buildDashboardTitle, buildIssueTimeSeriesSummary, buildLinesAddedSeries, chartTypeOptions, clampTileLayout, dashboardTypeOptions, getChartOption, getInitialSelection, getIssueListScrollClasses, getIssueMetricKeyOption, getIssueMetricQuantityValue, getIssueTypeOption, getScopedItems, getVisibleDashboardControls, isIssueTimeSeriesChart, issueMetricDisplayModeOptions, issueMetricKeyOptions, issueTypeOptions, labelFilterModeOptions, mergeVisibleDashboardOrder, normalizeDashboardLayouts, normalizeDashboardRanges, packDashboardLayouts, shouldShowDashboardHeroSummary, type DashboardDateRange, type DashboardRangePreset, type DashboardTileLayout, type IssueMetricKey } from "@/pages/dashboards/dashboardUtils";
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
const LAYOUT_KEY = "gitinsight.dashboardLayout.v3";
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
  const from = new Date(now);
  if (preset === "last_2_months") from.setMonth(now.getMonth() - 2);
  else if (preset === "last_6_weeks") from.setDate(now.getDate() - 41);
  else if (preset === "last_4_weeks") from.setDate(now.getDate() - 27);
  else if (preset === "last_2_weeks") from.setDate(now.getDate() - 13);
  else from.setMonth(now.getMonth() - 1);
  return { from: from.toISOString().slice(0, 10), to };
}

function getDefaultRangePresetForDashboard(dashboard: { name: string; chartType: string }) {
  const normalizedName = dashboard.name.trim().toLowerCase();
  if (normalizedName === "backlog pressure") return "last_month" as const;
  if (normalizedName === "open bugs") return "last_month" as const;
  if (normalizedName === "open tasks") return "last_4_weeks" as const;
  if (normalizedName === "bug intake") return "last_2_months" as const;
  if (normalizedName === "task intake") return "last_4_weeks" as const;
  if (normalizedName === "bug resolution") return "last_6_weeks" as const;
  if (normalizedName === "task throughput") return "last_2_weeks" as const;
  if (normalizedName === "closure efficiency") return "last_2_months" as const;
  if (normalizedName === "opened bugs") return "last_2_months" as const;
  if (normalizedName === "closed bugs") return "last_6_weeks" as const;
  if (dashboard.chartType === "IssueMetric") return "last_month" as const;
  return "last_2_months" as const;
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

function clearSubDashboardPersistence(subDashboardId: string) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(getScopedStorageKey(BOARD_KEY, subDashboardId));
  window.localStorage.removeItem(getScopedStorageKey(RANGE_KEY, subDashboardId));
  window.localStorage.removeItem(getScopedStorageKey(LAYOUT_KEY, subDashboardId));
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

function getSummaryToneClasses(tone: "positive" | "warning" | "neutral") {
  if (tone === "positive") {
    return {
      panel: "border-emerald-500/20 bg-emerald-500/8",
      eyebrow: "text-emerald-300/90",
      status: "text-emerald-200",
    };
  }

  if (tone === "warning") {
    return {
      panel: "border-amber-500/20 bg-amber-500/8",
      eyebrow: "text-amber-200/90",
      status: "text-amber-100",
    };
  }

  return {
    panel: "border-primary/20 bg-primary/[0.07]",
    eyebrow: "text-primary/85",
    status: "text-foreground",
  };
}

const compactMenuControlClassName = "h-8 w-full rounded-lg border border-border/70 bg-background/70 px-2.5 text-[11px] text-foreground";
const compactMenuActionClassName = "rounded-lg border border-border/70 bg-background/70 px-2.5 py-1.5 text-left text-[11px] font-medium text-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50";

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
  const [draftRangesByDashboard, setDraftRangesByDashboard] = useState<Record<string, Pick<DateRange, "from" | "to">>>({});
  const [hydratedScopeKey, setHydratedScopeKey] = useState("");
  const [openDashboardMenuId, setOpenDashboardMenuId] = useState<string | null>(null);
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
    setRangesByDashboard((current) => {
      const next = normalizeDashboardRanges(dashboardIds, current, {
        ...getPresetRange("last_2_months"),
        preset: "last_2_months",
      });

      dashboards.forEach((dashboard) => {
        if (current[dashboard.id]) {
          return;
        }

        const preset = getDefaultRangePresetForDashboard(dashboard);
        next[dashboard.id] = {
          ...getPresetRange(preset),
          preset,
        };
      });

      return next;
    });
  }, [dashboards, isPersistenceHydrated]);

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
    clearSubDashboardPersistence(activeSubDashboard.id);
    if (typeof window !== "undefined" && window.localStorage.getItem(LAST_SUBDASHBOARD_KEY) === activeSubDashboard.id) {
      if (fallbackSubDashboard && fallbackSubDashboard.id !== activeSubDashboard.id) {
        window.localStorage.setItem(LAST_SUBDASHBOARD_KEY, fallbackSubDashboard.id);
      } else {
        window.localStorage.removeItem(LAST_SUBDASHBOARD_KEY);
      }
    }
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
  const updateTileLayout = (dashboardId: string, updater: (tile: TileLayout) => Partial<TileLayout>) => setLayoutByDashboard((current) => ({ ...current, [dashboardId]: clampTileLayout(updater(current[dashboardId] || { w: 3, h: 4 })) }));
  const boardRowHeight = boardDensity === "compact" ? 118 : boardDensity === "spacious" ? 176 : 146;
  const packedBoardLayouts = useMemo(() => packDashboardLayouts(selectedDashboardsForBoard.map((dashboard) => dashboard.id), layoutByDashboard), [layoutByDashboard, selectedDashboardsForBoard]);
  const boardGridLayout = useMemo<Layout[]>(() => selectedDashboardsForBoard.map((dashboard) => {
    const tile = packedBoardLayouts[dashboard.id] || { x: 0, y: 0, w: 3, h: 4 };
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
                {!activeSubDashboard?.isSystemDefault && (
                  <>
                    <Button size="sm" variant="outline" className="gap-1.5 bg-background/75" onClick={() => setIsRenameWorkspaceOpen(true)}>
                      <Pencil className="h-3.5 w-3.5" />
                      Rename SubDashboard
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5 border-destructive/35 bg-background/75 text-destructive hover:border-destructive/55 hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setIsDeleteWorkspaceOpen(true)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete Workspace
                    </Button>
                  </>
                )}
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
                This will permanently delete <strong>{activeSubDashboard?.name}</strong> and its {dashboards.length} dashboard{dashboards.length === 1 ? "" : "s"}. Every contained chart will be removed and this action cannot be undone.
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
            const fallbackPreset = getDefaultRangePresetForDashboard(dashboard);
            const range = rangesByDashboard[dashboard.id] || { ...getPresetRange(fallbackPreset), preset: fallbackPreset };
            const controls = getChartOption(dashboard.chartType || "Bar").controls;
            const type = (dashboard.chartType || "Bar").toLowerCase();
            const isIssueMetric = type === "issuemetric";
            const resolvedIssueMetricKey = detail?.issueMetricKey || dashboard.issueMetricKey || "BugTotal";
            const resolvedIssueMetricDisplayMode = detail?.issueMetricDisplayMode || dashboard.issueMetricDisplayMode || "DailyChart";
            const issueMetricOption = getIssueMetricKeyOption(resolvedIssueMetricKey);
            const isIssueMetricList = isIssueMetric && resolvedIssueMetricDisplayMode === "List";
            const showIssueListPanel = controls.issueList || isIssueMetricList;
            const issueTypeOption = getIssueTypeOption(dashboard.issueType);
            const commitProgress = metrics?.commitProgress || [];
            const issueTimeSeriesSummary = buildIssueTimeSeriesSummary(metrics?.velocity || []);
            const linesAddedProgress = buildLinesAddedSeries(commitProgress);
            const issueMetricSeries = metrics?.issueMetricSeries || [];
            const issueMetricSummaryValue = resolvedIssueMetricKey.endsWith("Total")
              ? issueMetricSeries[issueMetricSeries.length - 1]?.count ?? 0
              : issueMetricSeries.reduce((sum, point) => sum + point.count, 0);
            const quantityCount = metrics
              ? dashboard.dashboardType.toLowerCase() === "quantity" && isIssueMetric
                ? getIssueMetricQuantityValue(resolvedIssueMetricKey as IssueMetricKey, issueMetricSeries)
                : dashboard.issueType.toLowerCase() === "pullrequest"
                  ? metrics.issueCounts.pullRequests
                  : metrics.issueCounts.total
              : 0;
            const breakdown = !metrics ? [] : dashboard.issueType.toLowerCase() === "pullrequest" ? [{ name: "Pull Requests", value: metrics.issueCounts.pullRequests, fill: "#8b5cf6" }] : dashboard.labelFilterMode === "AllLabels" && metrics.labelBreakdown.length > 0 ? metrics.labelBreakdown.slice(0, 8).map((item, i) => ({ name: item.name, value: item.count, fill: PIE[i % PIE.length] })) : [{ name: "Open", value: metrics.issueCounts.open, fill: "#14b8a6" }, { name: "Closed", value: metrics.issueCounts.closed, fill: "#3b82f6" }].filter((item) => item.value > 0);
            const contributors = (metrics?.contributors || []).slice(0, 5).map((item) => ({ name: item.login, total: item.totalIssues }));
            const chartTitle = buildDashboardTitle(dashboard.name, isIssueMetricList ? "Issues" : dashboard.chartType, issueList?.total);
            const issueListScroll = getIssueListScrollClasses();
            const isIssueTimeSeries = isIssueTimeSeriesChart(dashboard.chartType || "Bar");
            const showHeroSummary = shouldShowDashboardHeroSummary(
              dashboard.name,
              dashboard.dashboardType,
              dashboard.chartType || "Bar",
            );
            const heroSummary = showHeroSummary
              ? buildDashboardHeroSummary({
                  dashboardName: dashboard.name,
                  dashboardType: dashboard.dashboardType,
                  chartType: dashboard.chartType || "Bar",
                  issueType: dashboard.issueType,
                  issueCounts: metrics?.issueCounts,
                  velocity: metrics?.velocity,
                  issueMetricKey: resolvedIssueMetricKey as IssueMetricKey,
                  issueMetricSeries,
                  issueListTotal: issueList?.total,
                  commitProgress,
                })
              : null;
            const heroTone = heroSummary ? getSummaryToneClasses(heroSummary.tone) : null;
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
            const draftRange = draftRangesByDashboard[dashboard.id] || { from: range.from, to: range.to };
            const closeDashboardMenu = () => {
              setOpenDashboardMenuId((current) => (current === dashboard.id ? null : current));
            };
            const setDashboardMenuOpen = (open: boolean) => {
              if (open) {
                setDraftRangesByDashboard((current) => ({
                  ...current,
                  [dashboard.id]: { from: range.from, to: range.to },
                }));
                setOpenDashboardMenuId(dashboard.id);
                return;
              }

              closeDashboardMenu();
            };
            const updateDashboardDetails = async (overrides: {
              chartType?: string;
              dashboardType?: string;
              issueType?: string;
              labelFilterMode?: string;
              labelIds?: string[];
              showContributors?: boolean;
              issueMetricKey?: string;
              issueMetricDisplayMode?: string;
            }) => {
              if (!detail) {
                return;
              }

              await updateDashboard.mutateAsync({
                dashboardId: dashboard.id,
                subDashboardId: detail.subDashboardId,
                name: detail.name,
                description: detail.description || undefined,
                dashboardType: overrides.dashboardType ?? detail.dashboardType,
                chartType: overrides.chartType ?? detail.chartType,
                issueType: overrides.issueType ?? detail.issueType,
                labelFilterMode: overrides.labelFilterMode ?? detail.labelFilterMode,
                labelIds: overrides.labelIds ?? (detail.labelIds || []),
                showContributors: overrides.showContributors ?? detail.showContributors,
                issueMetricKey: overrides.issueMetricKey ?? detail.issueMetricKey,
                issueMetricDisplayMode: overrides.issueMetricDisplayMode ?? detail.issueMetricDisplayMode,
                repositoryIds: detail.repositoryIds,
                projectIds: detail.projectIds,
              });

              closeDashboardMenu();
            };
            const applyRangePreset = (nextPreset: RangePreset) => {
              if (nextPreset === "custom") {
                setDraftRangesByDashboard((current) => ({
                  ...current,
                  [dashboard.id]: { from: range.from, to: range.to },
                }));
                setRangesByDashboard((current) => ({
                  ...current,
                  [dashboard.id]: { ...range, preset: "custom" },
                }));
                return;
              }

              setRangesByDashboard((current) => ({
                ...current,
                [dashboard.id]: { ...getPresetRange(nextPreset), preset: nextPreset },
              }));
              closeDashboardMenu();
            };
            const applyDraftRange = () => {
              setRangesByDashboard((current) => ({
                ...current,
                [dashboard.id]: {
                  from: draftRange.from,
                  to: draftRange.to,
                  preset: "custom",
                },
              }));
              closeDashboardMenu();
            };
            const sizeActions = [
              { label: "W-", title: "Reduce width", action: () => updateTileLayout(dashboard.id, (current) => ({ ...current, w: current.w - 1 })) },
              { label: "W+", title: "Increase width", action: () => updateTileLayout(dashboard.id, (current) => ({ ...current, w: current.w + 1 })) },
              { label: "H-", title: "Reduce height", action: () => updateTileLayout(dashboard.id, (current) => ({ ...current, h: current.h - 1 })) },
              { label: "H+", title: "Increase height", action: () => updateTileLayout(dashboard.id, (current) => ({ ...current, h: current.h + 1 })) },
            ];
            return (
              <section key={dashboard.id} className={cn("glass-panel flex h-full min-h-0 flex-col overflow-hidden rounded-[24px] border border-border/70 p-3 shadow-sm transition-all", selectedDashboardId === dashboard.id && "ring-2 ring-primary/60 shadow-[0_0_0_1px_hsl(var(--primary)/0.25)]")} onClick={() => setSelectedDashboardId(dashboard.id)}>
                <div className="dashboard-drag-handle flex cursor-grab items-start justify-between gap-3 active:cursor-grabbing">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border/70 bg-background/60 text-muted-foreground">
                        <GripVertical className="h-3.5 w-3.5" />
                      </span>
                      <h3 className="truncate text-base font-semibold text-foreground">{chartTitle}</h3>
                    </div>
                    {dashboard.description && <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-muted-foreground">{dashboard.description}</p>}
                  </div>
                  <DropdownMenu open={openDashboardMenuId === dashboard.id} onOpenChange={setDashboardMenuOpen}>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label={`Open ${dashboard.name} settings`}
                        data-dashboard-menu
                        onClick={(event) => {
                          event.stopPropagation();
                          setDashboardMenuOpen(true);
                        }}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border/70 bg-background/70 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" sideOffset={10} className="w-[292px] max-h-[72vh] overflow-hidden rounded-[18px] border-border/70 bg-card/95 p-2.5 shadow-2xl backdrop-blur">
                      <div className="max-h-[calc(72vh-1.25rem)] space-y-2.5 overflow-y-auto pr-1" onClick={(event) => event.stopPropagation()}>
                        <div className="space-y-1">
                          <DropdownMenuLabel className="px-0 py-0 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Display</DropdownMenuLabel>
                          <label className="space-y-0.5">
                            <span className="text-[11px] font-medium text-muted-foreground">Chart type</span>
                            <select
                              aria-label={`Chart type for ${dashboard.name}`}
                              value={dashboard.chartType || "Bar"}
                              disabled={!detail || updateDashboard.isPending}
                              onChange={async (event) => {
                                if (!detail) return;
                                const nextChartType = event.target.value;
                                await updateDashboardDetails({
                                  chartType: nextChartType,
                                  issueType: nextChartType === "IssueMetric" ? "All" : detail.issueType,
                                  showContributors: nextChartType === "IssueMetric" ? false : detail.showContributors,
                                  issueMetricKey: nextChartType === "IssueMetric" ? (detail.issueMetricKey || "BugTotal") : undefined,
                                  issueMetricDisplayMode: nextChartType === "IssueMetric" ? (detail.issueMetricDisplayMode || "DailyChart") : undefined,
                                });
                              }}
                              className={compactMenuControlClassName}
                            >
                              {chartTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                            </select>
                          </label>
                          {isIssueMetric && detail && (
                            <>
                              <label className="space-y-0.5">
                                <span className="text-[11px] font-medium text-muted-foreground">Issue metric</span>
                                <select
                                  aria-label={`Issue metric for ${dashboard.name}`}
                                  value={resolvedIssueMetricKey}
                                  disabled={updateDashboard.isPending}
                                  onChange={async (event) => {
                                    await updateDashboardDetails({
                                      chartType: "IssueMetric",
                                      issueType: "All",
                                      showContributors: false,
                                      issueMetricKey: event.target.value,
                                      issueMetricDisplayMode: resolvedIssueMetricDisplayMode,
                                    });
                                  }}
                                  className={compactMenuControlClassName}
                                >
                                  {issueMetricKeyOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                                </select>
                              </label>
                              <label className="space-y-0.5">
                                <span className="text-[11px] font-medium text-muted-foreground">Display mode</span>
                                <select
                                  aria-label={`Display mode for ${dashboard.name}`}
                                  value={resolvedIssueMetricDisplayMode}
                                  disabled={updateDashboard.isPending}
                                  onChange={async (event) => {
                                    await updateDashboardDetails({
                                      chartType: "IssueMetric",
                                      issueType: "All",
                                      showContributors: false,
                                      issueMetricKey: resolvedIssueMetricKey,
                                      issueMetricDisplayMode: event.target.value,
                                    });
                                  }}
                                  className={compactMenuControlClassName}
                                >
                                  {issueMetricDisplayModeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                                </select>
                              </label>
                            </>
                          )}
                        </div>
                        {controls.issueList && (
                          <>
                            <DropdownMenuSeparator />
                            <div className="space-y-1">
                              <DropdownMenuLabel className="px-0 py-0 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Issue list</DropdownMenuLabel>
                              <label className="space-y-0.5">
                                <span className="text-[11px] font-medium text-muted-foreground">List mode</span>
                                <select
                                  aria-label={`Issue list mode for ${dashboard.name}`}
                                  value={issueListModeByDashboard[dashboard.id] || "configured"}
                                  onChange={(event) => {
                                    setIssueListModeByDashboard((current) => ({ ...current, [dashboard.id]: event.target.value as IssueListMode }));
                                    closeDashboardMenu();
                                  }}
                                  className={compactMenuControlClassName}
                                >
                                  <option value="configured">Dashboard labels</option>
                                  <option value="all">All filtered issues</option>
                                </select>
                              </label>
                              <label className="space-y-0.5">
                                <span className="text-[11px] font-medium text-muted-foreground">Label filter</span>
                                <select
                                  aria-label={`Issue list label for ${dashboard.name}`}
                                  value={issueListLabelByDashboard[dashboard.id] || ""}
                                  onChange={(event) => {
                                    setIssueListLabelByDashboard((current) => ({ ...current, [dashboard.id]: event.target.value }));
                                    closeDashboardMenu();
                                  }}
                                  className={compactMenuControlClassName}
                                >
                                  <option value="">All labels</option>
                                  {labelOptions.map((label) => <option key={label.id} value={label.id}>{label.name}</option>)}
                                </select>
                              </label>
                            </div>
                          </>
                        )}
                        {controls.range && (
                          <>
                            <DropdownMenuSeparator />
                            <div className="space-y-1">
                              <DropdownMenuLabel className="px-0 py-0 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Date range</DropdownMenuLabel>
                              <label className="space-y-0.5">
                                <span className="text-[11px] font-medium text-muted-foreground">Range preset</span>
                                <select
                                  aria-label={`Range preset for ${dashboard.name}`}
                                  value={range.preset}
                                  onChange={(event) => applyRangePreset(event.target.value as RangePreset)}
                                  className={compactMenuControlClassName}
                                >
                                  <option value="last_month">Last Month</option>
                                  <option value="last_2_months">Last 2 Months</option>
                                  <option value="last_6_weeks">Last 6 Weeks</option>
                                  <option value="last_4_weeks">Last 4 Weeks</option>
                                  <option value="last_2_weeks">Last 2 Weeks</option>
                                  <option value="custom">Custom</option>
                                </select>
                              </label>
                              <div className="grid grid-cols-2 gap-1.5">
                                <label className="space-y-0.5">
                                  <span className="text-[11px] font-medium text-muted-foreground">From</span>
                                  <input
                                    aria-label={`Range from for ${dashboard.name}`}
                                    type="date"
                                    value={draftRange.from}
                                    onChange={(event) => setDraftRangesByDashboard((current) => ({
                                      ...current,
                                      [dashboard.id]: { ...draftRange, from: event.target.value },
                                    }))}
                                    className={compactMenuControlClassName}
                                  />
                                </label>
                                <label className="space-y-0.5">
                                  <span className="text-[11px] font-medium text-muted-foreground">To</span>
                                  <input
                                    aria-label={`Range to for ${dashboard.name}`}
                                    type="date"
                                    value={draftRange.to}
                                    onChange={(event) => setDraftRangesByDashboard((current) => ({
                                      ...current,
                                      [dashboard.id]: { ...draftRange, to: event.target.value },
                                    }))}
                                    className={compactMenuControlClassName}
                                  />
                                </label>
                              </div>
                              <button type="button" onClick={applyDraftRange} className={cn(compactMenuActionClassName, "w-full text-center")}>Apply custom range</button>
                            </div>
                          </>
                        )}
                        <DropdownMenuSeparator />
                        <div className="space-y-1">
                          <DropdownMenuLabel className="px-0 py-0 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Tile details</DropdownMenuLabel>
                          <div className="grid grid-cols-2 gap-1.5">
                            {statItems.map((item) => (
                              <div key={item.label} className="rounded-lg border border-border/70 bg-background/60 px-2.5 py-1.5">
                                <div className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{item.label}</div>
                                <div className="mt-0.5 text-sm font-semibold text-foreground">{item.value}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                        <DropdownMenuSeparator />
                        <div className="space-y-1">
                          <DropdownMenuLabel className="px-0 py-0 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Tile size</DropdownMenuLabel>
                          <div className="grid grid-cols-2 gap-1.5">
                            {sizeActions.map((item) => (
                              <button
                                key={item.label}
                                type="button"
                                onClick={() => {
                                  item.action();
                                  closeDashboardMenu();
                                }}
                                className={compactMenuActionClassName}
                              >
                                <span className="block text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{item.label}</span>
                                <span className="mt-0.5 block leading-4">{item.title}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                {heroSummary && heroTone && (
                  <div className={cn("mt-3 rounded-[22px] border px-3.5 py-3.5", heroTone.panel)}>
                    <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
                      <div>
                        <div className={cn("text-[10px] font-medium uppercase tracking-[0.2em]", heroTone.eyebrow)}>{heroSummary.eyebrow}</div>
                        <div className="mt-2 flex flex-wrap items-end gap-3">
                          <div className="text-4xl font-semibold tracking-tight text-foreground">{heroSummary.primaryValue}</div>
                          <div className="pb-1 text-sm font-medium text-muted-foreground">{heroSummary.primaryLabel}</div>
                        </div>
                      </div>
                      <div className="space-y-1 xl:text-right">
                        <div className="text-sm font-semibold text-foreground">{heroSummary.change}</div>
                        <div className={cn("text-sm font-medium", heroTone.status)}>{heroSummary.status}</div>
                      </div>
                    </div>
                    <div className="mt-3 grid gap-2 sm:grid-cols-3">
                      {heroSummary.supporting.map((item) => (
                        <div key={item.label} className="rounded-2xl border border-border/60 bg-background/65 px-3 py-2">
                          <div className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{item.label}</div>
                          <div className="mt-1 text-sm font-semibold text-foreground">{item.value}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {metricsLoading && <div className="mt-3 text-sm text-muted-foreground">Loading metrics...</div>}
                {metrics && (dashboard.dashboardType.toLowerCase() === "quantity" ? <div className="mt-3 flex min-h-0 flex-1 items-center justify-center rounded-[22px] border border-border/70 bg-gradient-to-br from-primary/[0.08] via-card to-chart-2/10 p-4 text-center"><div><div className="text-sm font-medium text-muted-foreground">{isIssueMetric ? dashboard.name : dashboard.issueType === "PullRequest" ? "Pull Request Count" : `${issueTypeOption.label} Count`}</div><div className="mt-2 text-6xl font-semibold tracking-tight text-foreground">{quantityCount}</div></div></div> : isIssueMetric && !isIssueMetricList ? <div className="mt-3 min-h-0 flex-1 rounded-[22px] border border-border/70 bg-gradient-to-br from-background via-card to-accent/25 p-2.5"><ResponsiveContainer width="100%" height="100%"><LineChart data={issueMetricSeries}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis allowDecimals={false} /><RechartsTooltip /><Legend /><Line type="monotone" dataKey="count" name={issueMetricOption.label} stroke="#14b8a6" strokeWidth={2.5} dot={false} /></LineChart></ResponsiveContainer></div> : isIssueMetricList ? <>
                </> : controls.issueList ? <>
                </> : <>
                  <div className="mt-3 min-h-0 flex-1 rounded-[22px] border border-border/70 bg-gradient-to-br from-background via-card to-accent/25 p-2.5">
                    <ResponsiveContainer width="100%" height="100%">{type === "pie" ? <PieChart><Pie data={breakdown} dataKey="value" nameKey="name" outerRadius={94}>{breakdown.map((item) => <Cell key={item.name} fill={item.fill} />)}</Pie><RechartsTooltip /><Legend /></PieChart> : type === "radar" ? <RadarChart data={breakdown}><PolarGrid /><PolarAngleAxis dataKey="name" /><PolarRadiusAxis /><Radar dataKey="value" fill="#14b8a6" fillOpacity={0.4} stroke="#14b8a6" /><RechartsTooltip /></RadarChart> : type === "contributors" ? <BarChart data={contributors}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis /><RechartsTooltip /><Bar dataKey="total" fill="#14b8a6" radius={[6, 6, 0, 0]} /></BarChart> : type === "line" ? <LineChart data={metrics.velocity}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis /><RechartsTooltip /><Legend /><Line type="monotone" dataKey="issuesOpened" name={issueTimeSeriesSummary.openedLabel} stroke="#14b8a6" strokeWidth={2.4} /><Line type="monotone" dataKey="issuesClosed" name={issueTimeSeriesSummary.closedLabel} stroke="#3b82f6" strokeWidth={2.4} /></LineChart> : type === "area" ? <AreaChart data={metrics.velocity}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis /><RechartsTooltip /><Legend /><Area type="monotone" dataKey="issuesOpened" name={issueTimeSeriesSummary.openedLabel} fill="#14b8a6" stroke="#14b8a6" fillOpacity={0.3} /><Area type="monotone" dataKey="issuesClosed" name={issueTimeSeriesSummary.closedLabel} fill="#3b82f6" stroke="#3b82f6" fillOpacity={0.25} /></AreaChart> : type === "stackedbar" ? <BarChart data={metrics.velocity}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis /><RechartsTooltip /><Legend /><Bar dataKey="issuesOpened" name={issueTimeSeriesSummary.openedLabel} stackId="issues" fill="#14b8a6" /><Bar dataKey="issuesClosed" name={issueTimeSeriesSummary.closedLabel} stackId="issues" fill="#3b82f6" /></BarChart> : type === "velocity" ? <BarChart data={metrics.velocity}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis /><RechartsTooltip /><Legend /><Bar dataKey="issuesOpened" name={issueTimeSeriesSummary.openedLabel} fill="#14b8a6" radius={[6, 6, 0, 0]} /><Bar dataKey="issuesClosed" name={issueTimeSeriesSummary.closedLabel} fill="#3b82f6" radius={[6, 6, 0, 0]} /></BarChart> : type === "commitsprogress" ? <LineChart data={commitProgress}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis /><RechartsTooltip /><Legend /><Line type="monotone" dataKey="commits" stroke="#22c55e" strokeWidth={2.5} dot={false} /></LineChart> : type === "linesaddedprogress" ? <BarChart data={linesAddedProgress}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="dateMs" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={(value) => new Date(value).toLocaleDateString()} /><YAxis /><RechartsTooltip labelFormatter={(value) => new Date(value as number).toLocaleDateString()} /><Legend /><Bar dataKey="linesAdded" fill="#3b82f6" radius={[6, 6, 0, 0]} name="Lines Added" /></BarChart> : <BarChart data={breakdown}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis /><RechartsTooltip /><Bar dataKey="value" radius={[6, 6, 0, 0]}>{breakdown.map((item) => <Cell key={item.name} fill={item.fill} />)}</Bar></BarChart>}</ResponsiveContainer>
                  </div>
                  {controls.contributors && detail?.showContributors && contributors.length > 0 && type !== "issues" && !isIssueMetric && <div className="mt-3 shrink-0 rounded-[22px] border border-border/70 bg-background/60 p-3"><div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground"><Users className="h-3.5 w-3.5" />Top contributors</div><div className="grid gap-2 md:grid-cols-2">{contributors.map((contributor) => <div key={contributor.name} className="flex items-center justify-between rounded-2xl border border-border/60 bg-card/70 px-3 py-2"><div className="text-sm font-medium text-foreground">{contributor.name}</div><div className="text-xs font-medium text-muted-foreground">{contributor.total}</div></div>)}</div></div>}
                </>)}
                {showIssueListPanel && <div className={issueListScroll.panel}><div className="flex items-center justify-between"><div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">{isIssueMetricList ? issueMetricOption.label : "Issue list"}</div><div className="text-xs text-muted-foreground">{issueList?.total ?? 0} results</div></div>{issuesLoading && <div className="mt-3 text-sm text-muted-foreground">Loading issues...</div>}<div className={issueListScroll.list}>{(issueList?.items || []).map((issue) => <div key={issue.id} className="rounded-2xl border border-border/70 bg-card/75 px-3 py-3"><div className="min-w-0">{issue.url ? <a href={issue.url} target="_blank" rel="noreferrer" className="text-sm font-medium text-primary hover:underline">#{issue.number} {issue.title}</a> : <div className="text-sm font-medium text-foreground">#{issue.number} {issue.title}</div>}<div className="mt-1 text-xs text-muted-foreground">{issue.state} • {issue.authorLogin || "unknown"}</div></div><div className="mt-2 flex flex-wrap gap-1.5">{issue.labels.length > 0 ? issue.labels.map((label) => <span key={`${issue.id}-${label}`} className="rounded-full border border-border/70 px-2 py-0.5 text-[11px] text-muted-foreground">{label}</span>) : <span className="text-xs text-muted-foreground">No labels</span>}</div></div>)}{issueList && issueList.items.length === 0 && !issuesLoading && <div className="rounded-2xl border border-dashed border-border/70 px-3 py-6 text-center text-sm text-muted-foreground">No issues match the current dashboard and label filters.</div>}</div></div>}
              </section>
            );
          })}
        </DashboardGridLayout>
        {dashboards.length === 0 && !dashboardsQuery.isLoading && <div className="mt-6 rounded-[32px] border border-dashed border-border/80 bg-gradient-to-br from-card via-card/95 to-accent/20 p-10 text-center shadow-sm"><div className="text-xs font-medium uppercase tracking-[0.24em] text-muted-foreground">Empty Workspace</div><div className="mt-3 text-2xl font-semibold text-foreground">{activeSubDashboard?.name || "This SubDashboard"} is ready</div><div className="mt-2 text-sm leading-6 text-muted-foreground">Create a few dashboards here to keep related charts, issue flows, and commit metrics together in one focused view.</div><div className="mt-6 flex flex-wrap items-center justify-center gap-2"><Button className="gap-1.5" onClick={startCreateDashboard}><Plus className="h-3.5 w-3.5" />Create Dashboard</Button>{!activeSubDashboard?.isSystemDefault && <Button variant="outline" className="gap-1.5" onClick={() => setIsRenameWorkspaceOpen(true)}><Pencil className="h-3.5 w-3.5" />Rename SubDashboard</Button>}{!activeSubDashboard?.isSystemDefault && <Button variant="outline" className="gap-1.5 border-destructive/35 text-destructive hover:border-destructive/55 hover:bg-destructive/10 hover:text-destructive" onClick={() => setIsDeleteWorkspaceOpen(true)}><Trash2 className="h-3.5 w-3.5" />Delete Workspace</Button>}</div></div>}
        {selectedDashboardsForBoard.length === 0 && dashboards.length > 0 && !dashboardsQuery.isLoading && <div className="mt-6 rounded-[24px] border border-border/70 bg-card/70 px-4 py-8 text-center text-sm text-muted-foreground">No dashboards match the current search and chart filters.</div>}
        {(dashboardsQuery.isLoading || repositoriesQuery.isLoading || projectsQuery.isLoading) && <div className="mt-6 text-sm text-muted-foreground">Loading dashboard resources...</div>}
        {(dashboardsQuery.isError || repositoriesQuery.isError || projectsQuery.isError) && <div className="mt-6 text-sm text-destructive">Failed to load dashboard resources.</div>}
      </div>
    </TooltipProvider>
  );
};

export default Dashboards;
