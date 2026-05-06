import type { CommitProgressDataPoint, VelocityDataPoint } from "@/services/api/types";

export type DashboardOption = {
  value: string;
  label: string;
  description: string;
};

export type DashboardStatItem = {
  label: string;
  value: string;
};

export type IssueMetricKey =
  | "BugTotal"
  | "BugOpened"
  | "BugClosed"
  | "TaskTotal"
  | "TaskOpened"
  | "TaskClosed";

export type IssueMetricDisplayMode = "DailyChart" | "List";

export type IssueTimeSeriesSummary = {
  opened: number;
  closed: number;
  openedLabel: string;
  closedLabel: string;
};

export type DashboardBoardDensity = "compact" | "comfortable" | "spacious";
export type DashboardRangePreset = "all" | "1y" | "6m" | "1m" | "custom";
export type DashboardDateRange = {
  from: string;
  to: string;
  preset: DashboardRangePreset;
};
export type DashboardTileLayout = {
  w: number;
  h: number;
};

export type PackedDashboardTileLayout = DashboardTileLayout & {
  x: number;
  y: number;
};

export type ChartControlVisibility = {
  issueType: boolean;
  labelFilterMode: boolean;
  labels: boolean;
  range: boolean;
  contributors: boolean;
  issueList: boolean;
};

export type ChartOption = DashboardOption & {
  controls: ChartControlVisibility;
};

const issueDrivenControls: ChartControlVisibility = {
  issueType: true,
  labelFilterMode: true,
  labels: true,
  range: false,
  contributors: true,
  issueList: false,
};

const timeSeriesIssueControls: ChartControlVisibility = {
  ...issueDrivenControls,
  range: true,
};

const commitControls: ChartControlVisibility = {
  issueType: false,
  labelFilterMode: false,
  labels: false,
  range: true,
  contributors: false,
  issueList: false,
};

const issueMetricControls: ChartControlVisibility = {
  issueType: false,
  labelFilterMode: true,
  labels: true,
  range: true,
  contributors: false,
  issueList: false,
};

export const dashboardTypeOptions: DashboardOption[] = [
  { value: "Overview", label: "Overview", description: "Balanced operational dashboards for issue volume, status, and delivery flow." },
  { value: "Quantity", label: "Quantity", description: "Single-number dashboards that spotlight the current count for one metric." },
  { value: "Delivery", label: "Delivery", description: "Time-oriented charts focused on throughput, progress, and completion pace." },
  { value: "Quality", label: "Quality", description: "Bug, issue hygiene, and reliability-focused dashboards for quality signals." },
  { value: "Metrics", label: "Metrics", description: "Comparison dashboards for issue mix, recent workload balance, and key ratios." },
  { value: "Team", label: "Team", description: "Contributor-oriented views that highlight ownership and workload distribution." },
];

export const chartTypeOptions: ChartOption[] = [
  { value: "Bar", label: "Bar", description: "Compare issue totals across statuses with a straightforward bar chart.", controls: issueDrivenControls },
  { value: "Line", label: "Line", description: "Track issues opened versus closed over time as a trend line.", controls: timeSeriesIssueControls },
  { value: "Area", label: "Area", description: "Show issue momentum over time with a filled trend view.", controls: timeSeriesIssueControls },
  { value: "StackedBar", label: "Stacked Bar", description: "Compare opened and closed issue volume in stacked weekly bars.", controls: timeSeriesIssueControls },
  { value: "Pie", label: "Pie", description: "Split the current issue breakdown into a compact composition chart.", controls: issueDrivenControls },
  { value: "Radar", label: "Radar", description: "Highlight issue distribution patterns in a radial comparison.", controls: issueDrivenControls },
  { value: "Contributors", label: "Contributors", description: "Rank the most active contributors for the filtered issue set.", controls: issueDrivenControls },
  { value: "Velocity", label: "Velocity", description: "Weekly opened versus closed issue throughput over time.", controls: timeSeriesIssueControls },
  { value: "Issues", label: "Issues List", description: "A focused issue list with label-aware filtering and count in the title.", controls: { ...issueDrivenControls, issueList: true } },
  { value: "IssueMetric", label: "Issue Metric", description: "Track one bug or task metric per day across the selected date range, or switch to a matching issues list.", controls: issueMetricControls },
  { value: "CommitsProgress", label: "Commits Progress", description: "Daily commit totals across the selected repository scope.", controls: commitControls },
  { value: "LinesAddedProgress", label: "Lines Added Progress", description: "Daily added lines, so each day reflects its own change volume.", controls: commitControls },
];

export const issueTypeOptions: DashboardOption[] = [
  { value: "All", label: "All Issues", description: "Include all non-pull-request issues in the current scope." },
  { value: "Open", label: "Open Only", description: "Limit the dashboard to currently open issues." },
  { value: "Closed", label: "Closed Only", description: "Limit the dashboard to issues that have already been closed." },
  { value: "Bug", label: "Bugs", description: "Focus on issue records that look bug-related from labels or content." },
  { value: "OpenBug", label: "Open Bugs", description: "Show only open issues that look bug-related from labels or content." },
  { value: "ClosedBug", label: "Closed Bugs", description: "Show only closed issues that look bug-related from labels or content." },
  { value: "Task", label: "Tasks", description: "Focus on task-like issues using labels first, then title and body text fallback." },
  { value: "OpenTask", label: "Open Tasks", description: "Show only open task-like issues in the current scope." },
  { value: "ClosedTask", label: "Closed Tasks", description: "Show only closed task-like issues in the current scope." },
  { value: "PullRequest", label: "Pull Requests", description: "Show pull requests only, separate from issue dashboards." },
];

export function getIssueTypeOption(issueType: string): DashboardOption {
  return issueTypeOptions.find((option) => option.value === issueType) ?? issueTypeOptions[0];
}

export const labelFilterModeOptions: DashboardOption[] = [
  { value: "AllIssues", label: "No Label Filter", description: "Use status and scope only, without filtering by selected labels." },
  { value: "AllLabels", label: "All Labels", description: "Show label-aware summaries across every matching label in scope." },
  { value: "AnySelectedLabel", label: "Any Selected Label", description: "Include records that match at least one selected label." },
  { value: "OnlySelectedLabel", label: "Only Selected Labels", description: "Include records only when all selected labels are present." },
];

export const issueMetricKeyOptions: DashboardOption[] = [
  { value: "BugTotal", label: "Bugs Alive In Range", description: "Count bug issues that existed at any point in the selected date range." },
  { value: "BugOpened", label: "Opened Bugs", description: "Count bug issues created on each selected day." },
  { value: "BugClosed", label: "Closed Bugs", description: "Count bug issues closed on each selected day." },
  { value: "TaskTotal", label: "Tasks Count", description: "Count all task issues that already exist in scope on each selected day." },
  { value: "TaskOpened", label: "Opened Tasks", description: "Count task issues created on each selected day." },
  { value: "TaskClosed", label: "Closed Tasks", description: "Count task issues closed on each selected day." },
];

export const issueMetricDisplayModeOptions: DashboardOption[] = [
  { value: "DailyChart", label: "Daily Chart", description: "Show one point per day between the selected from and to dates." },
  { value: "List", label: "List", description: "Show the matching issues for the selected metric and date range." },
];

export function getChartOption(chartType: string): ChartOption {
  return chartTypeOptions.find((option) => option.value === chartType) ?? chartTypeOptions[0];
}

export function getIssueMetricKeyOption(issueMetricKey: string): DashboardOption {
  return issueMetricKeyOptions.find((option) => option.value === issueMetricKey) ?? issueMetricKeyOptions[0];
}

export function getIssueMetricDisplayModeOption(displayMode: string): DashboardOption {
  return issueMetricDisplayModeOptions.find((option) => option.value === displayMode) ?? issueMetricDisplayModeOptions[0];
}

export function getVisibleDashboardControls(chartType: string): ChartControlVisibility {
  return getChartOption(chartType).controls;
}

export function getScopedItems<T extends { id: string }>(
  items: T[],
  defaultIds: string[],
  mode: "create" | "edit",
  currentSelectedIds: string[] = [],
): T[] {
  const defaultIdSet = new Set(defaultIds);
  if (defaultIdSet.size === 0) {
    return items;
  }

  if (mode === "create") {
    return items.filter((item) => defaultIdSet.has(item.id));
  }

  const selectedSet = new Set(currentSelectedIds);
  return items.filter((item) => defaultIdSet.has(item.id) || selectedSet.has(item.id));
}

export function getInitialSelection<T extends { id: string }>(items: T[]): string[] {
  return items.map((item) => item.id);
}

export function buildDashboardTitle(name: string, chartType: string, count?: number): string {
  if (chartType !== "Issues" || typeof count !== "number") {
    return name;
  }

  return `${name} (${count})`;
}

export function buildLinesAddedSeries(points: CommitProgressDataPoint[]) {
  return [...points]
    .sort((left, right) => left.date.localeCompare(right.date))
    .map((point) => ({
      ...point,
      dateMs: new Date(point.date).getTime(),
      linesAdded: point.linesAdded || 0,
    }));
}

export function isIssueTimeSeriesChart(chartType: string) {
  return ["line", "area", "stackedbar", "velocity"].includes(chartType.trim().toLowerCase());
}

export function buildIssueTimeSeriesSummary(points: VelocityDataPoint[]): IssueTimeSeriesSummary {
  return {
    opened: points.reduce((sum, point) => sum + point.issuesOpened, 0),
    closed: points.reduce((sum, point) => sum + point.issuesClosed, 0),
    openedLabel: "Opened",
    closedLabel: "Closed",
  };
}

export function clampTileLayout(tile?: Partial<DashboardTileLayout> | null) {
  return {
    w: Math.max(4, Math.min(12, tile?.w ?? 6)),
    h: Math.max(3, Math.min(6, tile?.h ?? 4)),
  };
}

function isRangePreset(value: string): value is DashboardRangePreset {
  return ["all", "1y", "6m", "1m", "custom"].includes(value);
}

export function normalizeDashboardRanges(
  dashboardIds: string[],
  current: Record<string, Partial<DashboardDateRange>>,
  fallback: DashboardDateRange,
) {
  const next: Record<string, DashboardDateRange> = {};

  dashboardIds.forEach((dashboardId) => {
    const saved = current[dashboardId];
    next[dashboardId] = {
      from: typeof saved?.from === "string" && saved.from.length > 0 ? saved.from : fallback.from,
      to: typeof saved?.to === "string" && saved.to.length > 0 ? saved.to : fallback.to,
      preset: typeof saved?.preset === "string" && isRangePreset(saved.preset) ? saved.preset : fallback.preset,
    };
  });

  return next;
}

export function normalizeDashboardLayouts(
  dashboardIds: string[],
  current: Record<string, Partial<DashboardTileLayout & { x?: number; y?: number }>>,
) {
  const next: Record<string, DashboardTileLayout> = {};

  dashboardIds.forEach((dashboardId) => {
    const saved = current[dashboardId];
    next[dashboardId] = clampTileLayout(saved);
  });

  return next;
}

export function packDashboardLayouts(
  dashboardIds: string[],
  layouts: Record<string, Partial<DashboardTileLayout>>,
) {
  const packed: Record<string, PackedDashboardTileLayout> = {};
  const columnHeights = Array.from({ length: 12 }, () => 0);

  dashboardIds.forEach((dashboardId) => {
    const tile = clampTileLayout(layouts[dashboardId]);
    let bestX = 0;
    let bestY = Number.MAX_SAFE_INTEGER;

    for (let start = 0; start <= 12 - tile.w; start += 1) {
      const y = Math.max(...columnHeights.slice(start, start + tile.w));
      if (y < bestY) {
        bestX = start;
        bestY = y;
      }
    }

    packed[dashboardId] = { x: bestX, y: bestY, w: tile.w, h: tile.h };

    for (let column = bestX; column < bestX + tile.w; column += 1) {
      columnHeights[column] = bestY + tile.h;
    }
  });

  return packed;
}

export function mergeVisibleDashboardOrder(
  currentOrder: string[],
  visibleIds: string[],
  reorderedVisibleIds: string[],
) {
  const visibleIdSet = new Set(visibleIds);
  const replacementQueue = reorderedVisibleIds.filter((id) => visibleIdSet.has(id));

  return currentOrder.map((dashboardId) => {
    if (!visibleIdSet.has(dashboardId)) {
      return dashboardId;
    }

    return replacementQueue.shift() ?? dashboardId;
  });
}

export function buildDashboardStatItems(items: Array<{ label: string; value: string | number }>): DashboardStatItem[] {
  return items.map((item) => ({
    label: item.label,
    value: String(item.value),
  }));
}

export function getIssueListScrollClasses() {
  return {
    panel: "mt-4 flex flex-1 min-h-0 flex-col rounded-[24px] border border-border/70 bg-background/65 p-3",
    list: "mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto pr-1",
  };
}

export function getDashboardTileHeight(density: DashboardBoardDensity, tileHeight: number) {
  const rowHeight = density === "compact" ? 118 : density === "spacious" ? 176 : 146;
  const gap = 16;
  return rowHeight * tileHeight + gap * Math.max(0, tileHeight - 1);
}
