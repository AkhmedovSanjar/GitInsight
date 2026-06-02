import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AppShell from "@/components/layout/AppShell";
import Index from "./pages/Index";
import Dashboards from "./pages/Dashboards";
import Delivery from "./pages/Delivery";
import CycleInsights from "./pages/CycleInsights";
import Cycles from "./pages/Cycles";
import Repositories from "./pages/Repositories";
import Projects from "./pages/Projects";
import Issues from "./pages/Issues";
import PullRequests from "./pages/PullRequests";
import SyncJobs from "./pages/SyncJobs";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";
import Login from "./pages/Login";
import AdminPendingUsers from "./pages/AdminPendingUsers";
import { useAuthStore } from "@/store/useAuthStore";
import { useSubDashboards } from "@/hooks/useGitInsight";

const LAST_SUBDASHBOARD_KEY = "gitinsight.activeSubDashboard";
const ISSUE_METRICS_SUBDASHBOARD_NAME = "Issue Metrics";

export function getPreferredSubDashboard(
  subDashboards: Array<{ id: string; name: string; isSystemDefault: boolean }>,
  lastVisited: string | null,
) {
  return (lastVisited ? subDashboards.find((item) => item.id === lastVisited) : undefined)
    || subDashboards.find((item) => item.name === ISSUE_METRICS_SUBDASHBOARD_NAME)
    || subDashboards.find((item) => item.isSystemDefault)
    || subDashboards[0];
}

const DashboardsRedirect = () => {
  const subDashboardsQuery = useSubDashboards();
  const subDashboards = subDashboardsQuery.data || [];
  const lastVisited = typeof window !== "undefined" ? window.localStorage.getItem(LAST_SUBDASHBOARD_KEY) : null;
  const preferred = getPreferredSubDashboard(subDashboards, lastVisited);

  if (subDashboardsQuery.isLoading) {
    return <div className="text-sm text-muted-foreground">Loading dashboards...</div>;
  }

  if (!preferred) {
    return <div className="text-sm text-muted-foreground">Preparing dashboard workspaces...</div>;
  }

  return <Navigate to={`/dashboards/${preferred.id}`} replace />;
};

const queryClient = new QueryClient();

const ProtectedLayout = () => {
  const token = useAuthStore((s) => s.accessToken);
  const isPlatformAdmin = useAuthStore((s) => s.isPlatformAdmin);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  const canAccessAdminQueue = isPlatformAdmin;

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Index />} />
        <Route path="/delivery" element={<Delivery />} />
        <Route path="/cycle-insights" element={<CycleInsights />} />
        <Route path="/cycles" element={<Cycles />} />
        <Route path="/dashboards" element={<DashboardsRedirect />} />
        <Route path="/dashboards/:subDashboardId" element={<Dashboards />} />
        <Route path="/repositories" element={<Repositories />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/issues" element={<Issues />} />
        <Route path="/pull-requests" element={<PullRequests />} />
        <Route path="/sync" element={<SyncJobs />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/admin/pending-users" element={canAccessAdminQueue ? <AdminPendingUsers /> : <Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AppShell>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/*" element={<ProtectedLayout />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
