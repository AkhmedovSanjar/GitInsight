import { useMemo, useState } from "react";
import { ArrowDownAZ, ArrowUpAZ, ExternalLink, GitBranch, RefreshCw, Search, ShieldCheck } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import StatusBadge from "@/components/data-display/StatusBadge";
import { Button } from "@/components/ui/button";
import { DataPanel, FilterToolbar, StatPillRow } from "@/components/layout/PageScaffold";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/PageState";
import { useRepositories, useSyncJobs } from "@/hooks/useGitInsight";
import { toast } from "@/components/ui/sonner";
import { useAppConfigStore } from "@/store/useAppConfigStore";

const PAGE_SIZE = 10;

type SortField = "fullName" | "language" | "starCount" | "forkCount" | "projectsCount" | "issuesCount";
type VisibilityFilter = "all" | "public" | "private";

const Repositories = () => {
  const repositoriesQuery = useRepositories();
  const syncJobsQuery = useSyncJobs();
  const defaultRepositoryIds = useAppConfigStore((state) => state.defaultRepositoryIds);
  const [page, setPage] = useState(1);
  const [sortField, setSortField] = useState<SortField>("fullName");
  const [sortAsc, setSortAsc] = useState(true);
  const [search, setSearch] = useState("");
  const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>("all");

  const filteredByDefaultRepos = useMemo(() => {
    const scopeIds = new Set(defaultRepositoryIds);
    if (scopeIds.size === 0) {
      return repositoriesQuery.data || [];
    }

    return (repositoriesQuery.data || []).filter((repo) => scopeIds.has(repo.id));
  }, [defaultRepositoryIds, repositoriesQuery.data]);

  const visibleRepositories = useMemo(() => {
    const term = search.trim().toLowerCase();
    return filteredByDefaultRepos.filter((repo) => {
      const matchesSearch = !term || repo.fullName.toLowerCase().includes(term) || repo.name.toLowerCase().includes(term) || (repo.language || "").toLowerCase().includes(term);
      const matchesVisibility = visibilityFilter === "all" || (visibilityFilter === "private" ? repo.isPrivate : !repo.isPrivate);
      return matchesSearch && matchesVisibility;
    });
  }, [filteredByDefaultRepos, search, visibilityFilter]);

  const sorted = useMemo(() => {
    const list = [...visibleRepositories];
    list.sort((a, b) => {
      const left = a[sortField];
      const right = b[sortField];
      const result = String(left ?? "").localeCompare(String(right ?? ""), undefined, { numeric: true, sensitivity: "base" });
      return sortAsc ? result : -result;
    });
    return list;
  }, [sortAsc, sortField, visibleRepositories]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const hasActiveSync = (syncJobsQuery.data || []).some((job) => {
    const status = job.status.toLowerCase();
    return status === "pending" || status === "running";
  });
  const recentlySynced = filteredByDefaultRepos.filter((repo) => repo.lastSyncAt && Date.now() - new Date(repo.lastSyncAt).getTime() <= 24 * 60 * 60 * 1000).length;

  return (
    <div className="animate-slide-in space-y-4">
      <PageHeader
        eyebrow="Repository workspace"
        title="Repositories"
        description="Scan your connected repository inventory, sync freshness, and project coverage in one place."
        meta={(
          <>
            <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              {defaultRepositoryIds.length > 0 ? `${defaultRepositoryIds.length} repositories scoped from Settings` : "Showing all repositories"}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
              <RefreshCw className="h-3.5 w-3.5 text-primary" />
              {hasActiveSync ? "Sync currently running" : "No active sync"}
            </span>
          </>
        )}
        actions={(
          <Button
            size="sm"
            className="gap-1.5"
            onClick={async () => {
              await repositoriesQuery.refetch();
              toast.success("Repositories refreshed.");
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        )}
      />

      <StatPillRow
        items={[
          { label: "Repositories", value: filteredByDefaultRepos.length, tone: "info" },
          { label: "Projects linked", value: filteredByDefaultRepos.reduce((sum, repo) => sum + repo.projectsCount, 0) },
          { label: "Issues tracked", value: filteredByDefaultRepos.reduce((sum, repo) => sum + repo.issuesCount, 0) },
          { label: "Synced today", value: recentlySynced, tone: "success" },
        ]}
      />

      <FilterToolbar className="sticky top-14 z-10">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-1 flex-col gap-3 md:flex-row md:items-center">
            <div className="flex min-w-[260px] flex-1 items-center gap-2 rounded-2xl border border-border/70 bg-background/75 px-3 py-2">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search repositories, languages, or owners..."
                className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {(["all", "public", "private"] as const).map((value) => (
                <Button
                  key={value}
                  size="sm"
                  variant={visibilityFilter === value ? "default" : "outline"}
                  onClick={() => {
                    setVisibilityFilter(value);
                    setPage(1);
                  }}
                >
                  {value === "all" ? "All visibility" : value[0].toUpperCase() + value.slice(1)}
                </Button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={sortField}
              onChange={(event) => setSortField(event.target.value as SortField)}
              className="rounded-xl border border-border bg-background/80 px-3 py-2 text-sm text-foreground"
            >
              <option value="fullName">Sort by repository</option>
              <option value="language">Sort by language</option>
              <option value="starCount">Sort by stars</option>
              <option value="forkCount">Sort by forks</option>
              <option value="projectsCount">Sort by projects</option>
              <option value="issuesCount">Sort by issues</option>
            </select>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setSortAsc((current) => !current)}>
              {sortAsc ? <ArrowUpAZ className="h-3.5 w-3.5" /> : <ArrowDownAZ className="h-3.5 w-3.5" />}
              {sortAsc ? "Ascending" : "Descending"}
            </Button>
          </div>
        </div>
      </FilterToolbar>

      {repositoriesQuery.isLoading && <LoadingState title="Loading repositories" description="Fetching repository inventory and sync metadata." />}
      {repositoriesQuery.isError && <ErrorState title="Failed to load repositories" description="Check connection health and tenant settings." onRetry={() => repositoriesQuery.refetch()} />}
      {!repositoriesQuery.isLoading && !repositoriesQuery.isError && sorted.length === 0 && (
        <EmptyState title="No repositories found" description="Adjust the search, visibility, or default scope in Settings." />
      )}

      {sorted.length > 0 && (
        <DataPanel
          title="Repository Inventory"
          description="Desktop keeps the dense table view for scanning, while smaller screens switch to stacked repository cards."
          footer={(
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-muted-foreground">
                Showing {(currentPage - 1) * PAGE_SIZE + 1}-{Math.min(currentPage * PAGE_SIZE, sorted.length)} of {sorted.length}
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Prev</Button>
                <span className="text-xs text-muted-foreground">Page {currentPage}/{totalPages}</span>
                <Button size="sm" variant="outline" disabled={currentPage >= totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))}>Next</Button>
              </div>
            </div>
          )}
        >
          <div className="hidden md:block overflow-hidden rounded-[24px] border border-border/60">
            <table className="w-full">
              <thead className="bg-background/65">
                <tr className="border-b border-border/60">
                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Repository</th>
                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Language</th>
                  <th className="px-5 py-3 text-right text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Stars</th>
                  <th className="px-5 py-3 text-right text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Forks</th>
                  <th className="px-5 py-3 text-right text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Projects</th>
                  <th className="px-5 py-3 text-right text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Issues</th>
                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Sync</th>
                  <th className="px-5 py-3 text-right text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Last Sync</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {paged.map((repo) => (
                  <tr key={repo.id} className="border-b border-border/40 bg-card/40 transition-colors hover:bg-accent/25">
                    <td className="px-5 py-4">
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 rounded-2xl border border-border/70 bg-background/70 p-2 text-primary">
                          <GitBranch className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-foreground">{repo.fullName}</div>
                          <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                            <span>{repo.isPrivate ? "Private repository" : "Public repository"}</span>
                            <span>GitHub sync target</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-sm text-muted-foreground">{repo.language || "Not set"}</td>
                    <td className="px-5 py-4 text-right text-sm font-medium text-foreground">{repo.starCount}</td>
                    <td className="px-5 py-4 text-right text-sm font-medium text-foreground">{repo.forkCount}</td>
                    <td className="px-5 py-4 text-right text-sm font-medium text-foreground">{repo.projectsCount}</td>
                    <td className="px-5 py-4 text-right text-sm font-medium text-foreground">{repo.issuesCount}</td>
                    <td className="px-5 py-4">
                      <StatusBadge
                        status={
                          hasActiveSync
                            ? "syncing"
                            : repo.lastSyncAt
                              ? (Date.now() - new Date(repo.lastSyncAt).getTime() <= 24 * 60 * 60 * 1000 ? "synced" : "stale")
                              : "stale"
                        }
                      />
                    </td>
                    <td className="px-5 py-4 text-right text-xs text-muted-foreground">
                      {repo.lastSyncAt ? new Date(repo.lastSyncAt).toLocaleString() : "-"}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <a
                        href={`https://github.com/${repo.fullName}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex rounded-full border border-border/70 bg-background/70 p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 md:hidden">
            {paged.map((repo) => (
              <div key={repo.id} className="rounded-[24px] border border-border/60 bg-background/60 p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-foreground">{repo.fullName}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{repo.language || "Language not set"}</div>
                  </div>
                  <StatusBadge
                    status={
                      hasActiveSync
                        ? "syncing"
                        : repo.lastSyncAt
                          ? (Date.now() - new Date(repo.lastSyncAt).getTime() <= 24 * 60 * 60 * 1000 ? "synced" : "stale")
                          : "stale"
                    }
                  />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-2xl border border-border/60 bg-card/60 p-3">
                    <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Stars</div>
                    <div className="mt-1 font-semibold text-foreground">{repo.starCount}</div>
                  </div>
                  <div className="rounded-2xl border border-border/60 bg-card/60 p-3">
                    <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Forks</div>
                    <div className="mt-1 font-semibold text-foreground">{repo.forkCount}</div>
                  </div>
                  <div className="rounded-2xl border border-border/60 bg-card/60 p-3">
                    <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Projects</div>
                    <div className="mt-1 font-semibold text-foreground">{repo.projectsCount}</div>
                  </div>
                  <div className="rounded-2xl border border-border/60 bg-card/60 p-3">
                    <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Issues</div>
                    <div className="mt-1 font-semibold text-foreground">{repo.issuesCount}</div>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                  <span>{repo.lastSyncAt ? new Date(repo.lastSyncAt).toLocaleString() : "Never synced"}</span>
                  <a href={`https://github.com/${repo.fullName}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary">
                    Open <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </DataPanel>
      )}
    </div>
  );
};

export default Repositories;
