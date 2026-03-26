import { useEffect, useMemo, useState } from "react";
import { NavLink as RouterNavLink, useLocation, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  ChevronLeft,
  CircleDot,
  FolderKanban,
  Folders,
  GitBranch,
  Hexagon,
  LayoutDashboard,
  Pencil,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/sonner";
import { useAppConfigStore } from "@/store/useAppConfigStore";
import { useAuthStore } from "@/store/useAuthStore";
import { useCreateSubDashboard, useSubDashboards, useUpdateSubDashboard } from "@/hooks/useGitInsight";

const LAST_SUBDASHBOARD_KEY = "gitinsight.activeSubDashboard";

const baseNavItems = [
  { title: "Overview", path: "/", icon: LayoutDashboard },
  { title: "Repositories", path: "/repositories", icon: GitBranch },
  { title: "Projects", path: "/projects", icon: FolderKanban },
  { title: "Issues", path: "/issues", icon: CircleDot },
  { title: "Sync", path: "/sync", icon: RefreshCw },
  { title: "Settings", path: "/settings", icon: Settings },
];

interface AppSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

function getNextSubDashboardName(names: string[]) {
  const normalized = new Set(names.map((item) => item.trim().toLowerCase()));
  let index = 1;
  while (normalized.has(`subdashboard ${index}`)) {
    index += 1;
  }

  return `SubDashboard ${index}`;
}

const AppSidebar = ({ collapsed, onToggle }: AppSidebarProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const tenantId = useAppConfigStore((state) => state.tenantId);
  const isPlatformAdmin = useAuthStore((s) => s.isPlatformAdmin);
  const subDashboardsQuery = useSubDashboards();
  const createSubDashboard = useCreateSubDashboard();
  const updateSubDashboard = useUpdateSubDashboard();
  const subDashboards = subDashboardsQuery.data || [];
  const [dashboardsExpanded, setDashboardsExpanded] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const workspaceCount = subDashboards.filter((item) => !item.isSystemDefault).length;

  useEffect(() => {
    if (location.pathname.startsWith("/dashboards")) {
      setDashboardsExpanded(true);
    }
  }, [location.pathname]);

  const currentSubDashboardId = useMemo(() => {
    const match = location.pathname.match(/^\/dashboards\/([^/]+)/);
    return match?.[1] || null;
  }, [location.pathname]);

  const navItems = [...baseNavItems];
  if (isPlatformAdmin) {
    navItems.push({ title: "Admin", path: "/admin/pending-users", icon: ShieldCheck });
  }

  const handleCommitRename = async (subDashboardId: string) => {
    const existing = subDashboards.find((item) => item.id === subDashboardId);
    if (!existing || existing.isSystemDefault) {
      setEditingId(null);
      return;
    }

    const nextName = editingName.trim() || existing.name;
    setEditingId(null);
    setEditingName("");
    if (nextName === existing.name) {
      return;
    }

    try {
      await updateSubDashboard.mutateAsync({ subDashboardId, name: nextName });
      toast.success("SubDashboard renamed", {
        description: `Workspace is now called ${nextName}.`,
      });
    } catch (error) {
      toast.error("Couldn't rename subdashboard", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    }
  };

  const handleCreate = async () => {
    try {
      const created = await createSubDashboard.mutateAsync({
        name: getNextSubDashboardName(subDashboards.map((item) => item.name)),
      });

      if (typeof window !== "undefined") {
        window.localStorage.setItem(LAST_SUBDASHBOARD_KEY, created.id);
      }

      setDashboardsExpanded(true);
      setEditingId(created.id);
      setEditingName(created.name);
      navigate(`/dashboards/${created.id}`);
      toast.success("SubDashboard created", {
        description: "Your new workspace is ready to rename and fill with dashboards.",
      });
    } catch (error) {
      toast.error("Couldn't create subdashboard", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    }
  };

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-30 flex h-screen flex-col border-r border-sidebar-border bg-sidebar/95 backdrop-blur-xl transition-all duration-200",
        collapsed ? "w-16" : "w-64"
      )}
    >
      <div className="flex h-14 items-center border-b border-sidebar-border/80 px-4">
        <Hexagon className="h-6 w-6 text-primary flex-shrink-0" />
        {!collapsed && <span className="ml-2.5 text-base font-semibold text-foreground tracking-tight">GitInsight</span>}
      </div>

      {!collapsed && (
        <div className="border-b border-sidebar-border/80 px-3 py-3">
          <div className="flex items-center gap-2 rounded-xl border border-sidebar-border/70 bg-sidebar-accent/55 px-2.5 py-2 text-xs shadow-sm">
            <div className="h-5 w-5 rounded bg-primary/20 flex items-center justify-center text-primary font-bold text-[10px]">
              T
            </div>
            <span className="text-sidebar-accent-foreground font-medium truncate" title={tenantId || "Tenant not set"}>
              Tenant {(tenantId || "n/a").slice(0, 8)}
            </span>
          </div>
        </div>
      )}

      <nav className="flex-1 py-3 px-2 space-y-1 overflow-y-auto">
        {collapsed ? (
          <RouterNavLink
            to="/dashboards"
            className={cn(
              "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
              location.pathname.startsWith("/dashboards")
                ? "bg-sidebar-accent text-foreground"
                : "text-sidebar-foreground hover:text-foreground hover:bg-sidebar-accent/50"
            )}
          >
            <Folders className={cn("h-4 w-4 flex-shrink-0", location.pathname.startsWith("/dashboards") && "text-primary")} />
          </RouterNavLink>
        ) : (
          <div className="rounded-[22px] border border-sidebar-border/75 bg-sidebar-accent/20 p-2 shadow-[0_14px_30px_-24px_rgba(0,0,0,0.75)]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDashboardsExpanded((current) => !current)}
                className={cn(
                  "flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-semibold transition-colors",
                  location.pathname.startsWith("/dashboards")
                    ? "text-foreground"
                    : "text-sidebar-foreground hover:bg-background/40 hover:text-foreground"
                )}
              >
                <Folders className={cn("h-4 w-4 flex-shrink-0", location.pathname.startsWith("/dashboards") && "text-primary")} />
                <span className="min-w-0 flex-1 truncate text-left">Dashboards</span>
                <span className="inline-flex min-w-6 items-center justify-center rounded-full border border-sidebar-border/70 bg-background/70 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {workspaceCount}
                </span>
                <ChevronDown className={cn("h-4 w-4 flex-shrink-0 transition-transform", dashboardsExpanded && "rotate-180")} />
              </button>
              <button
                type="button"
                onClick={handleCreate}
                disabled={createSubDashboard.isPending}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-sidebar-border/75 bg-background/75 text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:opacity-60"
                title="Create subdashboard"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {dashboardsExpanded && (
              <div className="space-y-1 px-1 pt-2">
                {subDashboards.map((item) => {
                  const isActive = currentSubDashboardId === item.id;
                  const isEditing = editingId === item.id;

                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "group rounded-[18px] border transition-all",
                        isActive
                          ? "border-primary/20 bg-background/85 shadow-[0_0_0_1px_hsl(var(--primary)/0.08)]"
                          : "border-transparent hover:border-sidebar-border/60 hover:bg-background/45"
                      )}
                    >
                      {isEditing ? (
                        <div className="px-2 py-2">
                          <input
                            autoFocus
                            value={editingName}
                            onChange={(event) => setEditingName(event.target.value)}
                            onBlur={() => void handleCommitRename(item.id)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault();
                                void handleCommitRename(item.id);
                              }

                              if (event.key === "Escape") {
                                event.preventDefault();
                                setEditingId(null);
                                setEditingName("");
                              }
                            }}
                            className="w-full rounded-xl border border-primary/40 bg-background px-3 py-2 text-sm text-foreground outline-none ring-1 ring-primary/20"
                          />
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 px-2 py-1.5">
                          <RouterNavLink
                            to={`/dashboards/${item.id}`}
                            onClick={() => {
                              if (typeof window !== "undefined") {
                                window.localStorage.setItem(LAST_SUBDASHBOARD_KEY, item.id);
                              }
                            }}
                            className={cn(
                              "flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-sm transition-colors",
                              isActive
                                ? "text-foreground"
                                : "text-sidebar-foreground hover:text-foreground"
                            )}
                          >
                            <span
                              className={cn(
                                "h-2.5 w-2.5 rounded-full flex-shrink-0",
                                item.isSystemDefault
                                  ? "bg-emerald-400 shadow-[0_0_0_4px_rgba(16,185,129,0.12)]"
                                  : isActive
                                    ? "bg-primary shadow-[0_0_0_4px_hsl(var(--primary)/0.12)]"
                                    : "bg-muted-foreground/55"
                              )}
                            />
                            <div className="flex min-w-0 flex-1 items-center gap-2">
                              <span className="truncate font-medium">{item.name}</span>
                              {item.isSystemDefault && (
                                <span className="inline-flex items-center rounded-full border border-emerald-400/20 bg-emerald-400/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                                  Default
                                </span>
                              )}
                            </div>
                          </RouterNavLink>
                          {!item.isSystemDefault && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(item.id);
                                setEditingName(item.name);
                              }}
                              className={cn(
                                "inline-flex h-8 w-8 items-center justify-center rounded-xl text-muted-foreground transition-all hover:bg-background hover:text-foreground",
                                isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                              )}
                              title="Rename subdashboard"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {!subDashboardsQuery.isLoading && subDashboards.length === 0 && (
                  <div className="rounded-xl border border-dashed border-sidebar-border/80 bg-background/35 px-3 py-3 text-xs text-muted-foreground">
                    No workspaces yet. Use + to create one.
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {navItems.map((item) => {
          const isActive = item.path === "/" ? location.pathname === "/" : location.pathname.startsWith(item.path);
          return (
            <RouterNavLink
              key={item.path}
              to={item.path}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                isActive
                  ? "bg-sidebar-accent text-foreground"
                  : "text-sidebar-foreground hover:text-foreground hover:bg-sidebar-accent/50"
              )}
            >
              <item.icon className={cn("h-4 w-4 flex-shrink-0", isActive && "text-primary")} />
              {!collapsed && <span>{item.title}</span>}
            </RouterNavLink>
          );
        })}
      </nav>

      <div className="p-2 border-t border-sidebar-border">
        <button
          onClick={onToggle}
          className="flex w-full items-center justify-center rounded-xl p-2 text-sidebar-foreground transition-colors hover:bg-sidebar-accent/50 hover:text-foreground"
        >
          <ChevronLeft className={cn("h-4 w-4 transition-transform", collapsed && "rotate-180")} />
        </button>
      </div>
    </aside>
  );
};

export default AppSidebar;
