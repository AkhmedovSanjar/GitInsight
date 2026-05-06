import type {
  CommitProgressDataPoint,
  DashboardIssueCountsDto,
  IssueMetricPointDto,
  VelocityDataPoint,
} from "@/services/api/types";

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

export type DashboardHeroSummary = {
  eyebrow: string;
  primaryValue: string;
  primaryLabel: string;
  change: string;
  status: string;
  supporting: DashboardStatItem[];
  tone: "positive" | "warning" | "neutral";
};

export type ExecutiveMetricCard = {
  label: string;
  value: string;
  detail: string;
  tone: "positive" | "warning" | "neutral";
};

const focusedHeroDashboardNames = new Set([
  "backlog pressure",
  "bug intake",
  "task intake",
  "bug resolution",
  "closure efficiency",
  "task throughput",
]);

export type DashboardBoardDensity = "compact" | "comfortable" | "spacious";
export type DashboardRangePreset =
  | "last_month"
  | "last_2_months"
  | "last_6_weeks"
  | "last_4_weeks"
  | "last_2_weeks"
  | "custom";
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

function formatCompactCount(value: number) {
  return new Intl.NumberFormat("en-US", {
    notation: value >= 1000 ? "compact" : "standard",
    maximumFractionDigits: value >= 1000 ? 1 : 0,
  }).format(value);
}

function formatAverage(value: number) {
  return value % 1 === 0 ? `${value}` : value.toFixed(1);
}

function formatRatioPercent(numerator: number, denominator: number) {
  if (denominator <= 0) {
    return "0%";
  }

  return `${Math.round((numerator / denominator) * 100)}%`;
}

function formatSignedDelta(value: number) {
  if (value === 0) {
    return "0";
  }

  return `${value > 0 ? "+" : ""}${value}`;
}

function formatShortDate(value?: string) {
  if (!value) {
    return "n/a";
  }

  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function sumIssueMetricPoints(points: IssueMetricPointDto[]) {
  return points.reduce((sum, point) => sum + point.count, 0);
}

export function getIssueMetricQuantityValue(metricKey: IssueMetricKey, points: IssueMetricPointDto[]) {
  if (metricKey.endsWith("Total")) {
    return points[points.length - 1]?.count ?? 0;
  }

  return sumIssueMetricPoints(points);
}

function getPeakPoint(points: IssueMetricPointDto[]) {
  return points.reduce<IssueMetricPointDto | null>((peak, point) => {
    if (!peak || point.count > peak.count) {
      return point;
    }

    return peak;
  }, null);
}

export function buildIssueMetricHeroSummary(metricKey: IssueMetricKey, points: IssueMetricPointDto[]): DashboardHeroSummary {
  const primaryValue = getIssueMetricQuantityValue(metricKey, points);
  const start = points[0]?.count ?? 0;
  const end = points[points.length - 1]?.count ?? 0;
  const total = sumIssueMetricPoints(points);
  const peak = getPeakPoint(points);
  const average = points.length > 0 ? total / points.length : 0;
  const activeDays = points.filter((point) => point.count > 0).length;
  const isBugMetric = metricKey.startsWith("Bug");

  if (metricKey === "BugTotal" || metricKey === "TaskTotal") {
    const delta = end - start;
    return {
      eyebrow: metricKey === "BugTotal" ? "Backlog Pressure" : "Delivery Load",
      primaryValue: formatCompactCount(primaryValue),
      primaryLabel: metricKey === "BugTotal" ? "bugs alive now" : "tasks alive now",
      change: `${formatSignedDelta(delta)} vs range start`,
      status: delta > 0 ? (metricKey === "BugTotal" ? "Rising backlog" : "Workload expanding") : delta < 0 ? (metricKey === "BugTotal" ? "Backlog easing" : "Workload easing") : "Range stable",
      tone: delta > 0 ? "warning" : delta < 0 ? "positive" : "neutral",
      supporting: buildDashboardStatItems([
        { label: "Peak", value: peak?.count ?? 0 },
        { label: "Avg/day", value: formatAverage(average) },
        { label: "Peak day", value: formatShortDate(peak?.date) },
      ]),
    };
  }

  const completionLabel = metricKey.endsWith("Closed")
    ? (isBugMetric ? "bugs closed in range" : "tasks closed in range")
    : (isBugMetric ? "bugs opened in range" : "tasks opened in range");
  const intakeEyebrow = metricKey.endsWith("Closed")
    ? (isBugMetric ? "Bug Resolution" : "Task Throughput")
    : (isBugMetric ? "Bug Intake" : "Task Intake");
  const spiky = peak ? peak.count >= Math.max(3, average * 2) : false;

  return {
    eyebrow: intakeEyebrow,
    primaryValue: formatCompactCount(primaryValue),
    primaryLabel: completionLabel,
    change: `${formatAverage(average)}/day average`,
    status: primaryValue === 0
      ? metricKey.endsWith("Closed")
        ? "No recent closures"
        : "Quiet intake"
      : spiky
        ? metricKey.endsWith("Closed")
          ? "Burst completion window"
          : "Spiky inflow"
        : metricKey.endsWith("Closed")
          ? "Healthy completion pace"
          : "Steady inflow",
    tone: metricKey.endsWith("Closed")
      ? primaryValue === 0 ? "neutral" : "positive"
      : spiky ? "warning" : "neutral",
    supporting: buildDashboardStatItems([
      { label: "Peak", value: peak?.count ?? 0 },
      { label: "Peak day", value: formatShortDate(peak?.date) },
      { label: "Active days", value: activeDays },
    ]),
  };
}

export function buildDashboardHeroSummary(input: {
  chartType: string;
  issueType: string;
  issueCounts?: DashboardIssueCountsDto;
  velocity?: VelocityDataPoint[];
  issueMetricKey?: IssueMetricKey;
    issueMetricSeries?: IssueMetricPointDto[];
    issueListTotal?: number;
    commitProgress?: CommitProgressDataPoint[];
    dashboardName?: string;
    dashboardType?: string;
}): DashboardHeroSummary | null {
  if (
    typeof input.dashboardName === "string"
    && typeof input.dashboardType === "string"
    && !shouldShowDashboardHeroSummary(input.dashboardName, input.dashboardType, input.chartType)
  ) {
    return null;
  }

  const issueCounts = input.issueCounts ?? { total: 0, open: 0, closed: 0, pullRequests: 0 };
  const normalizedChartType = input.chartType.trim().toLowerCase();

  if (normalizedChartType === "issuemetric") {
    return buildIssueMetricHeroSummary(input.issueMetricKey ?? "BugTotal", input.issueMetricSeries ?? []);
  }

  if (isIssueTimeSeriesChart(input.chartType)) {
    const summary = buildIssueTimeSeriesSummary(input.velocity ?? []);
    const ratio = formatRatioPercent(summary.closed, Math.max(summary.opened, 1));
    const netFlow = summary.closed - summary.opened;
    const peakCloseWeek = (input.velocity ?? []).reduce<VelocityDataPoint | null>((peak, point) => {
      if (!peak || point.issuesClosed > peak.issuesClosed) {
        return point;
      }

      return peak;
    }, null);

    return {
      eyebrow: "Closure Efficiency",
      primaryValue: formatCompactCount(summary.closed),
      primaryLabel: "issues closed across range",
      change: `${ratio} close/open ratio`,
      status: summary.closed > summary.opened ? "Healthy closure pace" : summary.closed === summary.opened ? "Balanced flow" : "Intake outpacing closure",
      tone: summary.closed > summary.opened ? "positive" : summary.closed === summary.opened ? "neutral" : "warning",
      supporting: buildDashboardStatItems([
        { label: "Opened", value: summary.opened },
        { label: "Net flow", value: formatSignedDelta(netFlow) },
        { label: "Peak close week", value: formatShortDate(peakCloseWeek?.date) },
      ]),
    };
  }

  if (normalizedChartType === "commitsprogress" || normalizedChartType === "linesaddedprogress") {
    const commitProgress = input.commitProgress ?? [];
    const total = commitProgress.reduce((sum, point) => sum + (normalizedChartType === "commitsprogress" ? point.commits : point.linesAdded), 0);
    const activeDays = commitProgress.filter((point) => (normalizedChartType === "commitsprogress" ? point.commits : point.linesAdded) > 0).length;
    return {
      eyebrow: normalizedChartType === "commitsprogress" ? "Commit Cadence" : "Change Volume",
      primaryValue: formatCompactCount(total),
      primaryLabel: normalizedChartType === "commitsprogress" ? "commits in range" : "lines added in range",
      change: `${activeDays} active day${activeDays === 1 ? "" : "s"}`,
      status: total > 0 ? "Delivery activity visible" : "Quiet code movement",
      tone: total > 0 ? "positive" : "neutral",
      supporting: buildDashboardStatItems([
        { label: "Active days", value: activeDays },
        { label: "Daily avg", value: formatAverage(commitProgress.length ? total / commitProgress.length : 0) },
        { label: "Scope", value: normalizedChartType === "commitsprogress" ? "Commits" : "Lines" },
      ]),
    };
  }

  if (normalizedChartType === "issues") {
    const matchingIssues = input.issueListTotal ?? issueCounts.total;
    return {
      eyebrow: "Work Queue",
      primaryValue: formatCompactCount(matchingIssues),
      primaryLabel: input.issueType === "PullRequest" ? "pull requests in scope" : "matching issues in view",
      change: `${formatRatioPercent(issueCounts.open, Math.max(issueCounts.total, 1))} still open`,
      status: matchingIssues > 0 ? "Review-ready queue" : "No matching work items",
      tone: matchingIssues > 0 ? "neutral" : "positive",
      supporting: buildDashboardStatItems([
        { label: "Open", value: issueCounts.open },
        { label: "Closed", value: issueCounts.closed },
        { label: "Total", value: matchingIssues },
      ]),
    };
  }

  const total = input.issueType === "PullRequest" ? issueCounts.pullRequests : issueCounts.total;
  const resolutionRate = formatRatioPercent(issueCounts.closed, Math.max(issueCounts.total, 1));
  return {
    eyebrow: input.issueType === "PullRequest" ? "Review Pulse" : "Issue Mix",
    primaryValue: formatCompactCount(total),
    primaryLabel: input.issueType === "PullRequest" ? "pull requests in scope" : "issues in scope",
    change: `${resolutionRate} already closed`,
    status: issueCounts.open > issueCounts.closed ? "Backlog heavier than closure" : issueCounts.closed > issueCounts.open ? "Mostly resolved mix" : "Balanced open/closed mix",
    tone: issueCounts.open > issueCounts.closed ? "warning" : issueCounts.closed > issueCounts.open ? "positive" : "neutral",
    supporting: buildDashboardStatItems([
      { label: "Open", value: issueCounts.open },
      { label: "Closed", value: issueCounts.closed },
      { label: "Pull requests", value: issueCounts.pullRequests },
    ]),
  };
}

export function buildIssueMetricsExecutiveCards(seriesByKey: Partial<Record<IssueMetricKey, IssueMetricPointDto[]>>): ExecutiveMetricCard[] {
  const bugTotalSeries = seriesByKey.BugTotal ?? [];
  const bugOpenedSeries = seriesByKey.BugOpened ?? [];
  const bugClosedSeries = seriesByKey.BugClosed ?? [];
  const taskOpenedSeries = seriesByKey.TaskOpened ?? [];
  const taskClosedSeries = seriesByKey.TaskClosed ?? [];
  const bugsAliveNow = getIssueMetricQuantityValue("BugTotal", bugTotalSeries);
  const bugIntake = getIssueMetricQuantityValue("BugOpened", bugOpenedSeries);
  const bugResolution = getIssueMetricQuantityValue("BugClosed", bugClosedSeries);
  const taskIntake = getIssueMetricQuantityValue("TaskOpened", taskOpenedSeries);
  const taskThroughput = getIssueMetricQuantityValue("TaskClosed", taskClosedSeries);
  const totalOpened = bugIntake + taskIntake;
  const totalClosed = bugResolution + taskThroughput;
  const closureEfficiency = formatRatioPercent(totalClosed, Math.max(totalOpened, 1));
  const bugBacklogDelta = (bugTotalSeries[bugTotalSeries.length - 1]?.count ?? 0) - (bugTotalSeries[0]?.count ?? 0);
  const flowStatus = totalClosed > totalOpened ? "Closure outpacing intake" : totalClosed === totalOpened ? "Flow balanced" : "Intake outpacing closure";

  return [
    {
      label: "Bugs alive now",
      value: formatCompactCount(bugsAliveNow),
      detail: `${formatSignedDelta(bugBacklogDelta)} vs range start`,
      tone: bugBacklogDelta > 0 ? "warning" : bugBacklogDelta < 0 ? "positive" : "neutral",
    },
    {
      label: "Bug intake",
      value: formatCompactCount(bugIntake),
      detail: `${formatAverage(bugOpenedSeries.length ? bugIntake / bugOpenedSeries.length : 0)}/day average`,
      tone: bugIntake > bugResolution ? "warning" : "neutral",
    },
    {
      label: "Bug resolution",
      value: formatCompactCount(bugResolution),
      detail: `${formatRatioPercent(bugResolution, Math.max(bugIntake, 1))} of bug intake`,
      tone: bugResolution >= bugIntake ? "positive" : "neutral",
    },
    {
      label: "Task intake",
      value: formatCompactCount(taskIntake),
      detail: `${formatAverage(taskOpenedSeries.length ? taskIntake / taskOpenedSeries.length : 0)}/day average`,
      tone: "neutral",
    },
    {
      label: "Task throughput",
      value: formatCompactCount(taskThroughput),
      detail: `${formatRatioPercent(taskThroughput, Math.max(taskIntake, 1))} of task intake`,
      tone: taskThroughput >= taskIntake ? "positive" : "neutral",
    },
    {
      label: "Closure efficiency",
      value: closureEfficiency,
      detail: flowStatus,
      tone: totalClosed > totalOpened ? "positive" : totalClosed < totalOpened ? "warning" : "neutral",
    },
  ];
}

export function shouldShowDashboardHeroSummary(name: string, dashboardType: string, chartType: string) {
  if (dashboardType.trim().toLowerCase() === "quantity") {
    return false;
  }

  if (chartType.trim().toLowerCase() !== "issuemetric" && chartType.trim().toLowerCase() !== "velocity") {
    return false;
  }

  return focusedHeroDashboardNames.has(name.trim().toLowerCase());
}

export function clampTileLayout(tile?: Partial<DashboardTileLayout> | null) {
  return {
    w: Math.max(3, Math.min(12, tile?.w ?? 3)),
    h: Math.max(2, Math.min(6, tile?.h ?? 4)),
  };
}

function isRangePreset(value: string): value is DashboardRangePreset {
  return ["last_month", "last_2_months", "last_6_weeks", "last_4_weeks", "last_2_weeks", "custom"].includes(value);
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
