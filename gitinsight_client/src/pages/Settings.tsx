import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Building2, CheckCircle2, FileText, FolderOpen, Globe, Link2, RefreshCw, Save, Search, Shield, Tags } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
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
import {
  useAvailableOrganizations,
  useClassificationSettings,
  useConnections,
  useCreateConnection,
  useDeactivateConnection,
  useOrganizationScope,
  useProjects,
  useRepositories,
  useUpdateClassificationSettings,
  useUpdateOrganizationScope,
} from "@/hooks/useGitInsight";
import { DataPanel, FilterToolbar, InlineNotice, StatPillRow } from "@/components/layout/PageScaffold";

const tabs = [
  { id: "general", label: "General", icon: Building2 },
  { id: "connections", label: "Connections", icon: Link2 },
  { id: "organizations", label: "Organizations", icon: Globe },
  { id: "scope", label: "Default Scope", icon: FolderOpen },
  { id: "classification", label: "Classification", icon: Tags },
  { id: "security", label: "Security", icon: Shield },
  { id: "audit", label: "Audit Log", icon: FileText },
];

interface ClassificationFormState {
  bugLabels: string;
  taskLabels: string;
  featureLabels: string;
  bugFallbackEnabled: boolean;
  bugFallbackKeywords: string;
  priorityP0Label: string;
  priorityP1Label: string;
  priorityP2Label: string;
}

const blankClassification: ClassificationFormState = {
  bugLabels: "",
  taskLabels: "",
  featureLabels: "",
  bugFallbackEnabled: true,
  bugFallbackKeywords: "",
  priorityP0Label: "p0",
  priorityP1Label: "p1",
  priorityP2Label: "p2",
};

function csvToArray(value: string): string[] {
  return value
    .split(/[\n,]+/)
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
}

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

  const classificationQuery = useClassificationSettings();
  const updateClassification = useUpdateClassificationSettings();
  const [classificationForm, setClassificationForm] = useState<ClassificationFormState>(blankClassification);
  const [classificationSaved, setClassificationSaved] = useState(false);

  useEffect(() => {
    if (activeTab === "classification" && classificationQuery.data) {
      setClassificationForm({
        bugLabels: classificationQuery.data.bugLabels.join(", "),
        taskLabels: classificationQuery.data.taskLabels.join(", "),
        featureLabels: classificationQuery.data.featureLabels.join(", "),
        bugFallbackEnabled: classificationQuery.data.bugFallbackEnabled,
        bugFallbackKeywords: classificationQuery.data.bugFallbackKeywords.join(", "),
        priorityP0Label: classificationQuery.data.priorityP0Label,
        priorityP1Label: classificationQuery.data.priorityP1Label,
        priorityP2Label: classificationQuery.data.priorityP2Label,
      });
    }
  }, [activeTab, classificationQuery.data]);

  const saveClassification = async () => {
    await updateClassification.mutateAsync({
      bugLabels: csvToArray(classificationForm.bugLabels),
      taskLabels: csvToArray(classificationForm.taskLabels),
      featureLabels: csvToArray(classificationForm.featureLabels),
      bugFallbackEnabled: classificationForm.bugFallbackEnabled,
      bugFallbackKeywords: csvToArray(classificationForm.bugFallbackKeywords),
      priorityP0Label: classificationForm.priorityP0Label.trim().toLowerCase() || "p0",
      priorityP1Label: classificationForm.priorityP1Label.trim().toLowerCase() || "p1",
      priorityP2Label: classificationForm.priorityP2Label.trim().toLowerCase() || "p2",
    });
    setClassificationSaved(true);
    window.setTimeout(() => setClassificationSaved(false), 2000);
  };

  // Organizations tab — restrict every read (repos, dashboards, delivery, sync) to the chosen GitHub orgs.
  const orgScopeQuery = useOrganizationScope();
  const availableOrgsQuery = useAvailableOrganizations(activeTab === "organizations");
  const updateOrgScope = useUpdateOrganizationScope();
  const [selectedOrgs, setSelectedOrgs] = useState<string[]>([]);
  const [orgScopeSaved, setOrgScopeSaved] = useState(false);

  useEffect(() => {
    if (activeTab === "organizations" && orgScopeQuery.data) {
      setSelectedOrgs(orgScopeQuery.data.selectedOrganizations ?? []);
    }
  }, [activeTab, orgScopeQuery.data]);

  const toggleOrg = (org: string) =>
    setSelectedOrgs((current) =>
      current.includes(org) ? current.filter((value) => value !== org) : [...current, org],
    );

  const saveOrgScope = async () => {
    await updateOrgScope.mutateAsync({ selectedOrganizations: selectedOrgs });
    setOrgScopeSaved(true);
    window.setTimeout(() => setOrgScopeSaved(false), 2000);
  };

  const clearOrgScope = async () => {
    setSelectedOrgs([]);
    await updateOrgScope.mutateAsync({ selectedOrganizations: [] });
    setOrgScopeSaved(true);
    window.setTimeout(() => setOrgScopeSaved(false), 2000);
  };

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

      {activeTab === "organizations" && (
        <div className="space-y-4">
          <DataPanel
            title="GitHub organizations"
            description="Pick which orgs the workspace tracks. Once saved, sync, repos, dashboards, Delivery, and Cycle Insights all stay scoped to repos owned by these orgs."
          >
            <div className="space-y-4">
              {orgScopeSaved && (
                <InlineNotice
                  title="Organization scope saved"
                  description="Sync, dashboards, Delivery, and Cycle Insights will refresh to show only the selected orgs."
                  icon={<CheckCircle2 className="h-4 w-4 text-primary" />}
                  tone="success"
                />
              )}

              {(connectionsQuery.data?.length ?? 0) === 0 ? (
                <InlineNotice
                  title="No GitHub connection"
                  description="Add a Personal Access Token from the Connections tab first — the available orgs come from that token."
                  icon={<AlertTriangle className="h-4 w-4 text-amber-400" />}
                  tone="warning"
                />
              ) : availableOrgsQuery.isLoading ? (
                <div className="rounded-2xl border border-border/60 bg-background/40 px-4 py-6 text-center text-sm text-muted-foreground">
                  Loading organizations from GitHub…
                </div>
              ) : availableOrgsQuery.isError ? (
                <InlineNotice
                  title="Couldn't load organizations"
                  description={(availableOrgsQuery.error as Error)?.message ?? "GitHub API call failed. Check the PAT scope (read:org) and try again."}
                  icon={<AlertTriangle className="h-4 w-4 text-rose-400" />}
                  tone="warning"
                />
              ) : (availableOrgsQuery.data?.length ?? 0) === 0 ? (
                <InlineNotice
                  title="No organizations visible"
                  description="The PAT didn't return any orgs. Make sure the token has the read:org scope and you're a member of at least one organization."
                  icon={<AlertTriangle className="h-4 w-4 text-amber-400" />}
                  tone="warning"
                />
              ) : (
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {availableOrgsQuery.data!.map((org) => {
                    const checked = selectedOrgs.includes(org);
                    return (
                      <label
                        key={org}
                        className={cn(
                          "flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition-colors cursor-pointer",
                          checked
                            ? "border-primary/40 bg-primary/10 text-foreground"
                            : "border-border/70 bg-background/60 text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleOrg(org)}
                          className="h-4 w-4 rounded border-border/70 bg-background"
                        />
                        <Globe className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium text-foreground">{org}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
                <Button onClick={saveOrgScope} disabled={updateOrgScope.isPending}>
                  <Save className="mr-2 h-4 w-4" />
                  {updateOrgScope.isPending ? "Saving…" : "Save selection"}
                </Button>
                <Button variant="outline" onClick={() => availableOrgsQuery.refetch()} disabled={availableOrgsQuery.isFetching}>
                  <RefreshCw className={cn("mr-2 h-4 w-4", availableOrgsQuery.isFetching && "animate-spin")} />
                  Refresh from GitHub
                </Button>
                {selectedOrgs.length > 0 && (
                  <Button variant="ghost" onClick={clearOrgScope} disabled={updateOrgScope.isPending}>
                    Clear (track all orgs from token)
                  </Button>
                )}
                <span className="ml-auto text-xs text-muted-foreground">
                  {selectedOrgs.length === 0
                    ? "No filter set — all orgs the PAT can see are tracked."
                    : `${selectedOrgs.length} organization${selectedOrgs.length === 1 ? "" : "s"} selected.`}
                </span>
              </div>
            </div>
          </DataPanel>
        </div>
      )}

      {activeTab === "classification" && (
        <div className="space-y-4">
          <DataPanel
            title="Issue classification rules"
            description="Decides whether each GitHub issue is a feature, bug, or task. Precedence: feature > bug > heuristic-bug > task. Settings are tenant-shared."
          >
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="grid gap-1.5">
                <Label>Feature labels</Label>
                <Textarea
                  rows={3}
                  value={classificationForm.featureLabels}
                  onChange={(event) => setClassificationForm((prev) => ({ ...prev, featureLabels: event.target.value }))}
                  placeholder="type:feature"
                />
                <span className="text-xs text-muted-foreground">Comma- or newline-separated. Lowercased on save.</span>
              </div>
              <div className="grid gap-1.5">
                <Label>Bug labels</Label>
                <Textarea
                  rows={3}
                  value={classificationForm.bugLabels}
                  onChange={(event) => setClassificationForm((prev) => ({ ...prev, bugLabels: event.target.value }))}
                  placeholder="type:bug"
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Task labels</Label>
                <Textarea
                  rows={3}
                  value={classificationForm.taskLabels}
                  onChange={(event) => setClassificationForm((prev) => ({ ...prev, taskLabels: event.target.value }))}
                  placeholder="type:task"
                />
              </div>
            </div>
          </DataPanel>

          <DataPanel
            title="Bug fallback heuristic"
            description="When no explicit bug label is present, treat issues with these label keywords as bugs. Useful for legacy issues that pre-date label policy."
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <Switch
                  id="bug-fallback"
                  checked={classificationForm.bugFallbackEnabled}
                  onCheckedChange={(checked) => setClassificationForm((prev) => ({ ...prev, bugFallbackEnabled: checked }))}
                />
                <Label htmlFor="bug-fallback">Enable fallback heuristic</Label>
              </div>
              <Textarea
                rows={2}
                disabled={!classificationForm.bugFallbackEnabled}
                value={classificationForm.bugFallbackKeywords}
                onChange={(event) => setClassificationForm((prev) => ({ ...prev, bugFallbackKeywords: event.target.value }))}
                placeholder="regression, customer-reported, error-log"
              />
            </div>
          </DataPanel>

          <DataPanel
            title="Priority labels"
            description="Map your label naming to the P0/P1/P2 buckets shown on the Delivery dashboard."
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="grid gap-1.5">
                <Label htmlFor="p0-label">P0 label</Label>
                <Input
                  id="p0-label"
                  value={classificationForm.priorityP0Label}
                  onChange={(event) => setClassificationForm((prev) => ({ ...prev, priorityP0Label: event.target.value }))}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="p1-label">P1 label</Label>
                <Input
                  id="p1-label"
                  value={classificationForm.priorityP1Label}
                  onChange={(event) => setClassificationForm((prev) => ({ ...prev, priorityP1Label: event.target.value }))}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="p2-label">P2 label</Label>
                <Input
                  id="p2-label"
                  value={classificationForm.priorityP2Label}
                  onChange={(event) => setClassificationForm((prev) => ({ ...prev, priorityP2Label: event.target.value }))}
                />
              </div>
            </div>
          </DataPanel>

          <DataPanel
            title="Save classification rules"
            description="Updates take effect on the next Delivery dashboard fetch."
            actions={(
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" className="gap-1.5" onClick={saveClassification} disabled={updateClassification.isPending}>
                  <Save className="h-3.5 w-3.5" /> Save rules
                </Button>
                {classificationSaved && (
                  <span className="inline-flex items-center gap-1 text-xs text-success">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Saved
                  </span>
                )}
              </div>
            )}
          >
            <div className="text-sm leading-6 text-muted-foreground">
              The defaults match the <span className="font-mono">type:feature / type:bug / type:task</span> labels added by the Excel concept's <span className="font-mono">setup-labels.sh</span>.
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
