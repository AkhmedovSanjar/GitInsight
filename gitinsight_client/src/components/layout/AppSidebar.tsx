import { NavLink as RouterNavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  GitBranch,
  FolderKanban,
  CircleDot,
  BarChart3,
  RefreshCw,
  Settings,
  Folders,
  ChevronLeft,
  Hexagon,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppConfigStore } from "@/store/useAppConfigStore";
import { useAuthStore } from "@/store/useAuthStore";

const baseNavItems = [
  { title: "Overview", path: "/", icon: LayoutDashboard },
  { title: "Dashboards", path: "/dashboards", icon: Folders },
  { title: "Repositories", path: "/repositories", icon: GitBranch },
  { title: "Projects", path: "/projects", icon: FolderKanban },
  { title: "Issues", path: "/issues", icon: CircleDot },
  { title: "Analytics", path: "/analytics", icon: BarChart3 },
  { title: "Sync", path: "/sync", icon: RefreshCw },
  { title: "Settings", path: "/settings", icon: Settings },
];

interface AppSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

const AppSidebar = ({ collapsed, onToggle }: AppSidebarProps) => {
  const location = useLocation();
  const tenantId = useAppConfigStore((state) => state.tenantId);
  const role = useAuthStore((s) => s.role);
  const isPlatformAdmin = useAuthStore((s) => s.isPlatformAdmin);

  const navItems = [...baseNavItems];
  if (role === "Admin" || isPlatformAdmin) {
    navItems.push({ title: "Admin", path: "/admin/pending-users", icon: ShieldCheck });
  }

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 h-screen bg-sidebar border-r border-sidebar-border flex flex-col z-30 transition-all duration-200",
        collapsed ? "w-16" : "w-56"
      )}
    >
      <div className="h-14 flex items-center px-4 border-b border-sidebar-border">
        <Hexagon className="h-6 w-6 text-primary flex-shrink-0" />
        {!collapsed && <span className="ml-2.5 text-base font-semibold text-foreground tracking-tight">GitInsight</span>}
      </div>

      {!collapsed && (
        <div className="px-3 py-3 border-b border-sidebar-border">
          <div className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-sidebar-accent text-xs">
            <div className="h-5 w-5 rounded bg-primary/20 flex items-center justify-center text-primary font-bold text-[10px]">
              T
            </div>
            <span className="text-sidebar-accent-foreground font-medium truncate" title={tenantId || "Tenant not set"}>
              Tenant {(tenantId || "n/a").slice(0, 8)}
            </span>
          </div>
        </div>
      )}

      <nav className="flex-1 py-3 px-2 space-y-0.5 overflow-y-auto">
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
          className="flex items-center justify-center w-full p-2 rounded-md text-sidebar-foreground hover:text-foreground hover:bg-sidebar-accent/50 transition-colors"
        >
          <ChevronLeft className={cn("h-4 w-4 transition-transform", collapsed && "rotate-180")} />
        </button>
      </div>
    </aside>
  );
};

export default AppSidebar;
