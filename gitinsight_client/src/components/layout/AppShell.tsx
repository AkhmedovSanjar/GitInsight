import { ReactNode, useEffect, useMemo, useState } from "react";
import AppSidebar from "./AppSidebar";
import { cn } from "@/lib/utils";
import { Search, Bell, LogOut } from "lucide-react";
import { useAppConfigStore } from "@/store/useAppConfigStore";
import { useAuthStore } from "@/store/useAuthStore";
import { useNavigate } from "react-router-dom";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { useDashboards, useRepositories } from "@/hooks/useGitInsight";

interface AppShellProps {
  children: ReactNode;
}

const AppShell = ({ children }: AppShellProps) => {
  const [collapsed, setCollapsed] = useState(false);
  const [openSearch, setOpenSearch] = useState(false);
  const apiBaseUrl = useAppConfigStore((state) => state.apiBaseUrl);
  const username = useAuthStore((s) => s.username);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const navigate = useNavigate();
  const repositoriesQuery = useRepositories();
  const dashboardsQuery = useDashboards();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpenSearch((x) => !x);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const quickLinks = useMemo(
    () => [
      { id: "overview", label: "Overview", path: "/" },
      { id: "dashboards", label: "Dashboards", path: "/dashboards" },
      { id: "repositories", label: "Repositories", path: "/repositories" },
      { id: "projects", label: "Projects", path: "/projects" },
      { id: "issues", label: "Issues", path: "/issues" },
      { id: "analytics", label: "Analytics", path: "/analytics" },
      { id: "sync", label: "Sync", path: "/sync" },
      { id: "settings", label: "Settings", path: "/settings" },
    ],
    []
  );

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />

      <div className={cn("transition-all duration-200", collapsed ? "ml-16" : "ml-56")}>
        <header className="h-14 border-b border-border flex items-center justify-between px-6 bg-background/80 backdrop-blur-sm sticky top-0 z-20">
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search repos, issues, dashboards..."
              onFocus={() => setOpenSearch(true)}
              className="bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none w-full"
            />
            <kbd className="hidden sm:inline-flex px-1.5 py-0.5 rounded border border-border text-[10px] text-muted-foreground font-mono">Ctrl+K</kbd>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden md:inline text-[11px] text-muted-foreground font-mono" title={apiBaseUrl}>
              {apiBaseUrl}
            </span>
            <button className="relative p-2 rounded-md hover:bg-accent transition-colors text-muted-foreground hover:text-foreground">
              <Bell className="h-4 w-4" />
            </button>
            <div className="h-7 min-w-7 px-2 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xs font-bold">{(username || "U").slice(0, 2).toUpperCase()}</div>
            <button
              onClick={() => clearAuth()}
              className="p-2 rounded-md hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
              title="Logout"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="p-6">{children}</main>
      </div>

      <CommandDialog open={openSearch} onOpenChange={setOpenSearch}>
        <CommandInput placeholder="Search page, repository, or dashboard..." />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Navigation">
            {quickLinks.map((item) => (
              <CommandItem
                key={item.id}
                value={`${item.label} ${item.path}`}
                onSelect={() => {
                  setOpenSearch(false);
                  navigate(item.path);
                }}
              >
                {item.label}
                <CommandShortcut>{item.path}</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Repositories">
            {(repositoriesQuery.data || []).slice(0, 10).map((repo) => (
              <CommandItem
                key={repo.id}
                value={`${repo.fullName} repository`}
                onSelect={() => {
                  setOpenSearch(false);
                  navigate("/repositories");
                }}
              >
                {repo.fullName}
                <CommandShortcut>repo</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Dashboards">
            {(dashboardsQuery.data || []).slice(0, 10).map((dashboard) => (
              <CommandItem
                key={dashboard.id}
                value={`${dashboard.name} dashboard`}
                onSelect={() => {
                  setOpenSearch(false);
                  navigate(`/dashboards?q=${encodeURIComponent(dashboard.name)}&active=${dashboard.id}&board=${dashboard.id}`);
                }}
              >
                {dashboard.name}
                <CommandShortcut>dashboard</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </div>
  );
};

export default AppShell;
