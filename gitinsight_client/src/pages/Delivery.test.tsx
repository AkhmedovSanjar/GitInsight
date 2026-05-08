import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Delivery from "./Delivery";
import type { DeliveryMetricsQueryParams } from "@/services/api/types";

const { mockUseDeliveryMetrics } = vi.hoisted(() => ({
  mockUseDeliveryMetrics: vi.fn(),
}));

const emptyBuckets = { days7: 0, days14: 0, days28: 0, days42: 0, days56: 0 };
const deliveryMetrics = {
  period: {
    start: "2026-04-01T00:00:00Z",
    end: "2026-04-30T00:00:00Z",
    label: "Current cycle",
    cycleId: null,
  },
  cards: {
    tasksOpen: 0,
    tasksClosed: 0,
    tasksTotal: 0,
    bugsOpen: 0,
    bugsClosed: 0,
    bugsTotal: 0,
  },
  cardBuckets: {
    tasksOpen: emptyBuckets,
    tasksClosed: emptyBuckets,
    tasksTotal: emptyBuckets,
    bugsOpen: emptyBuckets,
    bugsClosed: emptyBuckets,
    bugsTotal: emptyBuckets,
  },
  byRepo: [],
  byTeam: [],
  byLabel: [],
  trend: [],
  aging: { ...emptyBuckets, totalOpen: 0 },
};

vi.mock("@/store/useAppConfigStore", () => ({
  useAppConfigStore: (selector: (state: { defaultRepositoryIds: string[] }) => unknown) =>
    selector({ defaultRepositoryIds: ["repo-2"] }),
}));

vi.mock("@/hooks/useGitInsight", () => ({
  useCycles: () => ({ data: [], isLoading: false, isError: false }),
  useRepositories: () => ({
    data: [
      { id: "repo-1", fullName: "benevia/core" },
      { id: "repo-2", fullName: "benevia/erp" },
    ],
    isLoading: false,
    isError: false,
  }),
  useDeliveryMetrics: (params: DeliveryMetricsQueryParams) => {
    mockUseDeliveryMetrics(params);
    return {
      data: deliveryMetrics,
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
    CartesianGrid: Mock,
    ResponsiveContainer: Mock,
    Tooltip: Mock,
    XAxis: Mock,
    YAxis: Mock,
  };
});

function renderDelivery(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/delivery" element={<Delivery />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Delivery page repository scope", () => {
  beforeEach(() => {
    mockUseDeliveryMetrics.mockClear();
  });

  it("uses Settings default repositories when the URL has no explicit repo filter", () => {
    renderDelivery("/delivery");

    expect(mockUseDeliveryMetrics).toHaveBeenLastCalledWith(expect.objectContaining({ repos: ["repo-2"] }));
  });

  it("lets explicit URL repo filters override Settings default repositories", () => {
    renderDelivery("/delivery?repos=repo-1");

    expect(mockUseDeliveryMetrics).toHaveBeenLastCalledWith(expect.objectContaining({ repos: ["repo-1"] }));
  });
});
