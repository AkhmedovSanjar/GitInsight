import PageHeader from "@/components/layout/PageHeader";
import StatusBadge from "@/components/data-display/StatusBadge";
import { Button } from "@/components/ui/button";
import { GitBranch, ExternalLink, RefreshCw } from "lucide-react";
import { useRepositories } from "@/hooks/useGitInsight";

const Repositories = () => {
  const repositoriesQuery = useRepositories();

  return (
    <div className="animate-slide-in">
      <PageHeader
        title="Repositories"
        description="Connected GitHub repositories and sync status"
        actions={<Button size="sm" className="gap-1.5"><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>}
      />

      {repositoriesQuery.isLoading && <div className="text-sm text-muted-foreground mb-4">Loading repositories...</div>}
      {repositoriesQuery.isError && <div className="text-sm text-destructive mb-4">Failed to load repositories.</div>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
        <div className="glass-panel rounded-lg p-3">
          <div className="text-xs text-muted-foreground">Repositories</div>
          <div className="text-xl font-semibold text-foreground">{repositoriesQuery.data?.length || 0}</div>
        </div>
        <div className="glass-panel rounded-lg p-3">
          <div className="text-xs text-muted-foreground">Projects linked to repos</div>
          <div className="text-xl font-semibold text-foreground">
            {(repositoriesQuery.data || []).reduce((sum, repo) => sum + repo.projectsCount, 0)}
          </div>
        </div>
        <div className="glass-panel rounded-lg p-3">
          <div className="text-xs text-muted-foreground">Issues in repos</div>
          <div className="text-xl font-semibold text-foreground">
            {(repositoriesQuery.data || []).reduce((sum, repo) => sum + repo.issuesCount, 0)}
          </div>
        </div>
      </div>

      <div className="glass-panel rounded-lg overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Repository</th>
              <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Language</th>
              <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Visibility</th>
              <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Stars</th>
              <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Forks</th>
              <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Projects</th>
              <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Issues</th>
              <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wider px-5 py-3">Sync</th>
              <th className="px-5 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {(repositoriesQuery.data || []).map((r) => (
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
                <td className="px-5 py-3.5"><StatusBadge status="synced" /></td>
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
      </div>
    </div>
  );
};

export default Repositories;
