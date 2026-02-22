import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import AppShell from "@/components/layout/AppShell";
import Index from "./pages/Index";
import Dashboards from "./pages/Dashboards";
import Repositories from "./pages/Repositories";
import Issues from "./pages/Issues";
import Analytics from "./pages/Analytics";
import SyncJobs from "./pages/SyncJobs";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AppShell>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/dashboards" element={<Dashboards />} />
            <Route path="/repositories" element={<Repositories />} />
            <Route path="/issues" element={<Issues />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/sync" element={<SyncJobs />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
