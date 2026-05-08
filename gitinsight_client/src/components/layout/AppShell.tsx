import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import AppSidebar from "./AppSidebar";
import { cn } from "@/lib/utils";
import { Search, Bell, LogOut, Sun, Moon, Monitor, X } from "lucide-react";
import { useThemeStore } from "@/store/useThemeStore";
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
import { useDashboards, useRepositories, useSubDashboards } from "@/hooks/useGitInsight";
import { gitInsightApi } from "@/services/api/gitInsightApi";
import type { SearchResultItem } from "@/services/api/types";
import { GitBranch, LayoutDashboard, CircleDot, FolderKanban } from "lucide-react";
import { useKeyboardShortcuts, shortcuts } from "@/hooks/useKeyboardShortcuts";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useSignalR } from "@/hooks/useSignalR";
import { useNotificationStore } from "@/store/useNotificationStore";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface AppShellProps {
  children: ReactNode;
}

const AppShell = ({ children }: AppShellProps) => {
  const [collapsed, setCollapsed] = useState(false);
  const [openSearch, setOpenSearch] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  useKeyboardShortcuts(() => setShowShortcuts(true));
  useSignalR();
  const { notifications, unreadCount, markAllRead, clearAll } = useNotificationStore();
  const apiBaseUrl = useAppConfigStore((state) => state.apiBaseUrl);
  const username = useAuthStore((s) => s.username);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const navigate = useNavigate();
  const { theme, setTheme } = useThemeStore();

  const cycleTheme = () => {
    const next = theme === "dark" ? "light" : theme === "light" ? "system" : "dark";
    setTheme(next);
  };
  const ThemeIcon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  const repositoriesQuery = useRepositories();
  const dashboardsQuery = useDashboards();
  const subDashboardsQuery = useSubDashboards();

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  const handleSearchChange = useCallback((value: string) => {
    setSearchQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (value.trim().length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }
    setSearchLoading(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const results = await gitInsightApi.search(value.trim());
        setSearchResults(results);
      } catch {
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    }, 300);
  }, []);

  const searchTypeIcon = (type: string) => {
    switch (type) {
      case "repository": return <GitBranch className="h-3.5 w-3.5 text-muted-foreground" />;
      case "dashboard": return <LayoutDashboard className="h-3.5 w-3.5 text-muted-foreground" />;
      case "issue": return <CircleDot className="h-3.5 w-3.5 text-muted-foreground" />;
      case "project": return <FolderKanban className="h-3.5 w-3.5 text-muted-foreground" />;
      default: return null;
    }
  };

  const handleSearchSelect = (item: SearchResultItem) => {
    setOpenSearch(false);
    setSearchQuery("");
    setSearchResults([]);
    switch (item.type) {
      case "repository": navigate("/repositories"); break;
      case "dashboard": {
        const id = encodeURIComponent(item.id);
        const board = encodeURIComponent(item.id);
        const sub = item.subDashboardId ? encodeURIComponent(item.subDashboardId) : null;
        navigate(sub ? `/dashboards/${sub}?active=${id}&board=${board}` : `/dashboards?active=${id}&board=${board}`);
        break;
      }
      case "issue": if (item.url) window.open(item.url, "_blank"); else navigate("/issues"); break;
      case "project": navigate("/projects"); break;
    }
  };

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
      { id: "sync", label: "Sync", path: "/sync" },
      { id: "settings", label: "Settings", path: "/settings" },
    ],
    []
  );
  const subDashboardNameById = useMemo(
    () => new Map((subDashboardsQuery.data || []).map((item) => [item.id, item.name])),
    [subDashboardsQuery.data]
  );

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_hsl(var(--accent)/0.14),_transparent_34%),linear-gradient(180deg,_hsl(var(--background)),_hsl(var(--background)))]">
      <AppSidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />

      <div className={cn("transition-all duration-200", collapsed ? "ml-16" : "ml-64")}>
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border/80 bg-background/78 px-5 backdrop-blur-xl lg:px-6">
          <div className="flex max-w-xl flex-1 items-center gap-2">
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
            <button
              onClick={cycleTheme}
              className="relative p-2 rounded-md hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
              title={`Theme: ${theme}`}
            >
              <ThemeIcon className="h-4 w-4" />
            </button>
            <Popover>
              <PopoverTrigger asChild>
                <button className="relative p-2 rounded-md hover:bg-accent transition-colors text-muted-foreground hover:text-foreground" onClick={markAllRead}>
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-0">
                <div className="flex items-center justify-between px-3 py-2 border-b border-border">
                  <span className="text-sm font-medium text-foreground">Notifications</span>
                  {notifications.length > 0 && (
                    <button onClick={clearAll} className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
                      <X className="h-3 w-3" /> Clear
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="p-4 text-center text-xs text-muted-foreground">No notifications yet</div>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} className={cn("px-3 py-2 border-b border-border/50 last:border-0 text-sm", !n.read && "bg-primary/5")}>
                        <div className="text-foreground text-xs">{n.message}</div>
                        <div className="text-[10px] text-muted-foreground mt-0.5">{new Date(n.timestamp).toLocaleTimeString()}</div>
                      </div>
                    ))
                  )}
                </div>
              </PopoverContent>
            </Popover>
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

        <main className="mx-auto w-full max-w-[1760px] px-5 py-6 lg:px-6">{children}</main>
      </div>

      <Dialog open={showShortcuts} onOpenChange={setShowShortcuts}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Keyboard Shortcuts</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {Object.entries(
              shortcuts.reduce<Record<string, typeof shortcuts>>((acc, s) => {
                (acc[s.category] ??= []).push(s);
                return acc;
              }, {})
            ).map(([category, items]) => (
              <div key={category}>
                <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">{category}</h4>
                <div className="space-y-1.5">
                  {items.map((s) => (
                    <div key={s.keys} className="flex items-center justify-between py-1">
                      <span className="text-sm text-foreground">{s.label}</span>
                      <div className="flex gap-1">
                        {s.keys.split(" ").map((k, i) => (
                          <kbd key={i} className="px-1.5 py-0.5 rounded border border-border bg-muted text-[11px] text-muted-foreground font-mono min-w-[24px] text-center">
                            {k}
                          </kbd>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <CommandDialog open={openSearch} onOpenChange={(open) => { setOpenSearch(open); if (!open) { setSearchQuery(""); setSearchResults([]); } }}>
        <CommandInput placeholder="Search everything... (repos, issues, dashboards, projects)" value={searchQuery} onValueChange={handleSearchChange} />
        <CommandList>
          <CommandEmpty>{searchLoading ? "Searching..." : searchQuery.length >= 2 ? "No results found." : "Type to search across your workspace."}</CommandEmpty>

          {searchResults.length > 0 && (
            <CommandGroup heading="Search Results">
              {searchResults.map((item) => (
                <CommandItem
                  key={`${item.type}-${item.id}`}
                  value={`${item.title} ${item.subtitle || ""} ${item.type}`}
                  onSelect={() => handleSearchSelect(item)}
                  className="flex items-center gap-2"
                >
                  {searchTypeIcon(item.type)}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm truncate">{item.title}</div>
                    {item.subtitle && <div className="text-xs text-muted-foreground truncate">{item.subtitle}</div>}
                  </div>
                  <CommandShortcut>{item.type}</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {!searchQuery && (
            <>
              <CommandGroup heading="Navigation">
                {quickLinks.map((item) => (
                  <CommandItem
                    key={item.id}
                    value={`${item.label} ${item.path}`}
                    onSelect={() => { setOpenSearch(false); navigate(item.path); }}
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
                    onSelect={() => { setOpenSearch(false); navigate("/repositories"); }}
                  >
                    <GitBranch className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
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
                    onSelect={() => { setOpenSearch(false); navigate(`/dashboards/${dashboard.subDashboardId}?active=${dashboard.id}&board=${dashboard.id}`); }}
                  >
                    <LayoutDashboard className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                    <div className="flex-1 min-w-0">
                      <div className="truncate">{dashboard.name}</div>
                      <div className="truncate text-xs text-muted-foreground">{subDashboardNameById.get(dashboard.subDashboardId) || "SubDashboard"}</div>
                    </div>
                    <CommandShortcut>dashboard</CommandShortcut>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}
        </CommandList>
      </CommandDialog>
    </div>
  );
};

export default AppShell;
