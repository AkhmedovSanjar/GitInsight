import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CycleInsights from "./CycleInsights";
import type { CycleInsightsQueryParams } from "@/services/api/types";

const { mockUseCycleInsights } = vi.hoisted(() => ({
  mockUseCycleInsights: vi.fn(),
}));

const cycleInsights = {
  cycle: {
    id: "cycle-1",
    name: "Pitch 26-2",
    cycleKey: "pitch-26-2",
    featureStartUtc: "2026-03-30T00:00:00Z",
    featureEndUtc: "2026-05-08T00:00:00Z",
    cooldownEndUtc: "2026-05-22T00:00:00Z",
  },
  burnup: { days: [], cooldownStartDayIndex: 0 },
  bugsIncoming: [],
  bugTrend: [],
  flow: [],
  ratio: [],
  byRepoFeature: [],
  byRepoCooldown: [],
  byRepo: [],
  type: { tasksTotal: 0, bugsTotal: 0, openAtEndTasks: 0, openAtEndBugs: 0 },
  asOfUtc: "2026-05-07T00:00:00Z",
};

vi.mock("@/store/useAppConfigStore", () => ({
  useAppConfigStore: (selector: (state: { defaultRepositoryIds: string[] }) => unknown) =>
    selector({ defaultRepositoryIds: ["repo-2"] }),
}));

vi.mock("@/hooks/useGitInsight", () => ({
  useCycles: () => ({
    data: [{ id: "cycle-1", name: "Pitch 26-2" }],
    isLoading: false,
    isError: false,
  }),
  useCurrentCycle: () => ({
    data: { id: "cycle-1" },
    isLoading: false,
    isError: false,
  }),
  useRepositories: () => ({
    data: [
      { id: "repo-1", fullName: "benevia/core" },
      { id: "repo-2", fullName: "benevia/erp" },
    ],
    isLoading: false,
    isError: false,
  }),
  useCycleInsights: (params: CycleInsightsQueryParams) => {
    mockUseCycleInsights(params);
    return {
      data: cycleInsights,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };
  },
}));

vi.mock("recharts", async () => {
  const React = await import("react");
  const Mock = ({ children }: { children?: React.ReactNode }) => React.createElement("div", null, children);
  return {
    Area: Mock,
    AreaChart: Mock,
    Bar: Mock,
    BarChart: Mock,
    CartesianGrid: Mock,
    Cell: Mock,
    ComposedChart: Mock,
    Legend: Mock,
    Line: Mock,
    LineChart: Mock,
    Pie: Mock,
    PieChart: Mock,
    ReferenceArea: Mock,
    ResponsiveContainer: Mock,
    Tooltip: Mock,
    XAxis: Mock,
    YAxis: Mock,
  };
});

function renderCycleInsights(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/cycle-insights" element={<CycleInsights />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Cycle Insights repository scope", () => {
  beforeEach(() => {
    mockUseCycleInsights.mockClear();
  });

  it("uses Settings default repositories when the URL has no explicit repo filter", () => {
    renderCycleInsights("/cycle-insights?cycleId=cycle-1");

    expect(mockUseCycleInsights).toHaveBeenLastCalledWith(expect.objectContaining({ repos: ["repo-2"] }));
  });

  it("lets explicit URL repo filters override Settings default repositories", () => {
    renderCycleInsights("/cycle-insights?cycleId=cycle-1&repos=repo-1");

    expect(mockUseCycleInsights).toHaveBeenLastCalledWith(expect.objectContaining({ repos: ["repo-1"] }));
  });
});
