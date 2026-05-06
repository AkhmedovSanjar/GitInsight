import { describe, expect, it } from "vitest";
import { getPreferredSubDashboard } from "./App";

describe("getPreferredSubDashboard", () => {
  const subDashboards = [
    { id: "general", name: "General", isSystemDefault: true },
    { id: "issue-metrics", name: "Issue Metrics", isSystemDefault: false },
    { id: "issues", name: "Issues", isSystemDefault: false },
  ];

  it("prefers the seeded issue metrics workspace when there is no last visited workspace", () => {
    expect(getPreferredSubDashboard(subDashboards, null)?.id).toBe("issue-metrics");
  });

  it("keeps using an existing last visited workspace when present", () => {
    expect(getPreferredSubDashboard(subDashboards, "issues")?.id).toBe("issues");
  });
});
