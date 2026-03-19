import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { gitInsightApi } from "@/services/api/gitInsightApi";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/components/ui/sonner";
import { Building2, Link2, Shield, FileText, Save, CheckCircle2, FolderOpen, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useEffect, useMemo, useState } from "react";
import { useAppConfigStore } from "@/store/useAppConfigStore";
import { useConnections, useCreateConnection, useDeactivateConnection, useProjects, useRepositories } from "@/hooks/useGitInsight";

const tabs = [
  { id: "general", label: "General", icon: Building2 },
  { id: "connections", label: "Connections", icon: Link2 },
  { id: "scope", label: "Default Scope", icon: FolderOpen },
  { id: "security", label: "Security", icon: Shield },
  { id: "audit", label: "Audit Log", icon: FileText },
];

const Settings = () => {
  const [activeTab, setActiveTab] = useState("general");
  const apiBaseUrl = useAppConfigStore((state) => state.apiBaseUrl);
  const tenantId = useAppConfigStore((state) => state.tenantId);
  const setApiBaseUrl = useAppConfigStore((state) => state.setApiBaseUrl);
  const setTenantId = useAppConfigStore((state) => state.setTenantId);
  const defaultRepositoryIds = useAppConfigStore((state) => state.defaultRepositoryIds);
  const defaultProjectIds = useAppConfigStore((state) => state.defaultProjectIds);
  const setDefaultRepositoryIds = useAppConfigStore((state) => state.setDefaultRepositoryIds);
  const setDefaultProjectIds = useAppConfigStore((state) => state.setDefaultProjectIds);
  const [apiBaseUrlInput, setApiBaseUrlInput] = useState(apiBaseUrl);
  const [tenantIdInput, setTenantIdInput] = useState(tenantId);
  const [generalSaved, setGeneralSaved] = useState(false);
  const repositoriesQuery = useRepositories();
  const projectsQuery = useProjects();
  const repositories = repositoriesQuery.data || [];
  const projects = projectsQuery.data || [];
  const [repoScopeFilter, setRepoScopeFilter] = useState("");
  const [projectScopeFilter, setProjectScopeFilter] = useState("");
  const [scopeRepoIds, setScopeRepoIds] = useState<string[]>([]);
  const [scopeProjectIds, setScopeProjectIds] = useState<string[]>([]);
  const [scopeSaved, setScopeSaved] = useState(false);

  const connectionsQuery = useConnections();
  const createConnection = useCreateConnection();
  const deactivateConnection = useDeactivateConnection();
  const [githubToken, setGithubToken] = useState("");
  const [githubLogin, setGithubLogin] = useState("");
  const [connectionNotice, setConnectionNotice] = useState<string | null>(null);
  const [pendingDeactivateConnectionId, setPendingDeactivateConnectionId] = useState<string | null>(null);

  const activityQuery = useQuery({
    queryKey: ["activity"],
    queryFn: () => gitInsightApi.listActivity(0, 50),
    enabled: activeTab === "audit",
  });

  useEffect(() => {
    if (activeTab === "scope") {
      setScopeRepoIds(defaultRepositoryIds);
      setScopeProjectIds(defaultProjectIds);
      setRepoScopeFilter("");
      setProjectScopeFilter("");
    }
  }, [activeTab, defaultRepositoryIds, defaultProjectIds]);

  const visibleScopeRepos = useMemo(() => {
    const term = repoScopeFilter.trim().toLowerCase();
    if (!term) {
      return repositories;
    }

    return repositories.filter((repo) =>
      repo.fullName.toLowerCase().includes(term) ||
      (repo.language || "").toLowerCase().includes(term)
    );
  }, [repoScopeFilter, repositories]);

  const visibleScopeProjects = useMemo(() => {
    const term = projectScopeFilter.trim().toLowerCase();
    if (!term) {
      return projects;
    }

    return projects.filter((project) =>
      project.title.toLowerCase().includes(term) ||
      (project.repositoryFullName || "").toLowerCase().includes(term) ||
      project.status.toLowerCase().includes(term)
    );
  }, [projectScopeFilter, projects]);

  const toggleScopeId = (current: string[], target: string, setter: (next: string[]) => void) => {
    setter(current.includes(target) ? current.filter((x) => x !== target) : [...current, target]);
  };

  const saveDefaultScope = () => {
    setDefaultRepositoryIds(scopeRepoIds);
    setDefaultProjectIds(scopeProjectIds);
    setScopeSaved(true);
    window.setTimeout(() => setScopeSaved(false), 2000);
  };

  const clearDefaultScope = () => {
    setScopeRepoIds([]);
    setScopeProjectIds([]);
    setDefaultRepositoryIds([]);
    setDefaultProjectIds([]);
    setScopeSaved(true);
    window.setTimeout(() => setScopeSaved(false), 2000);
  };

  return (
    <div className="animate-slide-in">
      <PageHeader title="Settings" description="Manage tenant configuration and integrations" />

      <div className="flex gap-6">
        <div className="w-48 flex-shrink-0">
          <nav className="space-y-0.5">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors text-left",
                  activeTab === t.id ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
                )}
              >
                <t.icon className="h-4 w-4" />
                {t.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="flex-1 glass-panel rounded-lg p-6 max-w-2xl">
          {activeTab === "general" && (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-medium text-foreground mb-1">API Base URL</h3>
                <p className="text-xs text-muted-foreground mb-2">Backend URL used by the client (e.g. http://localhost:5055).</p>
                <input
                  type="text"
                  value={apiBaseUrlInput}
                  onChange={(event) => setApiBaseUrlInput(event.target.value)}
                  className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground"
                />
              </div>
              <div>
                <h3 className="text-sm font-medium text-foreground mb-1">Tenant ID</h3>
                <p className="text-xs text-muted-foreground mb-2">Sent as `X-Tenant-Id` header on every request.</p>
                <input
                  type="text"
                  value={tenantIdInput}
                  onChange={(event) => setTenantIdInput(event.target.value)}
                  className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground font-mono"
                />
              </div>
              <div className="flex items-center gap-3">
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={() => {
                    setApiBaseUrl(apiBaseUrlInput.trim());
                    setTenantId(tenantIdInput.trim());
                    setGeneralSaved(true);
                    window.setTimeout(() => setGeneralSaved(false), 2000);
                  }}
                >
                  <Save className="h-3.5 w-3.5" /> Save Changes
                </Button>
                {generalSaved && <span className="inline-flex items-center gap-1 text-xs text-success"><CheckCircle2 className="h-3.5 w-3.5" /> Saved</span>}
              </div>
            </div>
          )}

          {activeTab === "scope" && (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-medium text-foreground mb-1">Default Repository Scope</h3>
                <p className="text-xs text-muted-foreground mb-2">
                  Selected repositories are applied by default in dashboards, issues, overview, and reports.
                </p>
                <input
                  value={repoScopeFilter}
                  onChange={(event) => setRepoScopeFilter(event.target.value)}
                  placeholder="Search repositories..."
                  className="w-full bg-input border border-border rounded-md px-2 py-1.5 text-xs text-foreground mb-2"
                />
                <div className="flex flex-wrap gap-2 mb-2">
                  <Button size="sm" variant="outline" onClick={() => setScopeRepoIds(repositories.map((repo) => repo.id))}>
                    <Search className="h-3.5 w-3.5 mr-1" /> Select all
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setScopeRepoIds([])}>
                    <Search className="h-3.5 w-3.5 mr-1" /> Clear
                  </Button>
                </div>
                <div className="max-h-48 overflow-auto space-y-1 border border-border rounded-md p-2">
                  {visibleScopeRepos.map((repo) => (
                    <label key={repo.id} className="flex items-center gap-2 text-sm text-foreground">
                      <input
                        type="checkbox"
                        checked={scopeRepoIds.includes(repo.id)}
                        onChange={() => toggleScopeId(scopeRepoIds, repo.id, setScopeRepoIds)}
                      />
                      {repo.fullName}
                    </label>
                  ))}
                  {visibleScopeRepos.length === 0 && (
                    <div className="text-xs text-muted-foreground">No repositories match your search.</div>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-medium text-foreground mb-1">Default Project Scope</h3>
                <p className="text-xs text-muted-foreground mb-2">
                  Selected projects are applied by default in relevant pages and saved with your settings.
                </p>
                <input
                  value={projectScopeFilter}
                  onChange={(event) => setProjectScopeFilter(event.target.value)}
                  placeholder="Search projects..."
                  className="w-full bg-input border border-border rounded-md px-2 py-1.5 text-xs text-foreground mb-2"
                />
                <div className="flex flex-wrap gap-2 mb-2">
                  <Button size="sm" variant="outline" onClick={() => setScopeProjectIds(projects.map((project) => project.id))}>
                    <Search className="h-3.5 w-3.5 mr-1" /> Select all
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setScopeProjectIds([])}>
                    <Search className="h-3.5 w-3.5 mr-1" /> Clear
                  </Button>
                </div>
                <div className="max-h-48 overflow-auto space-y-1 border border-border rounded-md p-2">
                  {visibleScopeProjects.map((project) => (
                    <label key={project.id} className="flex items-center gap-2 text-sm text-foreground">
                      <input
                        type="checkbox"
                        checked={scopeProjectIds.includes(project.id)}
                        onChange={() => toggleScopeId(scopeProjectIds, project.id, setScopeProjectIds)}
                      />
                      {project.title}
                    </label>
                  ))}
                  {visibleScopeProjects.length === 0 && (
                    <div className="text-xs text-muted-foreground">No projects match your search.</div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button size="sm" className="gap-1.5" onClick={saveDefaultScope}>
                  <Save className="h-3.5 w-3.5" /> Save default scope for all pages
                </Button>
                <Button size="sm" variant="outline" onClick={clearDefaultScope}>
                  Clear defaults
                </Button>
                {scopeSaved && <span className="inline-flex items-center gap-1 text-xs text-success"><CheckCircle2 className="h-3.5 w-3.5" /> Saved</span>}
              </div>
            </div>
          )}

          {activeTab === "connections" && (
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">GitHub Connections</h3>

              <div className="p-4 rounded-md border border-border bg-accent/30 space-y-3">
                <div className="text-xs text-muted-foreground">Add GitHub Personal Access Token for sync operations.</div>
                <input
                  value={githubLogin}
                  onChange={(e) => setGithubLogin(e.target.value)}
                  placeholder="GitHub login (optional)"
                  className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm"
                />
                <input
                  value={githubToken}
                  onChange={(e) => setGithubToken(e.target.value)}
                  placeholder="GitHub token"
                  className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm font-mono"
                />
                <Button
                  size="sm"
                  disabled={!githubToken || createConnection.isPending}
                  onClick={async () => {
                    try {
                      await createConnection.mutateAsync({ token: githubToken, gitHubLogin: githubLogin || undefined });
                      setGithubToken("");
                      setConnectionNotice("GitHub token saved.");
                    } catch (error) {
                      setConnectionNotice(error instanceof Error ? error.message : "Unable to save GitHub token.");
                    }
                  }}
                >
                  Save GitHub Token
                </Button>
                {connectionNotice && <div className="text-xs text-muted-foreground">{connectionNotice}</div>}
              </div>

              {(connectionsQuery.data || []).map((connection) => (
                <div key={connection.id} className="flex items-center justify-between p-4 rounded-md border border-border bg-accent/30">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-md bg-primary/10 flex items-center justify-center text-primary">
                      <Link2 className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-foreground">{connection.authType}</div>
                      <div className="text-xs text-muted-foreground">@{connection.gitHubLogin} · scopes {connection.scopes.join(", ") || "none"}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-xs text-muted-foreground">{new Date(connection.createdAt).toLocaleString()}</div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={deactivateConnection.isPending}
                      onClick={async () => {
                        setPendingDeactivateConnectionId(connection.id);
                      }}
                    >
                      Deactivate Sync
                    </Button>
                  </div>
                </div>
              ))}
              {connectionsQuery.isLoading && <div className="text-sm text-muted-foreground">Loading connections...</div>}
              {connectionsQuery.isError && <div className="text-sm text-warning">Unable to load connections. Ensure tenant ID and login are correct.</div>}
            </div>
          )}

          {activeTab === "security" && (
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Security Settings</h3>
              <p className="text-sm text-muted-foreground">Configure access controls and token management.</p>
              <div className="text-xs text-muted-foreground italic">Security settings are available in the full version.</div>
            </div>
          )}

          {activeTab === "audit" && (
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Audit Log</h3>
              <p className="text-sm text-muted-foreground mb-3">Track actions performed by team members.</p>
              {activityQuery.isLoading && <div className="text-xs text-muted-foreground">Loading activity...</div>}
              {activityQuery.isError && <div className="text-xs text-warning">Failed to load activity log.</div>}
              <div className="space-y-1">
                {(activityQuery.data ?? []).map((entry) => (
                  <div key={entry.id} className="flex items-start gap-3 py-2 px-3 rounded-md hover:bg-accent/50 transition-colors">
                    <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center text-primary text-[10px] font-bold flex-shrink-0 mt-0.5">
                      {(entry.performedBy || "S").slice(0, 1).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-foreground">
                        <span className="font-medium">{entry.performedBy || "System"}</span>{" "}
                        <span className="text-muted-foreground">{entry.action}</span>{" "}
                        <span className="text-primary">{entry.entityType}</span>
                      </div>
                      {entry.details && <div className="text-[10px] text-muted-foreground truncate">{entry.details}</div>}
                      <div className="text-[10px] text-muted-foreground">{new Date(entry.timestamp).toLocaleString()}</div>
                    </div>
                  </div>
                ))}
                {(activityQuery.data ?? []).length === 0 && !activityQuery.isLoading && (
                  <div className="text-xs text-muted-foreground italic">No audit log entries found.</div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <AlertDialog open={Boolean(pendingDeactivateConnectionId)} onOpenChange={(open) => !open && setPendingDeactivateConnectionId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate Sync Connection?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the selected connection and cancel any active jobs using it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!pendingDeactivateConnectionId) {
                  return;
                }

                try {
                  await deactivateConnection.mutateAsync(pendingDeactivateConnectionId);
                  setConnectionNotice("Sync deactivated for selected connection.");
                  toast.success("Connection deactivated.");
                } catch (error) {
                  const message = error instanceof Error ? error.message : "Unable to deactivate sync.";
                  setConnectionNotice(message);
                  toast.error(message);
                } finally {
                  setPendingDeactivateConnectionId(null);
                }
              }}
            >
              Deactivate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Settings;
