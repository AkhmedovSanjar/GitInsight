import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AppShell from "@/components/layout/AppShell";
import Index from "./pages/Index";
import Dashboards from "./pages/Dashboards";
import Repositories from "./pages/Repositories";
import Projects from "./pages/Projects";
import Issues from "./pages/Issues";
import Analytics from "./pages/Analytics";
import SyncJobs from "./pages/SyncJobs";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";
import Login from "./pages/Login";
import AdminPendingUsers from "./pages/AdminPendingUsers";
import { useAuthStore } from "@/store/useAuthStore";

const queryClient = new QueryClient();

const ProtectedLayout = () => {
  const token = useAuthStore((s) => s.accessToken);
  const role = useAuthStore((s) => s.role);
  const isPlatformAdmin = useAuthStore((s) => s.isPlatformAdmin);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  const canAccessAdminQueue = role === "Admin" || isPlatformAdmin;

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Index />} />
        <Route path="/dashboards" element={<Dashboards />} />
        <Route path="/repositories" element={<Repositories />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/issues" element={<Issues />} />
        <Route path="/analytics" element={<Analytics />} />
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
