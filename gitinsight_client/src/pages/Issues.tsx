import { useEffect, useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { ArrowDownAZ, ArrowUpAZ, Bug, CircleDot, Layers, Search, ShieldCheck } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { gitInsightApi } from "@/services/api/gitInsightApi";
import { useRepositories } from "@/hooks/useGitInsight";
import { DataPanel, FilterToolbar, StatPillRow } from "@/components/layout/PageScaffold";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/PageState";
import { useAppConfigStore } from "@/store/useAppConfigStore";

type FilterType = "all" | "open" | "closed";
type SortField = "title" | "repoFullName" | "authorLogin" | "updatedAt";

const PAGE_SIZE = 20;
const isBugIssue = (issueType: string) => issueType.toLowerCase() === "bug";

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
    const nextSelection = defaults.length > 0 ? defaults : repositories.map((repo) => repo.id);
    const next = new URLSearchParams(searchParams);
    if (selectedRepoIds.length === 0) {
      next.set("repos", nextSelection.join(","));
    }
    setSearchParams(next, { replace: true });
    setInitializedRepos(true);
  }, [defaultRepositoryIds, initializedRepos, repositories, searchParams, selectedRepoIds.length, setSearchParams]);

  const updateParam = (key: string, value?: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (!value) next.delete(key);
    else next.set(key, value);
    if (key !== "page") next.set("page", "1");
    setSearchParams(next);
  };

  const setSelectedRepoIds = (ids: string[]) => {
    updateParam("repos", ids.length ? ids.join(",") : null);
  };

  const visibleRepos = useMemo(() => {
    const term = repoSearch.trim().toLowerCase();
    if (!term) {
      return repositories;
    }
    return repositories.filter((repo) => repo.fullName.toLowerCase().includes(term));
  }, [repoSearch, repositories]);

  const issueQueries = useQueries({
    queries: selectedRepoIds.map((repoId) => ({
      queryKey: ["repoIssuesBoard", repoId],
      queryFn: () => gitInsightApi.listRepositoryIssues(repoId, 0, 1000),
      enabled: selectedRepoIds.length > 0,
      staleTime: 10000,
    })),
  });

  const allIssues = useMemo(() => {
    const repoMap = new Map(repositories.map((repo) => [repo.id, repo.fullName]));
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
        return issue.title.toLowerCase().includes(term) || issue.authorLogin.toLowerCase().includes(term) || issue.repoFullName.toLowerCase().includes(term);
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
    const open = allIssues.filter((issue) => issue.state.toLowerCase() === "open").length;
    const closed = allIssues.filter((issue) => issue.state.toLowerCase() === "closed").length;
    const bugTotal = allIssues.filter((issue) => isBugIssue(issue.issueType)).length;
    const bugOpen = allIssues.filter((issue) => isBugIssue(issue.issueType) && issue.state.toLowerCase() === "open").length;
    const bugClosed = allIssues.filter((issue) => isBugIssue(issue.issueType) && issue.state.toLowerCase() === "closed").length;

    return { total, open, closed, bugTotal, bugOpen, bugClosed };
  }, [allIssues]);

  const toggleRepo = (id: string) => {
    const next = selectedRepoIds.includes(id) ? selectedRepoIds.filter((current) => current !== id) : [...selectedRepoIds, id];
    setSelectedRepoIds(next);
  };

  const loading = repositoriesQuery.isLoading || issueQueries.some((query) => query.isLoading);
  const error = repositoriesQuery.isError || issueQueries.some((query) => query.isError);

  return (
    <div className="animate-slide-in space-y-4">
      <PageHeader
        eyebrow="Issue explorer"
        title="Issues"
        description="Explore issue activity across repositories with sticky filters, scope-aware selection, and cleaner issue scanning."
        meta={(
          <>
            <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              {defaultRepositoryIds.length > 0 ? `${defaultRepositoryIds.length} repositories scoped from Settings` : "Showing all repositories"}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
              <Layers className="h-3.5 w-3.5 text-primary" />
              {selectedRepoIds.length} repositories selected
            </span>
          </>
        )}
      />

      <StatPillRow
        items={[
          { label: "All issues", value: counts.total, tone: "info" },
          { label: "Open", value: counts.open, tone: "success" },
          { label: "Closed", value: counts.closed },
          { label: "All bugs", value: counts.bugTotal, tone: "warning" },
          { label: "Open bugs", value: counts.bugOpen, tone: "warning" },
          { label: "Closed bugs", value: counts.bugClosed },
        ]}
      />

      <div className="sticky top-14 z-10 space-y-3 bg-background/94 pb-1 backdrop-blur supports-[backdrop-filter]:bg-background/84">
        <FilterToolbar>
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-1 flex-col gap-3 lg:flex-row lg:items-center">
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" className="gap-1.5" onClick={() => updateParam("picker", showRepoPicker ? null : "1")}>
                  <Layers className="h-3.5 w-3.5" /> Repositories ({selectedRepoIds.length})
                </Button>
                <Button size="sm" variant="outline" onClick={() => setSelectedRepoIds(repositories.map((repo) => repo.id))}>All</Button>
                <Button size="sm" variant="outline" onClick={() => setSelectedRepoIds([])}>None</Button>
              </div>

              <div className="flex min-w-[260px] flex-1 items-center gap-2 rounded-2xl border border-border/70 bg-background/75 px-3 py-2">
                <Search className="h-4 w-4 text-muted-foreground" />
                <input
                  value={issueSearch}
                  onChange={(event) => updateParam("q", event.target.value || null)}
                  placeholder="Search issues, repos, or authors..."
                  className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {(["all", "open", "closed"] as const).map((value) => (
                  <Button key={value} size="sm" variant={filter === value ? "default" : "outline"} onClick={() => updateParam("filter", value)}>
                    {value === "all" ? "All states" : value[0].toUpperCase() + value.slice(1)}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={sortField}
                onChange={(event) => updateParam("sort", event.target.value)}
                className="rounded-xl border border-border bg-background/80 px-3 py-2 text-sm text-foreground"
              >
                <option value="updatedAt">Sort by updated</option>
                <option value="title">Sort by title</option>
                <option value="repoFullName">Sort by repository</option>
                <option value="authorLogin">Sort by author</option>
              </select>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => updateParam("asc", sortAsc ? null : "1")}>
                {sortAsc ? <ArrowUpAZ className="h-3.5 w-3.5" /> : <ArrowDownAZ className="h-3.5 w-3.5" />}
                {sortAsc ? "Ascending" : "Descending"}
              </Button>
            </div>
          </div>
        </FilterToolbar>

        {showRepoPicker && (
          <FilterToolbar>
            <div className="flex items-center gap-2 rounded-2xl border border-border/70 bg-background/75 px-3 py-2">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                value={repoSearch}
                onChange={(event) => updateParam("rq", event.target.value || null)}
                placeholder="Search repositories..."
                className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
            </div>
            <div className="mt-3 grid max-h-56 gap-2 overflow-auto pr-1 md:grid-cols-2">
              {visibleRepos.map((repo) => (
                <label key={repo.id} className={cn("flex cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2.5 text-sm", selectedRepoIds.includes(repo.id) ? "border-primary/40 bg-primary/5" : "border-border/70 bg-background/60 hover:bg-accent/30")}>
                  <input type="checkbox" checked={selectedRepoIds.includes(repo.id)} onChange={() => toggleRepo(repo.id)} />
                  <span className="truncate text-foreground">{repo.fullName}</span>
                </label>
              ))}
            </div>
          </FilterToolbar>
        )}
      </div>

      {loading && <LoadingState title="Loading issues" description="Reading issue streams for the selected repository scope." />}
      {error && <ErrorState title="Failed to load issues" description="Try refreshing repositories and sync jobs." onRetry={() => repositoriesQuery.refetch()} />}
      {!loading && !error && sortedIssues.length === 0 && (
        <EmptyState title="No issues found" description="Adjust the search, state filter, or selected repositories." />
      )}

      {sortedIssues.length > 0 && (
        <DataPanel
          title="Issue Results"
          description="Desktop keeps a dense issue table for scanning; smaller screens switch to stacked issue cards."
          footer={(
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-muted-foreground">
                Showing {(currentPage - 1) * PAGE_SIZE + 1}-{Math.min(currentPage * PAGE_SIZE, sortedIssues.length)} of {sortedIssues.length}
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" disabled={currentPage <= 1} onClick={() => updateParam("page", String(currentPage - 1))}>Prev</Button>
                <span className="text-xs text-muted-foreground">Page {currentPage}/{totalPages}</span>
                <Button size="sm" variant="outline" disabled={currentPage >= totalPages} onClick={() => updateParam("page", String(currentPage + 1))}>Next</Button>
              </div>
            </div>
          )}
        >
          <div className="hidden md:block overflow-hidden rounded-[24px] border border-border/60">
            <table className="w-full">
              <thead className="bg-background/65">
                <tr className="border-b border-border/60">
                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Issue</th>
                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Repository</th>
                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Author</th>
                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">State</th>
                  <th className="px-5 py-3 text-right text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Updated</th>
                </tr>
              </thead>
              <tbody>
                {pagedIssues.map((issue) => (
                  <tr key={`${issue.repoId}:${issue.id}`} className="border-b border-border/40 bg-card/40 transition-colors hover:bg-accent/25">
                    <td className="px-5 py-4">
                      <div className="flex items-start gap-3">
                        <CircleDot className={cn("mt-1 h-4 w-4", issue.state.toLowerCase() === "open" ? "text-success" : "text-muted-foreground")} />
                        <div className="min-w-0">
                          {issue.url ? (
                            <a href={issue.url} target="_blank" rel="noreferrer" className="truncate text-sm font-semibold text-primary hover:underline">
                              #{issue.number} {issue.title}
                            </a>
                          ) : (
                            <div className="truncate text-sm font-semibold text-foreground">#{issue.number} {issue.title}</div>
                          )}
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {issue.labels.length > 0 ? issue.labels.slice(0, 4).map((label) => (
                              <span key={`${issue.id}-${label}`} className="rounded-full border border-border/70 px-2 py-0.5 text-[11px] text-muted-foreground">
                                {label}
                              </span>
                            )) : <span className="text-xs text-muted-foreground">No labels</span>}
                            {isBugIssue(issue.issueType) && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-200">
                                <Bug className="h-3 w-3" /> Bug
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-sm text-muted-foreground">{issue.repoFullName}</td>
                    <td className="px-5 py-4 text-sm text-muted-foreground">{issue.authorLogin || "unknown"}</td>
                    <td className="px-5 py-4">
                      <span className={cn("inline-flex rounded-full border px-2.5 py-1 text-xs", issue.state.toLowerCase() === "open" ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-200" : "border-border/70 bg-background/70 text-muted-foreground")}>
                        {issue.state}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right text-xs text-muted-foreground">{new Date(issue.updatedAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 md:hidden">
            {pagedIssues.map((issue) => (
              <div key={`${issue.repoId}:${issue.id}`} className="rounded-[24px] border border-border/60 bg-background/60 p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {issue.url ? (
                      <a href={issue.url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-primary hover:underline">
                        #{issue.number} {issue.title}
                      </a>
                    ) : (
                      <div className="text-sm font-semibold text-foreground">#{issue.number} {issue.title}</div>
                    )}
                    <div className="mt-1 text-xs text-muted-foreground">{issue.repoFullName}</div>
                  </div>
                  <span className={cn("inline-flex rounded-full border px-2.5 py-1 text-xs", issue.state.toLowerCase() === "open" ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-200" : "border-border/70 bg-card/70 text-muted-foreground")}>
                    {issue.state}
                  </span>
                </div>
                <div className="mt-3 text-xs text-muted-foreground">By {issue.authorLogin || "unknown"} • {new Date(issue.updatedAt).toLocaleString()}</div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {issue.labels.length > 0 ? issue.labels.slice(0, 4).map((label) => (
                    <span key={`${issue.id}-${label}`} className="rounded-full border border-border/70 px-2 py-0.5 text-[11px] text-muted-foreground">
                      {label}
                    </span>
                  )) : <span className="text-xs text-muted-foreground">No labels</span>}
                  {isBugIssue(issue.issueType) && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-200">
                      <Bug className="h-3 w-3" /> Bug
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </DataPanel>
      )}
    </div>
  );
};

export default Issues;
