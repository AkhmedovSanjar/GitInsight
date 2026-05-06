import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AppSidebar from "./AppSidebar";

vi.mock("@/hooks/useGitInsight", () => ({
  useSubDashboards: () => ({ isLoading: false, data: [] }),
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

  it("renders the delivery-first navigation without dashboard workspaces", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppSidebar collapsed={false} onToggle={() => {}} />
      </MemoryRouter>
    );

    expect(screen.getByRole("link", { name: "Delivery" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Cycles" })).toHaveAttribute("href", "/cycles");
    expect(screen.getByRole("link", { name: "Teams" })).toHaveAttribute("href", "/teams");
    expect(screen.getByRole("link", { name: "Repositories" })).toHaveAttribute("href", "/repositories");
    expect(screen.getByRole("link", { name: "Projects" })).toHaveAttribute("href", "/projects");
    expect(screen.getByRole("link", { name: "Issues" })).toHaveAttribute("href", "/issues");
    expect(screen.getByRole("link", { name: "Sync" })).toHaveAttribute("href", "/sync");
    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/settings");

    expect(screen.queryByText("Overview")).not.toBeInTheDocument();
    expect(screen.queryByText("Dashboards")).not.toBeInTheDocument();
    expect(screen.queryByTitle("Create subdashboard")).not.toBeInTheDocument();
  });
});
