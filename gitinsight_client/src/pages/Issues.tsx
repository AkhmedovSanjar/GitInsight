import { useEffect, useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Search, CircleDot, Bug, Layers, ArrowDownAZ, ArrowUpAZ } from "lucide-react";
import { cn } from "@/lib/utils";
import { gitInsightApi } from "@/services/api/gitInsightApi";
import { useRepositories } from "@/hooks/useGitInsight";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/PageState";
import { useAppConfigStore } from "@/store/useAppConfigStore";

type FilterType = "all" | "open" | "closed";
type SortField = "title" | "repoFullName" | "authorLogin" | "updatedAt";

const PAGE_SIZE = 20;
const isBugLikeIssue = (title: string, labels: string[]) =>
  title.toLowerCase().includes("bug") || labels.some((label) => label.toLowerCase().includes("bug"));

const Issues = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const repositoriesQuery = useRepositories();
  const repositories = repositoriesQuery.data || [];
  const defaultRepositoryIds = useAppConfigStore((state) => state.defaultRepositoryIds);
  const [initializedRepos, setInitializedRepos] = useState(false);

  const filter = (searchParams.get("filter") as FilterType) || "all";
  const issueSearch = searchParams.get("q") || "";
  const repoSearch = searchParams.get("rq") || "";
  const showRepoPicker = searchParams.get("picker") === "1";
  const sortField = (searchParams.get("sort") as SortField) || "updatedAt";
  const sortAsc = searchParams.get("asc") === "1";
  const page = Number(searchParams.get("page") || "1");

  const selectedRepoIds = useMemo(() => {
    const raw = searchParams.get("repos");
    return raw ? raw.split(",").filter(Boolean) : [];
  }, [searchParams]);

  useEffect(() => {
    if (initializedRepos || repositories.length === 0) {
      return;
    }

    const defaults = repositories
      .filter((repo) => defaultRepositoryIds.includes(repo.id))
      .map((repo) => repo.id);
    const nextSelection = defaults.length > 0 ? defaults : repositories.map((r) => r.id);
    const next = new URLSearchParams(searchParams);
    if (selectedRepoIds.length === 0) {
      next.set("repos", nextSelection.join(","));
    }
    setSearchParams(next, { replace: true });
    setInitializedRepos(true);
  }, [initializedRepos, repositories, searchParams, selectedRepoIds.length, defaultRepositoryIds, setSearchParams]);

  const updateParam = (key: string, value?: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (!value) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    if (key !== "page") {
      next.set("page", "1");
    }
    setSearchParams(next);
  };

  const setSelectedRepoIds = (ids: string[]) => {
    updateParam("repos", ids.length ? ids.join(",") : null);
  };

  const toggleSort = (field: SortField) => {
    const next = new URLSearchParams(searchParams);
    const currentField = (next.get("sort") as SortField) || "updatedAt";
    const currentAsc = next.get("asc") === "1";
    if (currentField === field) {
      if (currentAsc) {
        next.delete("asc");
      } else {
        next.set("asc", "1");
      }
    } else {
      next.set("sort", field);
      next.delete("asc");
    }
    next.set("page", "1");
    setSearchParams(next);
  };

  const visibleRepos = useMemo(() => {
    const term = repoSearch.trim().toLowerCase();
    if (!term) {
      return repositories;
    }
    return repositories.filter((r) => r.fullName.toLowerCase().includes(term));
  }, [repositories, repoSearch]);

  const issueQueries = useQueries({
    queries: selectedRepoIds.map((repoId) => ({
      queryKey: ["repoIssuesBoard", repoId],
      queryFn: () => gitInsightApi.listRepositoryIssues(repoId, 0, 1000),
      enabled: selectedRepoIds.length > 0,
      staleTime: 10000,
    })),
  });

  const allIssues = useMemo(() => {
    const repoMap = new Map(repositories.map((r) => [r.id, r.fullName]));
    return issueQueries.flatMap((query, index) => {
      const repoId = selectedRepoIds[index];
      const repoFullName = repoMap.get(repoId) || "unknown";
      return (query.data || []).map((issue) => ({ ...issue, repoId, repoFullName }));
    });
  }, [issueQueries, repositories, selectedRepoIds]);

  const filteredIssues = useMemo(() => {
    return allIssues
      .filter((issue) => (filter === "all" ? true : issue.state.toLowerCase() === filter))
      .filter((issue) => {
        const term = issueSearch.trim().toLowerCase();
        if (!term) {
          return true;
        }
        return (
          issue.title.toLowerCase().includes(term) ||
          issue.authorLogin.toLowerCase().includes(term) ||
          issue.repoFullName.toLowerCase().includes(term)
        );
      });
  }, [allIssues, filter, issueSearch]);

  const sortedIssues = useMemo(() => {
    const list = [...filteredIssues];
    list.sort((a, b) => {
      const left = a[sortField];
      const right = b[sortField];
      const result = String(left ?? "").localeCompare(String(right ?? ""), undefined, { numeric: true, sensitivity: "base" });
      return sortAsc ? result : -result;
    });
    return list;
  }, [filteredIssues, sortAsc, sortField]);

  const totalPages = Math.max(1, Math.ceil(sortedIssues.length / PAGE_SIZE));
  const currentPage = Math.min(Math.max(page, 1), totalPages);
  const pagedIssues = sortedIssues.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const counts = useMemo(() => {
    const total = allIssues.length;
    const open = allIssues.filter((i) => i.state.toLowerCase() === "open").length;
    const closed = allIssues.filter((i) => i.state.toLowerCase() === "closed").length;
    const bugTotal = allIssues.filter((i) => isBugLikeIssue(i.title, i.labels)).length;
    const bugOpen = allIssues.filter((i) => isBugLikeIssue(i.title, i.labels) && i.state.toLowerCase() === "open").length;
    const bugClosed = allIssues.filter((i) => isBugLikeIssue(i.title, i.labels) && i.state.toLowerCase() === "closed").length;

    return { total, open, closed, bugTotal, bugOpen, bugClosed };
  }, [allIssues]);

  const toggleRepo = (id: string) => {
    const next = selectedRepoIds.includes(id) ? selectedRepoIds.filter((x) => x !== id) : [...selectedRepoIds, id];
    setSelectedRepoIds(next);
  };

  const loading = repositoriesQuery.isLoading || issueQueries.some((q) => q.isLoading);
  const error = repositoriesQuery.isError || issueQueries.some((q) => q.isError);
  const sortIcon = sortAsc ? <ArrowUpAZ className="h-3.5 w-3.5" /> : <ArrowDownAZ className="h-3.5 w-3.5" />;

  return (
    <div className="animate-slide-in">
      <PageHeader title="Issues" description="Multi-repository issue explorer with sticky health cards" />

      <div className="sticky top-14 z-20 bg-background/90 backdrop-blur-sm pb-3">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-3">
          <div className="glass-panel rounded-lg p-3"><div className="text-xs text-muted-foreground">All Issues</div><div className="text-xl font-semibold">{counts.total}</div></div>
          <div className="glass-panel rounded-lg p-3"><div className="text-xs text-muted-foreground">Open Issues</div><div className="text-xl font-semibold">{counts.open}</div></div>
          <div className="glass-panel rounded-lg p-3"><div className="text-xs text-muted-foreground">Closed Issues</div><div className="text-xl font-semibold">{counts.closed}</div></div>
          <div className="glass-panel rounded-lg p-3"><div className="text-xs text-muted-foreground">All Bugs</div><div className="text-xl font-semibold">{counts.bugTotal}</div></div>
          <div className="glass-panel rounded-lg p-3"><div className="text-xs text-muted-foreground">Open Bugs</div><div className="text-xl font-semibold">{counts.bugOpen}</div></div>
          <div className="glass-panel rounded-lg p-3"><div className="text-xs text-muted-foreground">Closed Bugs</div><div className="text-xl font-semibold">{counts.bugClosed}</div></div>
        </div>

        <div className="glass-panel rounded-lg p-3 flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => updateParam("picker", showRepoPicker ? null : "1")}>
              <Layers className="h-3.5 w-3.5 mr-1" /> Repositories ({selectedRepoIds.length})
            </Button>
            <Button size="sm" variant="outline" onClick={() => setSelectedRepoIds(repositories.map((r) => r.id))}>All</Button>
            <Button size="sm" variant="outline" onClick={() => setSelectedRepoIds([])}>None</Button>
          </div>

          <div className="flex items-center gap-1 glass-panel rounded-md px-3 py-1.5">
            <Search className="h-3.5 w-3.5 text-muted-foreground" />
            <input
              value={issueSearch}
              onChange={(event) => updateParam("q", event.target.value || null)}
              type="text"
              placeholder="Search issues, repo, author..."
              className="bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none w-64"
            />
          </div>

          <div className="flex items-center gap-1 glass-panel rounded-md p-1">
            {(["all", "open", "closed"] as const).map((f) => (
              <button
                key={f}
                onClick={() => updateParam("filter", f)}
                className={cn(
                  "px-3 py-1.5 rounded text-xs font-medium transition-colors capitalize",
                  filter === f ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {showRepoPicker && (
          <div className="glass-panel rounded-lg p-3 mt-2">
            <div className="flex items-center gap-2 mb-2">
              <Search className="h-3.5 w-3.5 text-muted-foreground" />
              <input
                value={repoSearch}
                onChange={(event) => updateParam("rq", event.target.value || null)}
                type="text"
                placeholder="Search repositories..."
                className="bg-input border border-border rounded-md px-3 py-1.5 text-sm text-foreground w-72"
              />
            </div>
            <div className="max-h-52 overflow-auto grid grid-cols-1 md:grid-cols-2 gap-1">
              {visibleRepos.map((repo) => (
                <label key={repo.id} className="text-sm text-foreground inline-flex items-center gap-2">
                  <input type="checkbox" checked={selectedRepoIds.includes(repo.id)} onChange={() => toggleRepo(repo.id)} />
                  {repo.fullName}
                </label>
              ))}
            </div>
          </div>
        )}
      </div>

      {loading && (
        <div className="mb-3">
          <LoadingState title="Loading issues" description="Reading issue streams for selected repositories." />
        </div>
      )}
      {error && (
        <div className="mb-3">
          <ErrorState title="Failed to load issues" description="Try refreshing repositories and sync jobs." onRetry={() => repositoriesQuery.refetch()} />
        </div>
      )}

      {!loading && !error && sortedIssues.length === 0 && (
        <EmptyState title="No issues found" description="Adjust filters or select additional repositories." />
      )}

      {sortedIssues.length > 0 && (
        <div className="glass-panel rounded-lg overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border/50">
                <th className="text-left text-xs font-medium text-muted-foreground px-5 py-2.5">
                  <button className="inline-flex items-center gap-1" onClick={() => toggleSort("title")}>
                    Issue {sortField === "title" && sortIcon}
                  </button>
                </th>
                <th className="text-left text-xs font-medium text-muted-foreground px-5 py-2.5">
                  <button className="inline-flex items-center gap-1" onClick={() => toggleSort("repoFullName")}>
                    Repository {sortField === "repoFullName" && sortIcon}
                  </button>
                </th>
                <th className="text-left text-xs font-medium text-muted-foreground px-5 py-2.5">
                  <button className="inline-flex items-center gap-1" onClick={() => toggleSort("authorLogin")}>
                    Author {sortField === "authorLogin" && sortIcon}
                  </button>
                </th>
                <th className="text-right text-xs font-medium text-muted-foreground px-5 py-2.5">
                  <button className="inline-flex items-center gap-1" onClick={() => toggleSort("updatedAt")}>
                    Updated {sortField === "updatedAt" && sortIcon}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {pagedIssues.map((issue) => (
                <tr key={`${issue.repoId}:${issue.id}`} className="border-b border-border/30 hover:bg-accent/30 transition-colors">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <CircleDot className={cn("h-4 w-4", issue.state.toLowerCase() === "open" ? "text-success" : "text-muted-foreground")} />
                      <div className="min-w-0">
                        {issue.url ? (
                          <a href={issue.url} target="_blank" rel="noreferrer" className="text-sm text-primary hover:underline truncate block">
                            {issue.title}
                          </a>
                        ) : (
                          <div className="text-sm text-foreground truncate">{issue.title}</div>
                        )}
                        <div className="text-xs text-muted-foreground font-mono">#{issue.number}</div>
                      </div>
                      {isBugLikeIssue(issue.title, issue.labels) && <Bug className="h-3.5 w-3.5 text-warning" />}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-sm text-muted-foreground">{issue.repoFullName}</td>
                  <td className="px-5 py-3 text-sm text-muted-foreground">{issue.authorLogin || "unknown"}</td>
                  <td className="px-5 py-3 text-right text-xs text-muted-foreground">{new Date(issue.updatedAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between px-5 py-3 border-t border-border/50">
            <div className="text-xs text-muted-foreground">
              Showing {(currentPage - 1) * PAGE_SIZE + 1}-{Math.min(currentPage * PAGE_SIZE, sortedIssues.length)} of {sortedIssues.length}
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" disabled={currentPage <= 1} onClick={() => updateParam("page", String(currentPage - 1))}>Prev</Button>
              <span className="text-xs text-muted-foreground">Page {currentPage}/{totalPages}</span>
              <Button size="sm" variant="outline" disabled={currentPage >= totalPages} onClick={() => updateParam("page", String(currentPage + 1))}>Next</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Issues;
