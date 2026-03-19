import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Building2, CheckCircle2, FileText, FolderOpen, Link2, Save, Search, Shield } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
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
import { cn } from "@/lib/utils";
import { useAppConfigStore } from "@/store/useAppConfigStore";
import { useConnections, useCreateConnection, useDeactivateConnection, useProjects, useRepositories } from "@/hooks/useGitInsight";
import { DataPanel, FilterToolbar, InlineNotice, StatPillRow } from "@/components/layout/PageScaffold";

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
  }, [activeTab, defaultProjectIds, defaultRepositoryIds]);

  const visibleScopeRepos = useMemo(() => {
    const term = repoScopeFilter.trim().toLowerCase();
    if (!term) return repositories;
    return repositories.filter((repo) => repo.fullName.toLowerCase().includes(term) || (repo.language || "").toLowerCase().includes(term));
  }, [repoScopeFilter, repositories]);

  const visibleScopeProjects = useMemo(() => {
    const term = projectScopeFilter.trim().toLowerCase();
    if (!term) return projects;
    return projects.filter((project) => project.title.toLowerCase().includes(term) || (project.repositoryFullName || "").toLowerCase().includes(term) || project.status.toLowerCase().includes(term));
  }, [projectScopeFilter, projects]);

  const toggleScopeId = (current: string[], target: string, setter: (next: string[]) => void) => {
    setter(current.includes(target) ? current.filter((value) => value !== target) : [...current, target]);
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
    <div className="animate-slide-in space-y-4">
      <PageHeader
        eyebrow="Workspace settings"
        title="Settings"
        description="Manage tenant identity, sync connections, default scope, and audit visibility with clearer grouped controls."
        meta={(
          <>
            <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
              <Building2 className="h-3.5 w-3.5 text-primary" />
              Tenant {tenantId || "not configured"}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
              <FolderOpen className="h-3.5 w-3.5 text-primary" />
              {defaultRepositoryIds.length} repos • {defaultProjectIds.length} projects in default scope
            </span>
          </>
        )}
      />

      <StatPillRow
        items={[
          { label: "Connections", value: connectionsQuery.data?.length || 0, tone: "info" },
          { label: "Scoped repos", value: defaultRepositoryIds.length },
          { label: "Scoped projects", value: defaultProjectIds.length },
          { label: "Audit items", value: activeTab === "audit" ? activityQuery.data?.length || 0 : "-", tone: "success" },
        ]}
      />

      <FilterToolbar>
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors",
                activeTab === tab.id ? "border-primary/40 bg-primary/10 text-foreground" : "border-border/70 bg-background/70 text-muted-foreground hover:text-foreground",
              )}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </FilterToolbar>

      {connectionNotice && (
        <InlineNotice
          title="Settings update"
          description={connectionNotice}
          icon={<CheckCircle2 className="h-4 w-4 text-primary" />}
          tone="info"
        />
      )}

      {activeTab === "general" && (
        <div className="grid gap-4 xl:grid-cols-2">
          <DataPanel title="API Endpoint" description="Backend URL used by the client for every workspace request.">
            <div className="space-y-3">
              <label className="block text-sm text-muted-foreground">API Base URL</label>
              <input
                type="text"
                value={apiBaseUrlInput}
                onChange={(event) => setApiBaseUrlInput(event.target.value)}
                className="w-full rounded-2xl border border-border bg-background/80 px-3 py-2.5 text-sm text-foreground"
              />
            </div>
          </DataPanel>
          <DataPanel title="Tenant Identity" description="Sent as the `X-Tenant-Id` header on every request.">
            <div className="space-y-3">
              <label className="block text-sm text-muted-foreground">Tenant ID</label>
              <input
                type="text"
                value={tenantIdInput}
                onChange={(event) => setTenantIdInput(event.target.value)}
                className="w-full rounded-2xl border border-border bg-background/80 px-3 py-2.5 font-mono text-sm text-foreground"
              />
            </div>
          </DataPanel>
          <div className="xl:col-span-2">
            <DataPanel
              title="General Settings"
              description="Save endpoint and tenant changes together so the whole workspace stays in sync."
              actions={(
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
              )}
            >
              <div className="text-sm leading-6 text-muted-foreground">
                These values drive every API request and page-level query in the client. Changes are applied locally as soon as you save.
              </div>
            </DataPanel>
          </div>
        </div>
      )}

      {activeTab === "scope" && (
        <div className="space-y-4">
          <DataPanel title="Default Scope" description="These selections become the default repo and project scope across Overview, Issues, Dashboards, and other scoped pages.">
            <div className="text-sm leading-6 text-muted-foreground">
              Leave both empty if you want every page to show all repositories and projects by default.
            </div>
          </DataPanel>

          <div className="grid gap-4 xl:grid-cols-2">
            <DataPanel title="Repository Scope" description="Search and choose the repositories that should be visible by default.">
              <div className="flex items-center gap-2 rounded-2xl border border-border/70 bg-background/75 px-3 py-2">
                <Search className="h-4 w-4 text-muted-foreground" />
                <input
                  value={repoScopeFilter}
                  onChange={(event) => setRepoScopeFilter(event.target.value)}
                  placeholder="Search repositories..."
                  className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => setScopeRepoIds(repositories.map((repo) => repo.id))}>Select all</Button>
                <Button size="sm" variant="outline" onClick={() => setScopeRepoIds([])}>Clear</Button>
              </div>
              <div className="mt-3 grid max-h-72 gap-2 overflow-auto pr-1">
                {visibleScopeRepos.map((repo) => (
                  <label key={repo.id} className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border px-3 py-2.5", scopeRepoIds.includes(repo.id) ? "border-primary/40 bg-primary/5" : "border-border/70 bg-background/60 hover:bg-accent/30")}>
                    <input type="checkbox" checked={scopeRepoIds.includes(repo.id)} onChange={() => toggleScopeId(scopeRepoIds, repo.id, setScopeRepoIds)} className="mt-0.5" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">{repo.fullName}</div>
                      {repo.language && <div className="text-xs text-muted-foreground">{repo.language}</div>}
                    </div>
                  </label>
                ))}
                {visibleScopeRepos.length === 0 && <div className="text-sm text-muted-foreground">No repositories match your search.</div>}
              </div>
            </DataPanel>

            <DataPanel title="Project Scope" description="Choose default projects that should inform page scope and anomaly queries.">
              <div className="flex items-center gap-2 rounded-2xl border border-border/70 bg-background/75 px-3 py-2">
                <Search className="h-4 w-4 text-muted-foreground" />
                <input
                  value={projectScopeFilter}
                  onChange={(event) => setProjectScopeFilter(event.target.value)}
                  placeholder="Search projects..."
                  className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => setScopeProjectIds(projects.map((project) => project.id))}>Select all</Button>
                <Button size="sm" variant="outline" onClick={() => setScopeProjectIds([])}>Clear</Button>
              </div>
              <div className="mt-3 grid max-h-72 gap-2 overflow-auto pr-1">
                {visibleScopeProjects.map((project) => (
                  <label key={project.id} className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border px-3 py-2.5", scopeProjectIds.includes(project.id) ? "border-primary/40 bg-primary/5" : "border-border/70 bg-background/60 hover:bg-accent/30")}>
                    <input type="checkbox" checked={scopeProjectIds.includes(project.id)} onChange={() => toggleScopeId(scopeProjectIds, project.id, setScopeProjectIds)} className="mt-0.5" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">{project.title}</div>
                      <div className="text-xs text-muted-foreground">{project.repositoryFullName || project.status}</div>
                    </div>
                  </label>
                ))}
                {visibleScopeProjects.length === 0 && <div className="text-sm text-muted-foreground">No projects match your search.</div>}
              </div>
            </DataPanel>
          </div>

          <DataPanel
            title="Save Default Scope"
            description="Persist the selected repository and project defaults for the rest of the workspace."
            actions={(
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" className="gap-1.5" onClick={saveDefaultScope}>
                  <Save className="h-3.5 w-3.5" /> Save default scope
                </Button>
                <Button size="sm" variant="outline" onClick={clearDefaultScope}>Clear defaults</Button>
                {scopeSaved && <span className="inline-flex items-center gap-1 text-xs text-success"><CheckCircle2 className="h-3.5 w-3.5" /> Saved</span>}
              </div>
            )}
          >
            <div className="text-sm leading-6 text-muted-foreground">
              New dashboards, issue exploration, and overview analytics will respect this saved scope automatically.
            </div>
          </DataPanel>
        </div>
      )}

      {activeTab === "connections" && (
        <div className="grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
          <DataPanel title="Add GitHub Connection" description="Save a Personal Access Token used by sync operations and repository discovery.">
            <div className="space-y-3">
              <input
                value={githubLogin}
                onChange={(event) => setGithubLogin(event.target.value)}
                placeholder="GitHub login (optional)"
                className="w-full rounded-2xl border border-border bg-background/80 px-3 py-2.5 text-sm text-foreground"
              />
              <input
                value={githubToken}
                onChange={(event) => setGithubToken(event.target.value)}
                placeholder="GitHub token"
                className="w-full rounded-2xl border border-border bg-background/80 px-3 py-2.5 font-mono text-sm text-foreground"
              />
              <Button
                size="sm"
                disabled={!githubToken || createConnection.isPending}
                onClick={async () => {
                  try {
                    await createConnection.mutateAsync({ token: githubToken, gitHubLogin: githubLogin || undefined });
                    setGithubToken("");
                    setGithubLogin("");
                    setConnectionNotice("GitHub token saved.");
                    toast.success("GitHub connection saved.");
                  } catch (error) {
                    setConnectionNotice(error instanceof Error ? error.message : "Unable to save GitHub token.");
                  }
                }}
              >
                Save GitHub Token
              </Button>
            </div>
          </DataPanel>

          <DataPanel title="Existing Connections" description="Review active connections, scopes, and deactivation options.">
            <div className="space-y-3">
              {(connectionsQuery.data || []).map((connection) => (
                <div key={connection.id} className="flex flex-col gap-3 rounded-[24px] border border-border/60 bg-background/60 p-4 shadow-sm md:flex-row md:items-center md:justify-between">
                  <div className="flex items-center gap-3">
                    <div className="rounded-2xl border border-primary/20 bg-primary/10 p-2 text-primary">
                      <Link2 className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-foreground">{connection.authType}</div>
                      <div className="mt-1 text-xs text-muted-foreground">@{connection.gitHubLogin} • scopes {connection.scopes.join(", ") || "none"}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="text-xs text-muted-foreground">{new Date(connection.createdAt).toLocaleString()}</div>
                    <Button size="sm" variant="outline" disabled={deactivateConnection.isPending} onClick={() => setPendingDeactivateConnectionId(connection.id)}>
                      Deactivate Sync
                    </Button>
                  </div>
                </div>
              ))}
              {connectionsQuery.isLoading && <div className="text-sm text-muted-foreground">Loading connections...</div>}
              {connectionsQuery.isError && <div className="text-sm text-warning">Unable to load connections. Ensure tenant ID and login are correct.</div>}
              {(connectionsQuery.data || []).length === 0 && !connectionsQuery.isLoading && (
                <div className="text-sm text-muted-foreground">No connections have been saved yet.</div>
              )}
            </div>
          </DataPanel>
        </div>
      )}

      {activeTab === "security" && (
        <DataPanel title="Security Settings" description="This product area is still intentionally lightweight, but it should still look and read like a real settings surface.">
          <div className="space-y-3">
            <InlineNotice
              title="Security controls are limited in this build"
              description="Token rotation, role management, and deeper access control policies belong in the full product version."
              icon={<AlertTriangle className="h-4 w-4 text-warning" />}
              tone="warning"
            />
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-[24px] border border-border/60 bg-background/60 p-4">
                <div className="text-sm font-medium text-foreground">Access control</div>
                <div className="mt-1 text-sm leading-6 text-muted-foreground">Tenant isolation is driven by the configured tenant ID and authenticated session.</div>
              </div>
              <div className="rounded-[24px] border border-border/60 bg-background/60 p-4">
                <div className="text-sm font-medium text-foreground">Secrets handling</div>
                <div className="mt-1 text-sm leading-6 text-muted-foreground">GitHub tokens are stored through the connection workflow and are not surfaced back into the UI.</div>
              </div>
            </div>
          </div>
        </DataPanel>
      )}

      {activeTab === "audit" && (
        <DataPanel title="Audit Log" description="Track workspace activity, who initiated it, and when it happened.">
          <div className="space-y-2">
            {activityQuery.isLoading && <div className="text-sm text-muted-foreground">Loading activity...</div>}
            {activityQuery.isError && <div className="text-sm text-warning">Failed to load activity log.</div>}
            {(activityQuery.data ?? []).map((entry) => (
              <div key={entry.id} className="flex items-start gap-3 rounded-[24px] border border-border/60 bg-background/60 px-4 py-3 shadow-sm">
                <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-xs font-bold text-primary">
                  {(entry.performedBy || "S").slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-foreground">
                    <span className="font-medium">{entry.performedBy || "System"}</span>{" "}
                    <span className="text-muted-foreground">{entry.action}</span>{" "}
                    <span className="text-primary">{entry.entityType}</span>
                  </div>
                  {entry.details && <div className="mt-1 truncate text-xs text-muted-foreground">{entry.details}</div>}
                  <div className="mt-1 text-xs text-muted-foreground">{new Date(entry.timestamp).toLocaleString()}</div>
                </div>
              </div>
            ))}
            {(activityQuery.data ?? []).length === 0 && !activityQuery.isLoading && (
              <div className="text-sm text-muted-foreground">No audit log entries found.</div>
            )}
          </div>
        </DataPanel>
      )}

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
                if (!pendingDeactivateConnectionId) return;
                try {
                  await deactivateConnection.mutateAsync(pendingDeactivateConnectionId);
                  setConnectionNotice("Sync deactivated for the selected connection.");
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
