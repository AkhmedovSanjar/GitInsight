import { useMemo, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import StatusBadge from "@/components/data-display/StatusBadge";
import { Button } from "@/components/ui/button";
import { GitBranch, ExternalLink, RefreshCw, ArrowDownAZ, ArrowUpAZ } from "lucide-react";
import { useRepositories, useSyncJobs } from "@/hooks/useGitInsight";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/PageState";
import { toast } from "@/components/ui/sonner";
import { useAppConfigStore } from "@/store/useAppConfigStore";

const PAGE_SIZE = 10;

type SortField = "fullName" | "language" | "starCount" | "forkCount" | "projectsCount" | "issuesCount";

const Repositories = () => {
  const repositoriesQuery = useRepositories();
  const syncJobsQuery = useSyncJobs();
  const defaultRepositoryIds = useAppConfigStore((state) => state.defaultRepositoryIds);
  const [page, setPage] = useState(1);
  const [sortField, setSortField] = useState<SortField>("fullName");
  const [sortAsc, setSortAsc] = useState(true);
  const filteredByDefaultRepos = useMemo(() => {
    const scopeIds = new Set(defaultRepositoryIds);
    if (scopeIds.size === 0) {
      return repositoriesQuery.data || [];
    }

    return (repositoriesQuery.data || []).filter((repo) => scopeIds.has(repo.id));
  }, [defaultRepositoryIds, repositoriesQuery.data]);

  const sorted = useMemo(() => {
    const list = [...filteredByDefaultRepos];
    list.sort((a, b) => {
      const left = a[sortField];
      const right = b[sortField];
      const result = String(left ?? "").localeCompare(String(right ?? ""), undefined, { numeric: true, sensitivity: "base" });
      return sortAsc ? result : -result;
    });
    return list;
  }, [filteredByDefaultRepos, sortField, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((x) => !x);
      return;
    }

    setSortField(field);
    setSortAsc(true);
  };

  const sortIcon = sortAsc ? <ArrowUpAZ className="h-3.5 w-3.5" /> : <ArrowDownAZ className="h-3.5 w-3.5" />;
  const hasActiveSync = (syncJobsQuery.data || []).some((job) => {
    const status = job.status.toLowerCase();
    return status === "pending" || status === "running";
  });

  return (
    <div className="animate-slide-in">
      <PageHeader
        title="Repositories"
        description="Connected GitHub repositories and sync status"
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

      {repositoriesQuery.isLoading && (
        <div className="mb-4">
          <LoadingState title="Loading repositories" description="Fetching repository inventory and metrics." />
        </div>
      )}
      {repositoriesQuery.isError && (
        <div className="mb-4">
          <ErrorState title="Failed to load repositories" description="Check connection and tenant settings." onRetry={() => repositoriesQuery.refetch()} />
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
        <div className="glass-panel rounded-lg p-3">
          <div className="text-xs text-muted-foreground">Repositories</div>
          <div className="text-xl font-semibold text-foreground">{filteredByDefaultRepos.length || 0}</div>
        </div>
        <div className="glass-panel rounded-lg p-3">
          <div className="text-xs text-muted-foreground">Projects linked to repos</div>
          <div className="text-xl font-semibold text-foreground">
            {filteredByDefaultRepos.reduce((sum, repo) => sum + repo.projectsCount, 0)}
          </div>
        </div>
        <div className="glass-panel rounded-lg p-3">
          <div className="text-xs text-muted-foreground">Issues in repos</div>
          <div className="text-xl font-semibold text-foreground">
            {filteredByDefaultRepos.reduce((sum, repo) => sum + repo.issuesCount, 0)}
          </div>
        </div>
      </div>

      {!repositoriesQuery.isLoading && !repositoriesQuery.isError && sorted.length === 0 && (
        <EmptyState title="No repositories yet" description="Run an initial sync from the Sync page to populate repositories." />
      )}

      {sorted.length > 0 && (
        <div className="glass-panel rounded-lg overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">
                  <button className="inline-flex items-center gap-1" onClick={() => toggleSort("fullName")}>
                    Repository {sortField === "fullName" && sortIcon}
                  </button>
                </th>
                <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">
                  <button className="inline-flex items-center gap-1" onClick={() => toggleSort("language")}>
                    Language {sortField === "language" && sortIcon}
                  </button>
                </th>
                <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Visibility</th>
                <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">
                  <button className="inline-flex items-center gap-1" onClick={() => toggleSort("starCount")}>
                    Stars {sortField === "starCount" && sortIcon}
                  </button>
                </th>
                <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">
                  <button className="inline-flex items-center gap-1" onClick={() => toggleSort("forkCount")}>
                    Forks {sortField === "forkCount" && sortIcon}
                  </button>
                </th>
                <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">
                  <button className="inline-flex items-center gap-1" onClick={() => toggleSort("projectsCount")}>
                    Projects {sortField === "projectsCount" && sortIcon}
                  </button>
                </th>
                <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">
                  <button className="inline-flex items-center gap-1" onClick={() => toggleSort("issuesCount")}>
                    Issues {sortField === "issuesCount" && sortIcon}
                  </button>
                </th>
                <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Sync</th>
                <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Last Sync</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {paged.map((r) => (
                <tr key={r.id} className="border-b border-border/50 hover:bg-accent/30 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <GitBranch className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-mono font-medium text-foreground">{r.fullName}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5"><span className="text-sm text-muted-foreground">{r.language || "n/a"}</span></td>
                  <td className="px-5 py-3.5"><span className="text-sm text-muted-foreground">{r.isPrivate ? "Private" : "Public"}</span></td>
                  <td className="px-5 py-3.5 text-right"><span className="text-sm font-mono text-foreground">{r.starCount}</span></td>
                  <td className="px-5 py-3.5 text-right"><span className="text-sm font-mono text-foreground">{r.forkCount}</span></td>
                  <td className="px-5 py-3.5 text-right"><span className="text-sm font-mono text-foreground">{r.projectsCount}</span></td>
                  <td className="px-5 py-3.5 text-right"><span className="text-sm font-mono text-foreground">{r.issuesCount}</span></td>
                  <td className="px-5 py-3.5">
                    <StatusBadge
                      status={
                        hasActiveSync
                          ? "syncing"
                          : r.lastSyncAt
                            ? (Date.now() - new Date(r.lastSyncAt).getTime() <= 24 * 60 * 60 * 1000 ? "synced" : "stale")
                            : "stale"
                      }
                    />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <span className="text-xs text-muted-foreground">
                      {r.lastSyncAt ? new Date(r.lastSyncAt).toLocaleString() : "-"}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <a
                      href={`https://github.com/${r.fullName}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex p-1 rounded hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between px-5 py-3 border-t border-border/50">
            <div className="text-xs text-muted-foreground">
              Showing {(currentPage - 1) * PAGE_SIZE + 1}-{Math.min(currentPage * PAGE_SIZE, sorted.length)} of {sorted.length}
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" disabled={currentPage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</Button>
              <span className="text-xs text-muted-foreground">Page {currentPage}/{totalPages}</span>
              <Button size="sm" variant="outline" disabled={currentPage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Next</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Repositories;
