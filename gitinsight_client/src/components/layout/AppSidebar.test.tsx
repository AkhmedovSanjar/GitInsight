import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AppSidebar from "./AppSidebar";

const mockCreateMutateAsync = vi.fn();
const mockUpdateMutateAsync = vi.fn();
const mockUseSubDashboards = vi.fn();
let subDashboardData = [
  { id: "general", name: "General", isSystemDefault: true },
  { id: "bugs", name: "Bugs", isSystemDefault: false },
];

vi.mock("@/hooks/useGitInsight", () => ({
  useSubDashboards: () => mockUseSubDashboards(),
  useCreateSubDashboard: () => ({ isPending: false, mutateAsync: mockCreateMutateAsync }),
  useUpdateSubDashboard: () => ({ mutateAsync: mockUpdateMutateAsync }),
}));

vi.mock("@/store/useAppConfigStore", () => ({
  useAppConfigStore: (selector: (state: { tenantId: string }) => string) => selector({ tenantId: "tenant-1234" }),
}));

vi.mock("@/store/useAuthStore", () => ({
  useAuthStore: (selector: (state: { isPlatformAdmin: boolean }) => boolean) => selector({ isPlatformAdmin: false }),
}));

describe("AppSidebar", () => {
  beforeEach(() => {
    mockCreateMutateAsync.mockReset();
    mockUpdateMutateAsync.mockReset();
    subDashboardData = [
      { id: "general", name: "General", isSystemDefault: true },
      { id: "bugs", name: "Bugs", isSystemDefault: false },
    ];
    mockUseSubDashboards.mockReturnValue({
      isLoading: false,
      data: subDashboardData,
    });
  });

  it("renders subdashboard navigation items", () => {
    render(
      <MemoryRouter initialEntries={["/dashboards/bugs"]}>
        <AppSidebar collapsed={false} onToggle={() => {}} />
      </MemoryRouter>
    );

    expect(screen.getByText("Dashboards")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /general/i })).toHaveAttribute("href", "/dashboards/general");
    expect(screen.getByRole("link", { name: /bugs/i })).toHaveAttribute("href", "/dashboards/bugs");
    expect(screen.queryByText(/custom workspace/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/default workspace/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/create focused groups for charts/i)).not.toBeInTheDocument();
  });

  it("creates a subdashboard and enters inline rename mode", async () => {
    mockCreateMutateAsync.mockImplementation(async () => {
      const created = { id: "new-subdashboard", name: "SubDashboard 1", isSystemDefault: false };
      subDashboardData = [...subDashboardData, created];
      mockUseSubDashboards.mockReturnValue({ isLoading: false, data: subDashboardData });
      return created;
    });
    render(
      <MemoryRouter initialEntries={["/dashboards/general"]}>
        <AppSidebar collapsed={false} onToggle={() => {}} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByTitle("Create subdashboard"));

    await waitFor(() => {
      expect(mockCreateMutateAsync).toHaveBeenCalledWith({ name: "SubDashboard 1" });
    });

    expect(screen.getByDisplayValue("SubDashboard 1")).toBeInTheDocument();
  });
});
