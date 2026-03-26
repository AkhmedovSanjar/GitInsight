import type { ReactNode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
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
  useDashboard: () => ({
    data: null,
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
      "gitinsight.dashboardLayout.v2.bugs",
      JSON.stringify({
        "dash-1": {
          w: 8,
          h: 5,
        },
      }),
    );

    renderDashboards("/dashboards/bugs");

    await waitFor(() => {
      expect(screen.getByDisplayValue("2025-01-01")).toBeInTheDocument();
    });

    expect(screen.getByDisplayValue("2025-02-01")).toBeInTheDocument();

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
});
