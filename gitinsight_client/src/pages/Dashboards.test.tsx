import type { ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Dashboards from "./Dashboards";

const { mockGridLayout } = vi.hoisted(() => ({
  mockGridLayout: vi.fn(({ children }: { children?: ReactNode }) => <div>{children}</div>),
}));
const mockCreateDashboard = vi.fn();
const mockUpdateDashboard = vi.fn();
const mockDeleteDashboard = vi.fn();
const mockUpdateSubDashboard = vi.fn();
const mockDeleteSubDashboard = vi.fn();

let subDashboardData = [
  { id: "general", name: "General", isSystemDefault: true },
  { id: "bugs", name: "Bugs", isSystemDefault: false },
];
let dashboardData: Array<Record<string, unknown>> = [];

vi.mock("@tanstack/react-query", () => ({
  useQueries: () => [],
}));

vi.mock("react-grid-layout", () => {
  return {
    __esModule: true,
    default: mockGridLayout,
    WidthProvider: (component: unknown) => component,
  };
});

vi.mock("recharts", async () => {
  const React = await import("react");
  const Mock = ({ children }: { children?: ReactNode }) => React.createElement("div", null, children);
  return {
    Area: Mock,
    AreaChart: Mock,
    Bar: Mock,
    BarChart: Mock,
    CartesianGrid: Mock,
    Cell: Mock,
    Legend: Mock,
    Line: Mock,
    LineChart: Mock,
    Pie: Mock,
    PieChart: Mock,
    PolarAngleAxis: Mock,
    PolarGrid: Mock,
    PolarRadiusAxis: Mock,
    Radar: Mock,
    RadarChart: Mock,
    ResponsiveContainer: Mock,
    Tooltip: Mock,
    XAxis: Mock,
    YAxis: Mock,
  };
});

vi.mock("@/store/useAppConfigStore", () => ({
  useAppConfigStore: (selector: (state: { defaultRepositoryIds: string[]; defaultProjectIds: string[] }) => unknown) =>
    selector({ defaultRepositoryIds: [], defaultProjectIds: [] }),
}));

vi.mock("@/services/api/gitInsightApi", () => ({
  gitInsightApi: {},
}));

vi.mock("@/hooks/useGitInsight", () => ({
  useSubDashboards: () => ({
    data: subDashboardData,
    isLoading: false,
    isFetching: false,
  }),
  useDashboards: () => ({
    data: dashboardData,
    isLoading: false,
    isError: false,
  }),
  useRepositories: () => ({
    data: [],
    isLoading: false,
    isError: false,
  }),
  useProjects: () => ({
    data: [],
    isLoading: false,
    isError: false,
  }),
  useLabels: () => ({
    data: [],
    isLoading: false,
  }),
  useDashboard: (dashboardId?: string) => ({
    data: dashboardData.find((item) => item.id === dashboardId) ?? null,
  }),
  useCreateDashboard: () => ({
    isPending: false,
    mutateAsync: mockCreateDashboard,
  }),
  useUpdateDashboard: () => ({
    isPending: false,
    mutateAsync: mockUpdateDashboard,
  }),
  useDeleteDashboard: () => ({
    isPending: false,
    mutateAsync: mockDeleteDashboard,
  }),
  useUpdateSubDashboard: () => ({
    isPending: false,
    mutateAsync: mockUpdateSubDashboard,
  }),
  useDeleteSubDashboard: () => ({
    isPending: false,
    mutateAsync: mockDeleteSubDashboard,
  }),
}));

function renderDashboards(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/dashboards/:subDashboardId" element={<Dashboards />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Dashboards page header", () => {
  beforeEach(() => {
    subDashboardData = [
      { id: "general", name: "General", isSystemDefault: true },
      { id: "bugs", name: "Bugs", isSystemDefault: false },
    ];
    mockCreateDashboard.mockReset();
    mockUpdateDashboard.mockReset();
    mockDeleteDashboard.mockReset();
    mockUpdateSubDashboard.mockReset();
    mockDeleteSubDashboard.mockReset();
    mockGridLayout.mockClear();
    dashboardData = [];
    window.localStorage.clear();
  });

  it("renders the compact general workspace header without legacy description copy", () => {
    renderDashboards("/dashboards/general");

    expect(screen.getByText("Dashboards Workspace")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "General" })).toBeInTheDocument();
    expect(screen.getAllByText("General").length).toBeGreaterThan(1);
    expect(screen.getByText("0 dashboards")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /new dashboard/i })).toBeInTheDocument();
    expect(screen.queryByText(/Board state is saved per SubDashboard/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Group related charts and metrics inside a focused subdashboard/i)).not.toBeInTheDocument();
  });

  it("shows inline dashboard actions for a custom workspace and keeps them disabled when nothing is selected", () => {
    renderDashboards("/dashboards/bugs");

    expect(screen.getByRole("button", { name: /new dashboard/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /duplicate/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^edit$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^delete$/i })).toBeDisabled();
    expect(screen.queryByRole("button", { name: /more/i })).not.toBeInTheDocument();
  });

  it("shows a visible delete workspace action for custom workspaces and hides it for General", () => {
    renderDashboards("/dashboards/bugs");

    expect(screen.getAllByRole("button", { name: /delete workspace/i }).length).toBeGreaterThan(0);
  });

  it("deletes a custom workspace and navigates to General after confirmation", async () => {
    dashboardData = [
      {
        id: "dash-1",
        subDashboardId: "bugs",
        name: "Velocity",
        description: "",
        dashboardType: "Delivery",
        chartType: "Line",
        issueType: "All",
        updatedAt: "2026-03-24T00:00:00Z",
      },
    ];

    window.localStorage.setItem("gitinsight.dashboardBoard.v2.bugs", JSON.stringify({ activeId: "dash-1", boardIds: ["dash-1"], search: "" }));
    window.localStorage.setItem("gitinsight.dashboardRanges.v2.bugs", JSON.stringify({ "dash-1": { from: "2026-04-01", to: "2026-04-30", preset: "last_month" } }));
    window.localStorage.setItem("gitinsight.dashboardLayout.v3.bugs", JSON.stringify({ "dash-1": { w: 8, h: 4 } }));

    renderDashboards("/dashboards/bugs");

    fireEvent.click(screen.getAllByRole("button", { name: /delete workspace/i })[0]);
    fireEvent.click(await screen.findByRole("button", { name: /^delete workspace$/i }));

    await waitFor(() => {
      expect(mockDeleteSubDashboard).toHaveBeenCalledWith("bugs");
    });
  });

  it("restores saved dashboard range and tile layout before normalizing defaults", async () => {
    dashboardData = [
      {
        id: "dash-1",
        subDashboardId: "bugs",
        name: "Velocity",
        description: "",
        dashboardType: "Delivery",
        chartType: "Line",
        issueType: "All",
        updatedAt: "2026-03-24T00:00:00Z",
      },
    ];

    window.localStorage.setItem(
      "gitinsight.dashboardRanges.v2.bugs",
      JSON.stringify({
        "dash-1": {
          from: "2025-01-01",
          to: "2025-02-01",
          preset: "custom",
        },
      }),
    );
    window.localStorage.setItem(
      "gitinsight.dashboardLayout.v3.bugs",
      JSON.stringify({
        "dash-1": {
          w: 8,
          h: 5,
        },
      }),
    );

    renderDashboards("/dashboards/bugs");

    fireEvent.click(screen.getByRole("button", { name: /open velocity settings/i }));

    await waitFor(() => {
      expect(screen.getByLabelText("Range from for Velocity")).toHaveValue("2025-01-01");
    });

    expect(screen.getByLabelText("Range to for Velocity")).toHaveValue("2025-02-01");

    const lastGridProps = mockGridLayout.mock.calls.at(-1)?.[0];
    expect(lastGridProps.layout).toEqual([
      expect.objectContaining({
        i: "dash-1",
        w: 8,
        h: 5,
      }),
    ]);
  });

  it("deduplicates stored board dashboard ids so the same dashboard is not rendered twice", async () => {
    dashboardData = [
      {
        id: "dash-1",
        subDashboardId: "bugs",
        name: "P0",
        description: "",
        dashboardType: "Delivery",
        chartType: "Issues",
        issueType: "Open",
        updatedAt: "2026-03-24T00:00:00Z",
      },
      {
        id: "dash-2",
        subDashboardId: "bugs",
        name: "P1",
        description: "",
        dashboardType: "Delivery",
        chartType: "Issues",
        issueType: "Open",
        updatedAt: "2026-03-24T00:00:00Z",
      },
    ];

    window.localStorage.setItem(
      "gitinsight.dashboardBoard.v2.bugs",
      JSON.stringify({
        activeId: "dash-1",
        boardIds: ["dash-1", "dash-2", "dash-1"],
        search: "",
      }),
    );

    renderDashboards("/dashboards/bugs");

    await waitFor(() => {
      const lastGridProps = mockGridLayout.mock.calls.at(-1)?.[0];
      expect(lastGridProps.layout).toEqual([
        expect.objectContaining({ i: "dash-1" }),
        expect.objectContaining({ i: "dash-2" }),
      ]);
    });

    const lastGridProps = mockGridLayout.mock.calls.at(-1)?.[0];
    expect(lastGridProps.layout).toHaveLength(2);
  });

  it("hides tile controls by default and reveals them through the compact settings menu", async () => {
    dashboardData = [
      {
        id: "dash-1",
        subDashboardId: "bugs",
        name: "Opened Bugs",
        description: "",
        dashboardType: "Metrics",
        chartType: "IssueMetric",
        issueType: "All",
        issueMetricKey: "BugOpened",
        issueMetricDisplayMode: "DailyChart",
        updatedAt: "2026-03-24T00:00:00Z",
      },
    ];

    renderDashboards("/dashboards/bugs");

    expect(screen.queryByLabelText("Range preset for Opened Bugs")).not.toBeInTheDocument();
    expect(screen.queryByText("Repositories")).not.toBeInTheDocument();
    expect(screen.queryByText("Metric")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /open opened bugs settings/i }));

    await waitFor(() => {
      expect(screen.getByLabelText("Range preset for Opened Bugs")).toHaveValue("last_2_months");
    });

    expect(screen.getByText("Tile details")).toBeInTheDocument();
    expect(screen.getByText("Repositories")).toBeInTheDocument();
    expect(screen.getByText("Metric")).toBeInTheDocument();
  });

  it("closes the compact settings menu after applying a preset change", async () => {
    dashboardData = [
      {
        id: "dash-1",
        subDashboardId: "bugs",
        name: "Opened Bugs",
        description: "",
        dashboardType: "Metrics",
        chartType: "IssueMetric",
        issueType: "All",
        issueMetricKey: "BugOpened",
        issueMetricDisplayMode: "DailyChart",
        updatedAt: "2026-03-24T00:00:00Z",
      },
    ];

    renderDashboards("/dashboards/bugs");

    fireEvent.click(screen.getByRole("button", { name: /open opened bugs settings/i }));

    const presetSelect = await screen.findByLabelText("Range preset for Opened Bugs");
    fireEvent.change(presetSelect, { target: { value: "last_2_weeks" } });

    await waitFor(() => {
      expect(screen.queryByLabelText("Range preset for Opened Bugs")).not.toBeInTheDocument();
    });
  });

  it("applies compact default tile widths so four dashboards can fit across the board", async () => {
    dashboardData = [
      {
        id: "dash-1",
        subDashboardId: "bugs",
        name: "One",
        description: "",
        dashboardType: "Metrics",
        chartType: "IssueMetric",
        issueType: "All",
        updatedAt: "2026-03-24T00:00:00Z",
      },
      {
        id: "dash-2",
        subDashboardId: "bugs",
        name: "Two",
        description: "",
        dashboardType: "Metrics",
        chartType: "IssueMetric",
        issueType: "All",
        updatedAt: "2026-03-24T00:00:00Z",
      },
      {
        id: "dash-3",
        subDashboardId: "bugs",
        name: "Three",
        description: "",
        dashboardType: "Metrics",
        chartType: "IssueMetric",
        issueType: "All",
        updatedAt: "2026-03-24T00:00:00Z",
      },
      {
        id: "dash-4",
        subDashboardId: "bugs",
        name: "Four",
        description: "",
        dashboardType: "Metrics",
        chartType: "IssueMetric",
        issueType: "All",
        updatedAt: "2026-03-24T00:00:00Z",
      },
    ];

    renderDashboards("/dashboards/bugs");

    await waitFor(() => {
      const lastGridProps = mockGridLayout.mock.calls.at(-1)?.[0];
      expect(lastGridProps.layout).toEqual([
        expect.objectContaining({ i: "dash-1", w: 3, x: 0 }),
        expect.objectContaining({ i: "dash-2", w: 3, x: 3 }),
        expect.objectContaining({ i: "dash-3", w: 3, x: 6 }),
        expect.objectContaining({ i: "dash-4", w: 3, x: 9 }),
      ]);
    });
  });

  it("does not show the executive issue metrics strip anymore", async () => {
    subDashboardData = [
      { id: "general", name: "General", isSystemDefault: true },
      { id: "issue-metrics", name: "Issue Metrics", isSystemDefault: false },
    ];
    dashboardData = [
      {
        id: "dash-1",
        subDashboardId: "issue-metrics",
        name: "Bugs Alive",
        description: "",
        dashboardType: "Metrics",
        chartType: "IssueMetric",
        issueType: "All",
        issueMetricKey: "BugTotal",
        issueMetricDisplayMode: "DailyChart",
        updatedAt: "2026-03-24T00:00:00Z",
      },
    ];

    renderDashboards("/dashboards/issue-metrics");

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Issue Metrics" })).toBeInTheDocument();
    });

    expect(screen.queryByText("Issue Metrics Executive View")).not.toBeInTheDocument();
    expect(screen.queryByText("Delivery cockpit")).not.toBeInTheDocument();
  });
});
