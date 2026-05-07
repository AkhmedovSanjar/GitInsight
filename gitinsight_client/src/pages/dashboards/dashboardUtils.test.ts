import { describe, expect, it } from "vitest";
import {
  buildDashboardHeroSummary,
  buildIssueTimeSeriesSummary,
  buildIssueMetricHeroSummary,
  buildDashboardStatItems,
  buildDashboardTitle,
  clampTileLayout,
  getDashboardTileHeight,
  getIssueListScrollClasses,
  getIssueMetricDisplayModeOption,
  getIssueMetricKeyOption,
  getIssueMetricQuantityValue,
  getInitialSelection,
  getIssueTypeOption,
  getScopedItems,
  shouldShowDashboardHeroSummary,
  getVisibleDashboardControls,
  isIssueTimeSeriesChart,
  mergeVisibleDashboardOrder,
  normalizeDashboardLayouts,
  normalizeDashboardRanges,
  packDashboardLayouts,
} from "./dashboardUtils";

describe("dashboardUtils", () => {
  const repositories = [
    { id: "repo-1", name: "alpha" },
    { id: "repo-2", name: "beta" },
    { id: "repo-3", name: "gamma" },
  ];

  it("limits create mode scope to configured defaults", () => {
    expect(getScopedItems(repositories, ["repo-1", "repo-3"], "create")).toEqual([
      repositories[0],
      repositories[2],
    ]);
  });

  it("keeps existing edit selections even when outside the configured defaults", () => {
    expect(getScopedItems(repositories, ["repo-1"], "edit", ["repo-2"])).toEqual([
      repositories[0],
      repositories[1],
    ]);
  });

  it("returns all items when no defaults are configured", () => {
    expect(getScopedItems(repositories, [], "create")).toEqual(repositories);
  });

  it("initially selects every visible scoped item", () => {
    expect(getInitialSelection([repositories[0], repositories[2]])).toEqual(["repo-1", "repo-3"]);
  });

  it("hides issue controls for commit charts and keeps range controls visible", () => {
    expect(getVisibleDashboardControls("LinesAddedProgress")).toEqual({
      issueType: false,
      labelFilterMode: false,
      labels: false,
      range: true,
      contributors: false,
      issueList: false,
    });
  });

  it("shows issue list controls only for issues chart type", () => {
    expect(getVisibleDashboardControls("Issues").issueList).toBe(true);
    expect(getVisibleDashboardControls("Bar").issueList).toBe(false);
  });

  it("uses issue metric controls for issue metric dashboards", () => {
    expect(getVisibleDashboardControls("IssueMetric")).toEqual({
      issueType: false,
      labelFilterMode: true,
      labels: true,
      range: true,
      contributors: false,
      issueList: false,
    });
  });

  it("exposes issue metric option labels", () => {
    expect(getIssueMetricKeyOption("BugTotal").label).toBe("Bugs Alive In Range");
    expect(getIssueMetricDisplayModeOption("List").label).toBe("List");
  });

  it("exposes the expanded dashboard issue types", () => {
    expect(getIssueTypeOption("OpenBug").label).toBe("Open Bugs");
    expect(getIssueTypeOption("ClosedTask").label).toBe("Closed Tasks");
    expect(getIssueTypeOption("PullRequest").label).toBe("Pull Requests");
  });

  it("adds a count to issue list titles only", () => {
    expect(buildDashboardTitle("Open Bugs", "Issues", 12)).toBe("Open Bugs (12)");
    expect(buildDashboardTitle("Open Bugs", "Bar", 12)).toBe("Open Bugs");
  });

  it("builds compact dashboard stat items as string values", () => {
    expect(buildDashboardStatItems([
      { label: "Repositories", value: 6 },
      { label: "Selection", value: "Open" },
    ])).toEqual([
      { label: "Repositories", value: "6" },
      { label: "Selection", value: "Open" },
    ]);
  });

  it("identifies issue time-series dashboard charts", () => {
    expect(isIssueTimeSeriesChart("Line")).toBe(true);
    expect(isIssueTimeSeriesChart("Velocity")).toBe(true);
    expect(isIssueTimeSeriesChart("Issues")).toBe(false);
  });

  it("builds opened and closed totals for issue time-series dashboards", () => {
    expect(buildIssueTimeSeriesSummary([
      { date: "2026-02-19", issuesOpened: 4, issuesClosed: 2 },
      { date: "2026-02-26", issuesOpened: 1, issuesClosed: 5 },
    ])).toEqual({
      opened: 5,
      closed: 7,
      openedLabel: "Opened",
      closedLabel: "Closed",
    });
  });

  it("turns bug backlog series into a stronger operational hero summary", () => {
    expect(buildIssueMetricHeroSummary("BugTotal", [
      { date: "2026-05-01", count: 24 },
      { date: "2026-05-02", count: 24 },
      { date: "2026-05-03", count: 31 },
      { date: "2026-05-04", count: 29 },
    ])).toMatchObject({
      eyebrow: "Backlog Pressure",
      primaryValue: "29",
      primaryLabel: "bugs alive now",
      change: "+5 vs range start",
      status: "Rising backlog",
    });
  });

  it("does not show generic hero summaries for non-focused charts", () => {
    expect(shouldShowDashboardHeroSummary("Tasks", "Overview", "Bar")).toBe(false);
    expect(shouldShowDashboardHeroSummary("Open Bugs", "Quantity", "IssueMetric")).toBe(false);
  });

  it("shows hero summaries only for the six focused issue metrics dashboards", () => {
    expect(shouldShowDashboardHeroSummary("Backlog Pressure", "Metrics", "IssueMetric")).toBe(true);
    expect(shouldShowDashboardHeroSummary("Bug Intake", "Metrics", "IssueMetric")).toBe(true);
    expect(shouldShowDashboardHeroSummary("Task Intake", "Metrics", "IssueMetric")).toBe(true);
    expect(shouldShowDashboardHeroSummary("Bug Resolution", "Metrics", "IssueMetric")).toBe(true);
    expect(shouldShowDashboardHeroSummary("Closure Efficiency", "Delivery", "Velocity")).toBe(true);
    expect(shouldShowDashboardHeroSummary("Task Throughput", "Metrics", "IssueMetric")).toBe(true);
  });

  it("summarizes throughput charts with delivery-facing numbers", () => {
    expect(
      buildDashboardHeroSummary({
        dashboardName: "Closure Efficiency",
        dashboardType: "Delivery",
        chartType: "Velocity",
        issueType: "All",
        velocity: [
          { date: "2026-04-01", issuesOpened: 4, issuesClosed: 5 },
          { date: "2026-04-08", issuesOpened: 5, issuesClosed: 7 },
        ],
        issueCounts: { total: 18, open: 8, closed: 10, pullRequests: 0 },
      }),
    ).toMatchObject({
      eyebrow: "Closure Efficiency",
      primaryValue: "12",
      primaryLabel: "issues closed across range",
      change: "133% close/open ratio",
      status: "Healthy closure pace",
    });
  });

  it("calculates quantity values from issue metric series using metric semantics", () => {
    expect(getIssueMetricQuantityValue("BugTotal", [
      { date: "2026-05-01", count: 24 },
      { date: "2026-05-04", count: 29 },
    ])).toBe(29);

    expect(getIssueMetricQuantityValue("BugClosed", [
      { date: "2026-05-01", count: 0 },
      { date: "2026-05-02", count: 2 },
      { date: "2026-05-03", count: 1 },
    ])).toBe(3);
  });

  it("clamps dashboard tile width and height within supported bounds", () => {
    expect(clampTileLayout({ w: 2, h: 1 })).toEqual({ w: 3, h: 2 });
    expect(clampTileLayout({ w: 2, h: 8 })).toEqual({ w: 3, h: 6 });
    expect(clampTileLayout({ w: 10, h: 4 })).toEqual({ w: 10, h: 4 });
    expect(clampTileLayout(undefined)).toEqual({ w: 3, h: 4 });
  });

  it("normalizes dashboard ranges without overwriting saved values", () => {
    expect(
      normalizeDashboardRanges(
        ["dash-1", "dash-2"],
        { "dash-1": { from: "2026-01-01", to: "2026-01-31", preset: "last_month" } },
        { from: "2025-03-19", to: "2026-03-19", preset: "last_2_months" },
      ),
    ).toEqual({
      "dash-1": { from: "2026-01-01", to: "2026-01-31", preset: "last_month" },
      "dash-2": { from: "2025-03-19", to: "2026-03-19", preset: "last_2_months" },
    });
  });

  it("migrates old free-placement layouts into saved size-only layouts", () => {
    expect(
      normalizeDashboardLayouts(
        ["dash-1", "dash-2"],
        { "dash-1": { x: 8, y: 5, w: 6, h: 4 }, "dash-2": { w: 6, h: 4 } },
      ),
    ).toEqual({
      "dash-1": { w: 6, h: 4 },
      "dash-2": { w: 6, h: 4 },
    });
  });

  it("packs ordered dashboards into a compact grid without gaps above later items", () => {
    expect(
      packDashboardLayouts(
        ["dash-1", "dash-2", "dash-3", "dash-4"],
        {
          "dash-1": { w: 3, h: 4 },
          "dash-2": { w: 3, h: 4 },
          "dash-3": { w: 3, h: 4 },
          "dash-4": { w: 3, h: 4 },
        },
      ),
    ).toEqual({
      "dash-1": { x: 0, y: 0, w: 3, h: 4 },
      "dash-2": { x: 3, y: 0, w: 3, h: 4 },
      "dash-3": { x: 6, y: 0, w: 3, h: 4 },
      "dash-4": { x: 9, y: 0, w: 3, h: 4 },
    });
  });

  it("merges reordered visible dashboards back into the full saved board order", () => {
    expect(
      mergeVisibleDashboardOrder(
        ["dash-1", "dash-2", "dash-3", "dash-4"],
        ["dash-2", "dash-4"],
        ["dash-4", "dash-2"],
      ),
    ).toEqual(["dash-1", "dash-4", "dash-3", "dash-2"]);
  });

  it("exposes internal scroll classes for issue-list dashboards", () => {
    const classes = getIssueListScrollClasses();
    expect(classes.panel).toContain("min-h-0");
    expect(classes.list).toContain("overflow-y-auto");
    expect(classes.list).toContain("flex-1");
  });

  it("converts density and tile height into a stable dashboard pixel height", () => {
    expect(getDashboardTileHeight("compact", 2)).toBe(252);
    expect(getDashboardTileHeight("comfortable", 4)).toBe(632);
    expect(getDashboardTileHeight("compact", 3)).toBe(386);
  });
});
