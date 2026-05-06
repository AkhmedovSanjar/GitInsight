import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AppSidebar from "./AppSidebar";

vi.mock("@/hooks/useGitInsight", () => ({
  useSubDashboards: () => ({
    isLoading: false,
    data: [
      { id: "general", name: "General", sortOrder: 0, isSystemDefault: true, createdAt: "2026-05-01T00:00:00Z", updatedAt: "2026-05-01T00:00:00Z" },
      { id: "issue-metrics", name: "Issue Metrics", sortOrder: 1, isSystemDefault: false, createdAt: "2026-05-01T00:00:00Z", updatedAt: "2026-05-01T00:00:00Z" },
    ],
  }),
  useCreateSubDashboard: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useUpdateSubDashboard: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));

vi.mock("@/store/useAppConfigStore", () => ({
  useAppConfigStore: (selector: (state: { tenantId: string }) => string) => selector({ tenantId: "tenant-1234" }),
}));

vi.mock("@/store/useAuthStore", () => ({
  useAuthStore: (selector: (state: { isPlatformAdmin: boolean }) => boolean) => selector({ isPlatformAdmin: false }),
}));

describe("AppSidebar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders dashboards navigation with the seeded issue metrics workspace", () => {
    render(
      <MemoryRouter initialEntries={["/dashboards/issue-metrics"]}>
        <AppSidebar collapsed={false} onToggle={() => {}} />
      </MemoryRouter>
    );

    expect(screen.getByText("Dashboards")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Issue Metrics/i })).toHaveAttribute("href", "/dashboards/issue-metrics");
    expect(screen.getByTitle("Create subdashboard")).toBeInTheDocument();

    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Delivery" })).toHaveAttribute("href", "/delivery");
    expect(screen.getByRole("link", { name: "Cycles" })).toHaveAttribute("href", "/cycles");
    expect(screen.getByRole("link", { name: "Teams" })).toHaveAttribute("href", "/teams");
    expect(screen.getByRole("link", { name: "Repositories" })).toHaveAttribute("href", "/repositories");
    expect(screen.getByRole("link", { name: "Projects" })).toHaveAttribute("href", "/projects");
    expect(screen.getByRole("link", { name: "Issues" })).toHaveAttribute("href", "/issues");
    expect(screen.getByRole("link", { name: "Sync" })).toHaveAttribute("href", "/sync");
    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/settings");
  });
});
