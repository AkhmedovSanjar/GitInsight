import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { FolderKanban, RefreshCw } from "lucide-react";
import { useProjects } from "@/hooks/useGitInsight";

const Projects = () => {
  const projectsQuery = useProjects();
  const projects = projectsQuery.data || [];

  return (
    <div className="animate-slide-in">
      <PageHeader
        title="Projects"
        description="GitHub projects with related repository and issue volume"
        actions={<Button size="sm" className="gap-1.5"><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>}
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

      {projectsQuery.isLoading && <div className="text-sm text-muted-foreground mb-4">Loading projects...</div>}
      {projectsQuery.isError && <div className="text-sm text-destructive mb-4">Failed to load projects.</div>}

      <div className="glass-panel rounded-lg overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Project</th>
              <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Status</th>
              <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Repository</th>
              <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Issues</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => (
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
      </div>
    </div>
  );
};

export default Projects;
