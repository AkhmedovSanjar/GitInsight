import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

vi.mock("@/components/layout/AppShell", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/store/useAuthStore", () => ({
  useAuthStore: (selector: (state: { accessToken: string | null; isPlatformAdmin: boolean }) => unknown) =>
    selector({ accessToken: "token", isPlatformAdmin: false }),
}));

vi.mock("./pages/Delivery", () => ({ default: () => <div>Delivery page</div> }));
vi.mock("./pages/Cycles", () => ({ default: () => <div>Cycles page</div> }));
vi.mock("./pages/Teams", () => ({ default: () => <div>Teams page</div> }));
vi.mock("./pages/Repositories", () => ({ default: () => <div>Repositories page</div> }));
vi.mock("./pages/Projects", () => ({ default: () => <div>Projects page</div> }));
vi.mock("./pages/Issues", () => ({ default: () => <div>Issues page</div> }));
vi.mock("./pages/SyncJobs", () => ({ default: () => <div>Sync page</div> }));
vi.mock("./pages/Settings", () => ({ default: () => <div>Settings page</div> }));
vi.mock("./pages/NotFound", () => ({ default: () => <div>Not found page</div> }));
vi.mock("./pages/Login", () => ({ default: () => <div>Login page</div> }));
vi.mock("./pages/AdminPendingUsers", () => ({ default: () => <div>Admin page</div> }));
vi.mock("./pages/Index", () => ({ default: () => <div>Overview page</div> }));
vi.mock("./pages/Dashboards", () => ({ default: () => <div>Dashboards page</div> }));

describe("App routes", () => {
  beforeEach(() => {
    window.history.pushState({}, "", "/");
  });

  it("renders Delivery at the root route", async () => {
    render(<App />);

    expect(await screen.findByText("Delivery page")).toBeInTheDocument();
    expect(screen.queryByText("Overview page")).not.toBeInTheDocument();
  });
});
