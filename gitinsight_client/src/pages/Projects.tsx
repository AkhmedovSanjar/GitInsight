import { useMemo, useState } from "react";
import { ArrowDownAZ, ArrowUpAZ, FolderKanban, Link2, RefreshCw, Search, ShieldCheck } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { DataPanel, FilterToolbar, StatPillRow } from "@/components/layout/PageScaffold";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/PageState";
import { useProjects } from "@/hooks/useGitInsight";
import { toast } from "@/components/ui/sonner";
import { useAppConfigStore } from "@/store/useAppConfigStore";

type SortField = "title" | "status" | "repositoryFullName" | "issuesCount";
type LinkFilter = "all" | "linked" | "unlinked";

const PAGE_SIZE = 10;

const Projects = () => {
  const projectsQuery = useProjects();
  const defaultProjectIds = useAppConfigStore((state) => state.defaultProjectIds);
  const [page, setPage] = useState(1);
  const [sortField, setSortField] = useState<SortField>("title");
  const [sortAsc, setSortAsc] = useState(true);
  const [search, setSearch] = useState("");
  const [linkFilter, setLinkFilter] = useState<LinkFilter>("all");

  const projects = useMemo(() => {
    const scopeIds = new Set(defaultProjectIds);
    if (scopeIds.size === 0) {
      return projectsQuery.data || [];
    }

    return (projectsQuery.data || []).filter((project) => scopeIds.has(project.id));
  }, [defaultProjectIds, projectsQuery.data]);

  const filteredProjects = useMemo(() => {
    const term = search.trim().toLowerCase();
    return projects.filter((project) => {
      const matchesSearch = !term || project.title.toLowerCase().includes(term) || (project.repositoryFullName || "").toLowerCase().includes(term) || project.status.toLowerCase().includes(term);
      const isLinked = Boolean(project.repositoryId);
      const matchesLink = linkFilter === "all" || (linkFilter === "linked" ? isLinked : !isLinked);
      return matchesSearch && matchesLink;
    });
  }, [linkFilter, projects, search]);

  const sorted = useMemo(() => {
    const list = [...filteredProjects];
    list.sort((a, b) => {
      const left = a[sortField];
      const right = b[sortField];
      const result = String(left ?? "").localeCompare(String(right ?? ""), undefined, { numeric: true, sensitivity: "base" });
      return sortAsc ? result : -result;
    });
    return list;
  }, [filteredProjects, sortAsc, sortField]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const linkedCount = projects.filter((project) => Boolean(project.repositoryId)).length;

  return (
    <div className="animate-slide-in space-y-4">
      <PageHeader
        eyebrow="Project workspace"
        title="Projects"
        description="Track project boards, linked repositories, and issue load without leaving the scoped workspace."
        meta={(
          <>
            <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              {defaultProjectIds.length > 0 ? `${defaultProjectIds.length} projects scoped from Settings` : "Showing all projects"}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
              <Link2 className="h-3.5 w-3.5 text-primary" />
              {linkedCount} linked to repositories
            </span>
          </>
        )}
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

      <StatPillRow
        items={[
          { label: "Projects", value: projects.length, tone: "info" },
          { label: "Linked repos", value: linkedCount },
          { label: "Unlinked", value: projects.length - linkedCount, tone: "warning" },
          { label: "Issues in scope", value: projects.reduce((sum, project) => sum + project.issuesCount, 0) },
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
                placeholder="Search projects, statuses, or linked repos..."
                className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {(["all", "linked", "unlinked"] as const).map((value) => (
                <Button
                  key={value}
                  size="sm"
                  variant={linkFilter === value ? "default" : "outline"}
                  onClick={() => {
                    setLinkFilter(value);
                    setPage(1);
                  }}
                >
                  {value === "all" ? "All projects" : value[0].toUpperCase() + value.slice(1)}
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
              <option value="title">Sort by project</option>
              <option value="status">Sort by status</option>
              <option value="repositoryFullName">Sort by repository</option>
              <option value="issuesCount">Sort by issues</option>
            </select>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setSortAsc((current) => !current)}>
              {sortAsc ? <ArrowUpAZ className="h-3.5 w-3.5" /> : <ArrowDownAZ className="h-3.5 w-3.5" />}
              {sortAsc ? "Ascending" : "Descending"}
            </Button>
          </div>
        </div>
      </FilterToolbar>

      {projectsQuery.isLoading && <LoadingState title="Loading projects" description="Fetching GitHub projects and linked metadata." />}
      {projectsQuery.isError && <ErrorState title="Failed to load projects" description="Check sync health and connection settings." onRetry={() => projectsQuery.refetch()} />}
      {!projectsQuery.isLoading && !projectsQuery.isError && sorted.length === 0 && (
        <EmptyState title="No projects found" description="Adjust the search or scope filters, or run a sync to populate projects." />
      )}

      {sorted.length > 0 && (
        <DataPanel
          title="Project Boards"
          description="The desktop table stays optimized for scanning, while mobile switches to project cards with the same metadata."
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
                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Project</th>
                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Status</th>
                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Repository</th>
                  <th className="px-5 py-3 text-right text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Issues</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((project) => (
                  <tr key={project.id} className="border-b border-border/40 bg-card/40 transition-colors hover:bg-accent/25">
                    <td className="px-5 py-4">
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 rounded-2xl border border-border/70 bg-background/70 p-2 text-primary">
                          <FolderKanban className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-foreground">{project.title}</div>
                          <div className="mt-1 text-xs text-muted-foreground">{project.gitHubNodeId}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="inline-flex rounded-full border border-border/70 bg-background/70 px-2.5 py-1 text-xs text-muted-foreground">
                        {project.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-sm text-muted-foreground">{project.repositoryFullName || "Not linked to a repository"}</td>
                    <td className="px-5 py-4 text-right text-sm font-medium text-foreground">{project.issuesCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 md:hidden">
            {paged.map((project) => (
              <div key={project.id} className="rounded-[24px] border border-border/60 bg-background/60 p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-foreground">{project.title}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{project.gitHubNodeId}</div>
                  </div>
                  <span className="inline-flex rounded-full border border-border/70 bg-card/70 px-2.5 py-1 text-xs text-muted-foreground">
                    {project.status}
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-2xl border border-border/60 bg-card/60 p-3">
                    <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Repository</div>
                    <div className="mt-1 font-medium text-foreground">{project.repositoryFullName || "Not linked"}</div>
                  </div>
                  <div className="rounded-2xl border border-border/60 bg-card/60 p-3">
                    <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Issues</div>
                    <div className="mt-1 font-semibold text-foreground">{project.issuesCount}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </DataPanel>
      )}
    </div>
  );
};

export default Projects;
