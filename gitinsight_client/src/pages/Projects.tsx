import { useMemo, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { FolderKanban, RefreshCw, ArrowDownAZ, ArrowUpAZ } from "lucide-react";
import { useProjects } from "@/hooks/useGitInsight";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/PageState";
import { toast } from "@/components/ui/sonner";
import { useAppConfigStore } from "@/store/useAppConfigStore";

type SortField = "title" | "status" | "repositoryFullName" | "issuesCount";
const PAGE_SIZE = 10;

const Projects = () => {
  const projectsQuery = useProjects();
  const defaultProjectIds = useAppConfigStore((state) => state.defaultProjectIds);
  const [page, setPage] = useState(1);
  const [sortField, setSortField] = useState<SortField>("title");
  const [sortAsc, setSortAsc] = useState(true);
  const projects = useMemo(() => {
    const scopeIds = new Set(defaultProjectIds);
    if (scopeIds.size === 0) {
      return projectsQuery.data || [];
    }

    return (projectsQuery.data || []).filter((project) => scopeIds.has(project.id));
  }, [defaultProjectIds, projectsQuery.data]);

  const sorted = useMemo(() => {
    const list = [...projects];
    list.sort((a, b) => {
      const left = a[sortField];
      const right = b[sortField];
      const result = String(left ?? "").localeCompare(String(right ?? ""), undefined, { numeric: true, sensitivity: "base" });
      return sortAsc ? result : -result;
    });
    return list;
  }, [projects, sortAsc, sortField]);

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

  return (
    <div className="animate-slide-in">
      <PageHeader
        title="Projects"
        description="GitHub projects with related repository and issue volume"
        actions={(
          <Button
            size="sm"
            className="gap-1.5"
            onClick={async () => {
              await projectsQuery.refetch();
              toast.success("Projects refreshed.");
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        )}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
        <div className="glass-panel rounded-lg p-3">
          <div className="text-xs text-muted-foreground">Projects</div>
          <div className="text-xl font-semibold text-foreground">{projects.length}</div>
        </div>
        <div className="glass-panel rounded-lg p-3">
          <div className="text-xs text-muted-foreground">Linked Repositories</div>
          <div className="text-xl font-semibold text-foreground">{projects.filter((x) => !!x.repositoryId).length}</div>
        </div>
        <div className="glass-panel rounded-lg p-3">
          <div className="text-xs text-muted-foreground">Issues in linked repos</div>
          <div className="text-xl font-semibold text-foreground">{projects.reduce((sum, x) => sum + x.issuesCount, 0)}</div>
        </div>
      </div>

      {projectsQuery.isLoading && (
        <div className="mb-4">
          <LoadingState title="Loading projects" description="Fetching project boards and metadata." />
        </div>
      )}
      {projectsQuery.isError && (
        <div className="mb-4">
          <ErrorState title="Failed to load projects" description="Check sync and connection settings." onRetry={() => projectsQuery.refetch()} />
        </div>
      )}

      {!projectsQuery.isLoading && !projectsQuery.isError && projects.length === 0 && (
        <EmptyState title="No projects yet" description="Projects appear after a successful sync." />
      )}

      {projects.length > 0 && (
        <div className="glass-panel rounded-lg overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">
                  <button className="inline-flex items-center gap-1" onClick={() => toggleSort("title")}>
                    Project {sortField === "title" && sortIcon}
                  </button>
                </th>
                <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">
                  <button className="inline-flex items-center gap-1" onClick={() => toggleSort("status")}>
                    Status {sortField === "status" && sortIcon}
                  </button>
                </th>
                <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">
                  <button className="inline-flex items-center gap-1" onClick={() => toggleSort("repositoryFullName")}>
                    Repository {sortField === "repositoryFullName" && sortIcon}
                  </button>
                </th>
                <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">
                  <button className="inline-flex items-center gap-1" onClick={() => toggleSort("issuesCount")}>
                    Issues {sortField === "issuesCount" && sortIcon}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {paged.map((project) => (
                <tr key={project.id} className="border-b border-border/50 hover:bg-accent/30 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <FolderKanban className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <div className="text-sm text-foreground">{project.title}</div>
                        <div className="text-xs text-muted-foreground">{project.gitHubNodeId}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5"><span className="text-sm text-muted-foreground">{project.status}</span></td>
                  <td className="px-5 py-3.5"><span className="text-sm text-muted-foreground">{project.repositoryFullName || "Not linked"}</span></td>
                  <td className="px-5 py-3.5 text-right"><span className="text-sm font-mono text-foreground">{project.issuesCount}</span></td>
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

export default Projects;
