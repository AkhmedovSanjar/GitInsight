import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import Issues from "./Issues";

const testIssues = [
  {
    id: "issue-1",
    number: 1,
    title: "Bug bash notes",
    state: "open",
    isPullRequest: false,
    authorLogin: "ana",
    updatedAt: "2026-04-20T00:00:00Z",
    labels: ["documentation"],
    issueType: "task",
    url: null,
  },
  {
    id: "issue-2",
    number: 2,
    title: "Checkout fails",
    state: "open",
    isPullRequest: false,
    authorLogin: "lee",
    updatedAt: "2026-04-21T00:00:00Z",
    labels: ["defect"],
    issueType: "bug",
    url: null,
  },
];

vi.mock("@tanstack/react-query", () => ({
  useQueries: () => [
    {
      data: testIssues,
      isLoading: false,
      isError: false,
    },
  ],
}));

vi.mock("@/store/useAppConfigStore", () => ({
  useAppConfigStore: (selector: (state: { defaultRepositoryIds: string[] }) => unknown) =>
    selector({ defaultRepositoryIds: ["repo-1"] }),
}));

vi.mock("@/hooks/useGitInsight", () => ({
  useRepositories: () => ({
    data: [{ id: "repo-1", fullName: "benevia/core" }],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

vi.mock("@/services/api/gitInsightApi", () => ({
  gitInsightApi: {
    listRepositoryIssues: vi.fn(),
  },
}));

function renderIssues() {
  return render(
    <MemoryRouter initialEntries={["/issues?repos=repo-1"]}>
      <Routes>
        <Route path="/issues" element={<Issues />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Issues page issue type rendering", () => {
  it("uses server issueType instead of local title or label heuristics for bug counts and badges", () => {
    renderIssues();

    expect(screen.getByText("All bugs").nextSibling).toHaveTextContent("1");
    expect(screen.queryByText("Bug-like")).not.toBeInTheDocument();
    expect(screen.getAllByText("Bug").length).toBeGreaterThan(0);
  });
});
