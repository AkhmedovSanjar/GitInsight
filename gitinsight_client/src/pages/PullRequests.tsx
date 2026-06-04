import { Fragment, useEffect, useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { AlertOctagon, ArrowDownAZ, ArrowUpAZ, CheckCircle2, ChevronDown, ChevronRight, FlaskConical, GitPullRequest, Layers, Search, ShieldCheck, XCircle } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { gitInsightApi } from "@/services/api/gitInsightApi";
import { usePullRequest, useRepositories } from "@/hooks/useGitInsight";
import { DataPanel, FilterToolbar, StatPillRow } from "@/components/layout/PageScaffold";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/PageState";
import { useAppConfigStore } from "@/store/useAppConfigStore";
import type { FlakyCheckDto } from "@/services/api/types";

type FilterType = "all" | "open" | "failing" | "merged";
type SortField = "title" | "repoFullName" | "authorLogin" | "updatedAt" | "failingChecksCount";
type TabKey = "prs" | "flaky";

const PAGE_SIZE = 20;
const MIN_FAILING_PRS = 3;

const PullRequests = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const repositoriesQuery = useRepositories();
  const repositories = repositoriesQuery.data || [];
  const defaultRepositoryIds = useAppConfigStore((state) => state.defaultRepositoryIds);
  const [initializedRepos, setInitializedRepos] = useState(false);
  const [openPrId, setOpenPrId] = useState<string | null>(null);

  const tab = (searchParams.get("tab") as TabKey) || "prs";
  const filter = (searchParams.get("filter") as FilterType) || "all";
  const prSearch = searchParams.get("q") || "";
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
    if (!term) return repositories;
    return repositories.filter((repo) => repo.fullName.toLowerCase().includes(term));
  }, [repoSearch, repositories]);

  const prQueries = useQueries({
    queries: selectedRepoIds.map((repoId) => ({
      queryKey: ["repoPullRequestsBoard", repoId],
      queryFn: () => gitInsightApi.listRepositoryPullRequests(repoId, { take: 1000 }),
      enabled: selectedRepoIds.length > 0,
      staleTime: 10000,
    })),
  });

  const allPrs = useMemo(() => prQueries.flatMap((query) => query.data || []), [prQueries]);

  const filteredPrs = useMemo(() => {
    return allPrs
      .filter((pr) => {
        switch (filter) {
          case "open": return pr.state.toLowerCase() === "open";
          case "merged": return pr.state.toLowerCase() === "merged";
          case "failing": return pr.hasFailingChecks;
          default: return true;
        }
      })
      .filter((pr) => {
        const term = prSearch.trim().toLowerCase();
        if (!term) return true;
        return pr.title.toLowerCase().includes(term) || pr.authorLogin.toLowerCase().includes(term) || pr.repoFullName.toLowerCase().includes(term);
      });
  }, [allPrs, filter, prSearch]);

  const sortedPrs = useMemo(() => {
    const list = [...filteredPrs];
    list.sort((a, b) => {
      const left = a[sortField];
      const right = b[sortField];
      if (typeof left === "number" && typeof right === "number") {
        return sortAsc ? left - right : right - left;
      }
      const result = String(left ?? "").localeCompare(String(right ?? ""), undefined, { numeric: true, sensitivity: "base" });
      return sortAsc ? result : -result;
    });
    return list;
  }, [filteredPrs, sortAsc, sortField]);

  const totalPages = Math.max(1, Math.ceil(sortedPrs.length / PAGE_SIZE));
  const currentPage = Math.min(Math.max(page, 1), totalPages);
  const pagedPrs = sortedPrs.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const counts = useMemo(() => {
    const total = allPrs.length;
    const open = allPrs.filter((pr) => pr.state.toLowerCase() === "open").length;
    const merged = allPrs.filter((pr) => pr.state.toLowerCase() === "merged").length;
    const failing = allPrs.filter((pr) => pr.hasFailingChecks).length;
    const totalFailingChecks = allPrs.reduce((sum, pr) => sum + pr.failingChecksCount, 0);
    return { total, open, merged, failing, totalFailingChecks };
  }, [allPrs]);

  const toggleRepo = (id: string) => {
    const next = selectedRepoIds.includes(id) ? selectedRepoIds.filter((current) => current !== id) : [...selectedRepoIds, id];
    setSelectedRepoIds(next);
  };

  const loading = repositoriesQuery.isLoading || prQueries.some((query) => query.isLoading);
  const error = repositoriesQuery.isError || prQueries.some((query) => query.isError);

  return (
    <div className="animate-slide-in space-y-4">
      <PageHeader
        eyebrow="Pull requests"
        title="Pull Requests"
        description="Track open and merged PRs and surface the ones with failing checks before they linger."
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

      <Tabs value={tab} onValueChange={(value) => updateParam("tab", value === "prs" ? null : value)}>
        <TabsList>
          <TabsTrigger value="prs" className="gap-2">
            <GitPullRequest className="h-3.5 w-3.5" /> Pull Requests
          </TabsTrigger>
          <TabsTrigger value="flaky" className="gap-2">
            <FlaskConical className="h-3.5 w-3.5" /> Flaky Tests
          </TabsTrigger>
        </TabsList>

        <TabsContent value="prs" className="space-y-4">
      <StatPillRow
        items={[
          { label: "All PRs", value: counts.total, tone: "info" },
          { label: "Open", value: counts.open, tone: "success" },
          { label: "Merged", value: counts.merged },
          { label: "With failing checks", value: counts.failing, tone: "warning" },
          { label: "Failing checks total", value: counts.totalFailingChecks, tone: "warning" },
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
                  value={prSearch}
                  onChange={(event) => updateParam("q", event.target.value || null)}
                  placeholder="Search PRs, repos, or authors..."
                  className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {(["all", "open", "failing", "merged"] as const).map((value) => (
                  <Button
                    key={value}
                    size="sm"
                    variant={filter === value ? "default" : "outline"}
                    onClick={() => updateParam("filter", value)}
                    className={cn("gap-1.5", value === "failing" && filter !== value && "border-rose-500/30 text-rose-200 hover:bg-rose-500/10")}
                  >
                    {value === "failing" && <AlertOctagon className="h-3.5 w-3.5" />}
                    {value === "all" ? "All" : value === "failing" ? "Failing checks" : value[0].toUpperCase() + value.slice(1)}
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
                <option value="failingChecksCount">Sort by failing checks</option>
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

      {loading && <LoadingState title="Loading pull requests" description="Reading PR + check-run data for the selected repository scope." />}
      {error && <ErrorState title="Failed to load pull requests" description="Try refreshing repositories and sync jobs." onRetry={() => repositoriesQuery.refetch()} />}
      {!loading && !error && sortedPrs.length === 0 && (
        <EmptyState title="No pull requests found" description="Adjust the search, state filter, or selected repositories." />
      )}

      {sortedPrs.length > 0 && (
        <DataPanel
          title="Pull Request Results"
          description="Click any row to inspect linked check runs and see which ones are failing."
          footer={(
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-muted-foreground">
                Showing {(currentPage - 1) * PAGE_SIZE + 1}-{Math.min(currentPage * PAGE_SIZE, sortedPrs.length)} of {sortedPrs.length}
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
                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Pull request</th>
                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Repository</th>
                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Author</th>
                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">State</th>
                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Failing checks</th>
                  <th className="px-5 py-3 text-right text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Updated</th>
                </tr>
              </thead>
              <tbody>
                {pagedPrs.map((pr) => (
                  <tr
                    key={pr.id}
                    className="cursor-pointer border-b border-border/40 bg-card/40 transition-colors hover:bg-accent/25"
                    onClick={() => setOpenPrId(pr.id)}
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-start gap-3">
                        <GitPullRequest className={cn("mt-1 h-4 w-4", stateIconClass(pr.state))} />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-foreground">#{pr.number} {pr.title}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span>{pr.headRef} → {pr.baseRef}</span>
                            {pr.isDraft && <span className="rounded-full border border-border/70 px-2 py-0.5">Draft</span>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-sm text-muted-foreground">{pr.repoFullName}</td>
                    <td className="px-5 py-4 text-sm text-muted-foreground">{pr.authorLogin || "unknown"}</td>
                    <td className="px-5 py-4">
                      <span className={cn("inline-flex rounded-full border px-2.5 py-1 text-xs", stateBadgeClass(pr.state))}>
                        {pr.state}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      {pr.hasFailingChecks ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-200">
                          <XCircle className="h-3.5 w-3.5" />
                          {pr.failingChecksCount} failing
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-200">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Passing
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right text-xs text-muted-foreground">{new Date(pr.updatedAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 md:hidden">
            {pagedPrs.map((pr) => (
              <div
                key={pr.id}
                className="cursor-pointer rounded-[24px] border border-border/60 bg-background/60 p-4 shadow-sm"
                onClick={() => setOpenPrId(pr.id)}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-foreground">#{pr.number} {pr.title}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{pr.repoFullName}</div>
                  </div>
                  <span className={cn("inline-flex rounded-full border px-2.5 py-1 text-xs", stateBadgeClass(pr.state))}>
                    {pr.state}
                  </span>
                </div>
                <div className="mt-3 text-xs text-muted-foreground">By {pr.authorLogin || "unknown"} • {new Date(pr.updatedAt).toLocaleString()}</div>
                <div className="mt-3">
                  {pr.hasFailingChecks ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-200">
                      <XCircle className="h-3.5 w-3.5" />
                      {pr.failingChecksCount} failing checks
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-200">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Passing
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </DataPanel>
      )}

        </TabsContent>

        <TabsContent value="flaky" className="space-y-4">
          <FlakyChecksPanel selectedRepoIds={selectedRepoIds} />
        </TabsContent>
      </Tabs>

      <PullRequestDetailDialog
        prId={openPrId}
        onOpenChange={(open) => { if (!open) setOpenPrId(null); }}
      />
    </div>
  );
};

const stateBadgeClass = (state: string) => {
  const lower = state.toLowerCase();
  if (lower === "open") return "border-emerald-500/20 bg-emerald-500/10 text-emerald-200";
  if (lower === "merged") return "border-violet-500/30 bg-violet-500/10 text-violet-200";
  return "border-border/70 bg-background/70 text-muted-foreground";
};

const stateIconClass = (state: string) => {
  const lower = state.toLowerCase();
  if (lower === "open") return "text-emerald-400";
  if (lower === "merged") return "text-violet-400";
  return "text-muted-foreground";
};

const conclusionBadgeClass = (conclusion: string) => {
  switch (conclusion.toLowerCase()) {
    case "success":
      return "border-emerald-500/20 bg-emerald-500/10 text-emerald-200";
    case "failure":
    case "timedout":
    case "actionrequired":
      return "border-rose-500/30 bg-rose-500/10 text-rose-200";
    case "cancelled":
    case "stale":
      return "border-amber-500/20 bg-amber-500/10 text-amber-200";
    case "skipped":
    case "neutral":
    case "none":
    default:
      return "border-border/70 bg-background/70 text-muted-foreground";
  }
};

interface PullRequestDetailDialogProps {
  prId: string | null;
  onOpenChange: (open: boolean) => void;
}

const PullRequestDetailDialog = ({ prId, onOpenChange }: PullRequestDetailDialogProps) => {
  const detailQuery = usePullRequest(prId || undefined);
  const detail = detailQuery.data;

  return (
    <Dialog open={Boolean(prId)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GitPullRequest className="h-5 w-5 text-primary" />
            {detail ? `#${detail.pullRequest.number} ${detail.pullRequest.title}` : "Pull request"}
          </DialogTitle>
        </DialogHeader>

        {detailQuery.isLoading && <div className="py-8 text-center text-sm text-muted-foreground">Loading…</div>}
        {detailQuery.isError && <div className="py-8 text-center text-sm text-rose-200">Failed to load pull request.</div>}

        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              <span className="rounded-full border border-border/70 bg-background/60 px-2.5 py-1">{detail.pullRequest.repoFullName}</span>
              <span className="rounded-full border border-border/70 bg-background/60 px-2.5 py-1">By {detail.pullRequest.authorLogin}</span>
              <span className={cn("rounded-full border px-2.5 py-1", stateBadgeClass(detail.pullRequest.state))}>{detail.pullRequest.state}</span>
              <span className="rounded-full border border-border/70 bg-background/60 px-2.5 py-1">
                {detail.pullRequest.headRef} → {detail.pullRequest.baseRef}
              </span>
              {detail.pullRequest.url && (
                <a href={detail.pullRequest.url} target="_blank" rel="noreferrer" className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-primary hover:bg-primary/20">
                  Open on GitHub
                </a>
              )}
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">Checks on head {detail.pullRequest.headSha.slice(0, 7)}</h3>
                <span className={cn("text-xs", detail.pullRequest.hasFailingChecks ? "text-rose-200" : "text-emerald-200")}>
                  {detail.pullRequest.failingChecksCount} failing • {detail.checks.length} total
                </span>
              </div>
              {detail.checks.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border/60 bg-background/40 px-4 py-6 text-center text-sm text-muted-foreground">
                  No checks reported for this pull request.
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-border/60">
                  <table className="w-full text-sm">
                    <thead className="bg-background/65">
                      <tr className="border-b border-border/60 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                        <th className="px-4 py-2 text-left">Check</th>
                        <th className="px-4 py-2 text-left">Conclusion</th>
                        <th className="px-4 py-2 text-right">Completed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.checks.map((check) => (
                        <tr key={check.id} className="border-b border-border/40 bg-card/40">
                          <td className="px-4 py-3">
                            {check.detailsUrl ? (
                              <a href={check.detailsUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                                {check.name}
                              </a>
                            ) : (
                              <span className="text-foreground">{check.name}</span>
                            )}
                            <div className="text-xs text-muted-foreground">{check.status}</div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-xs", conclusionBadgeClass(check.conclusion))}>
                              {check.conclusion}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right text-xs text-muted-foreground">
                            {check.completedAt ? new Date(check.completedAt).toLocaleString() : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

interface FlakyChecksPanelProps {
  selectedRepoIds: string[];
}

const FlakyChecksPanel = ({ selectedRepoIds }: FlakyChecksPanelProps) => {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const flakyQueries = useQueries({
    queries: selectedRepoIds.map((repoId) => ({
      queryKey: ["repoFlakyChecks", repoId, MIN_FAILING_PRS],
      queryFn: () => gitInsightApi.listRepositoryFlakyChecks(repoId, { minFailingPrs: MIN_FAILING_PRS }),
      enabled: selectedRepoIds.length > 0,
      staleTime: 10000,
    })),
  });

  const allFlaky: FlakyCheckDto[] = useMemo(
    () => flakyQueries.flatMap((query) => query.data || []),
    [flakyQueries],
  );

  // Group by check name across repos so a flaky `ci/tests` running in multiple repos collapses
  // into a single row with the union of affected PRs. The repo column on the row lists the repos.
  const sortedFlaky = useMemo(() => [...allFlaky].sort((a, b) => {
    if (b.failingPrCount !== a.failingPrCount) return b.failingPrCount - a.failingPrCount;
    return b.totalFailureCount - a.totalFailureCount;
  }), [allFlaky]);

  const stats = useMemo(() => {
    const totalChecks = sortedFlaky.length;
    const totalPrs = sortedFlaky.reduce((sum, c) => sum + c.failingPrCount, 0);
    const totalFailures = sortedFlaky.reduce((sum, c) => sum + c.totalFailureCount, 0);
    return { totalChecks, totalPrs, totalFailures };
  }, [sortedFlaky]);

  const loading = flakyQueries.some((q) => q.isLoading);
  const error = flakyQueries.some((q) => q.isError);

  const toggleExpand = (key: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  return (
    <>
      <StatPillRow
        items={[
          { label: "Flaky checks", value: stats.totalChecks, tone: "warning" },
          { label: "PRs affected", value: stats.totalPrs, tone: "warning" },
          { label: "Total failures", value: stats.totalFailures, tone: "warning" },
          { label: "Threshold", value: `>${MIN_FAILING_PRS - 1} PRs` },
        ]}
      />

      {loading && <LoadingState title="Loading flaky checks" description="Aggregating failed checks across PRs in the selected repository scope." />}
      {error && <ErrorState title="Failed to load flaky checks" description="Try refreshing." onRetry={() => flakyQueries.forEach((q) => q.refetch())} />}
      {!loading && !error && sortedFlaky.length === 0 && (
        <EmptyState
          title="No flaky checks"
          description={`No check has failed in more than ${MIN_FAILING_PRS - 1} pull requests in the selected repositories.`}
        />
      )}

      {sortedFlaky.length > 0 && (
        <DataPanel
          title="Flaky checks"
          description={`Checks that have failed in more than ${MIN_FAILING_PRS - 1} pull requests. Click a row to see the linked PRs.`}
        >
          <div className="overflow-hidden rounded-[24px] border border-border/60">
            <table className="w-full">
              <thead className="bg-background/65">
                <tr className="border-b border-border/60">
                  <th className="w-8 px-3 py-3" />
                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Check</th>
                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Repository</th>
                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">PRs affected</th>
                  <th className="px-5 py-3 text-right text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Total failures</th>
                </tr>
              </thead>
              <tbody>
                {sortedFlaky.map((check) => {
                  const key = `${check.repositoryId}:${check.name}`;
                  const isOpen = expanded.has(key);
                  return (
                    <Fragment key={key}>
                      <tr
                        className="cursor-pointer border-b border-border/40 bg-card/40 transition-colors hover:bg-accent/25"
                        onClick={() => toggleExpand(key)}
                      >
                        <td className="px-3 py-4 text-muted-foreground">
                          {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <FlaskConical className="h-4 w-4 text-amber-300" />
                            <span className="text-sm font-semibold text-foreground">{check.name}</span>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-sm text-muted-foreground">{check.repoFullName}</td>
                        <td className="px-5 py-4">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-200">
                            <XCircle className="h-3.5 w-3.5" />
                            {check.failingPrCount} PRs
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right text-sm text-foreground">{check.totalFailureCount}</td>
                      </tr>
                      {isOpen && (
                        <tr className="border-b border-border/40 bg-background/50">
                          <td />
                          <td colSpan={4} className="px-5 py-4">
                            <div className="space-y-2">
                              <div className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Linked pull requests</div>
                              <div className="overflow-hidden rounded-2xl border border-border/60">
                                <table className="w-full text-sm">
                                  <thead className="bg-background/40">
                                    <tr className="border-b border-border/60 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                                      <th className="px-4 py-2 text-left">Pull request</th>
                                      <th className="px-4 py-2 text-right">Failure count</th>
                                      <th className="px-4 py-2 text-right">Last failure</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {check.prs.map((pr) => (
                                      <tr key={pr.pullRequestId} className="border-b border-border/40 last:border-b-0">
                                        <td className="px-4 py-2">
                                          {pr.url ? (
                                            <a href={pr.url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                                              #{pr.number} {pr.title}
                                            </a>
                                          ) : (
                                            <span className="text-foreground">#{pr.number} {pr.title}</span>
                                          )}
                                        </td>
                                        <td className="px-4 py-2 text-right text-foreground">{pr.failureCount}</td>
                                        <td className="px-4 py-2 text-right text-xs text-muted-foreground">{new Date(pr.lastFailureAt).toLocaleString()}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </DataPanel>
      )}
    </>
  );
};

export default PullRequests;
