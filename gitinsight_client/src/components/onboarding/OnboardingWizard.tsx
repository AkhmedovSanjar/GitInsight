import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CheckCircle2, ChevronRight, GitBranch, Link2, LayoutDashboard, Loader2, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { useConnections, useCreateConnection, useTriggerSync, useSyncJobs, useRepositories, useCreateDashboard } from "@/hooks/useGitInsight";

const ONBOARDING_KEY = "gitinsight.onboarding.complete";

export function useOnboardingComplete() {
  const connections = useConnections();
  const repos = useRepositories();
  const hasConnection = (connections.data?.length ?? 0) > 0;
  const hasRepos = (repos.data?.length ?? 0) > 0;
  const dismissed = localStorage.getItem(ONBOARDING_KEY) === "true";
  return dismissed || (hasConnection && hasRepos);
}

export function dismissOnboarding() {
  localStorage.setItem(ONBOARDING_KEY, "true");
}

const steps = [
  { id: "connect", label: "Connect GitHub", icon: Link2, description: "Add your GitHub personal access token" },
  { id: "sync", label: "Sync Repos", icon: RefreshCw, description: "Pull your repositories and issues" },
  { id: "dashboard", label: "Create Dashboard", icon: LayoutDashboard, description: "Set up your first analytics view" },
];

interface OnboardingWizardProps {
  onComplete: () => void;
}

export default function OnboardingWizard({ onComplete }: OnboardingWizardProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [githubToken, setGithubToken] = useState("");
  const [githubLogin, setGithubLogin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [dashboardName, setDashboardName] = useState("My First Dashboard");

  const connections = useConnections();
  const createConnection = useCreateConnection();
  const triggerSync = useTriggerSync();
  const syncJobs = useSyncJobs();
  const repos = useRepositories();
  const createDashboard = useCreateDashboard();

  const connectionId = connections.data?.[0]?.id;
  const runningJobs = (syncJobs.data ?? []).filter((j) => j.status === "Running" || j.status === "Pending");
  const completedJobs = (syncJobs.data ?? []).filter((j) => j.status === "Completed");
  const repoList = repos.data ?? [];

  const handleConnect = async () => {
    setError(null);
    try {
      await createConnection.mutateAsync({ token: githubToken, gitHubLogin: githubLogin || undefined });
      setCurrentStep(1);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save token");
    }
  };

  const handleSync = async () => {
    setError(null);
    if (!connectionId) {
      setError("No connection found. Go back and add a token.");
      return;
    }
    try {
      await triggerSync.mutateAsync(connectionId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to trigger sync");
    }
  };

  const handleCreateDashboard = async () => {
    setError(null);
    try {
      await createDashboard.mutateAsync({
        name: dashboardName || "My Dashboard",
        description: "Auto-created during onboarding",
        dashboardType: "Line",
        chartType: "Line",
        issueType: "All",
        labelFilterMode: "AllIssues",
        labelIds: [],
        showContributors: true,
        repositoryIds: repoList.slice(0, 5).map((r) => r.id),
        projectIds: [],
      });
      dismissOnboarding();
      onComplete();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create dashboard");
    }
  };

  const handleSkip = () => {
    dismissOnboarding();
    onComplete();
  };

  return (
    <div className="animate-slide-in max-w-2xl mx-auto py-12">
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center h-12 w-12 rounded-xl bg-primary/10 text-primary mb-4">
          <GitBranch className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-semibold text-foreground">Welcome to GitInsight</h1>
        <p className="text-sm text-muted-foreground mt-1">Let's set up your workspace in 3 quick steps</p>
      </div>

      {/* Step indicators */}
      <div className="flex items-center justify-center gap-2 mb-8">
        {steps.map((step, i) => (
          <div key={step.id} className="flex items-center gap-2">
            <button
              onClick={() => i < currentStep && setCurrentStep(i)}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-colors",
                i === currentStep && "bg-primary text-primary-foreground",
                i < currentStep && "bg-success/20 text-success cursor-pointer",
                i > currentStep && "bg-muted text-muted-foreground"
              )}
            >
              {i < currentStep ? <CheckCircle2 className="h-3.5 w-3.5" /> : <step.icon className="h-3.5 w-3.5" />}
              {step.label}
            </button>
            {i < steps.length - 1 && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
          </div>
        ))}
      </div>

      <div className="glass-panel rounded-xl p-6">
        <h2 className="text-lg font-medium text-foreground mb-1">{steps[currentStep].label}</h2>
        <p className="text-sm text-muted-foreground mb-5">{steps[currentStep].description}</p>

        {/* Step 0: Connect */}
        {currentStep === 0 && (
          <div className="space-y-3">
            <input
              value={githubLogin}
              onChange={(e) => setGithubLogin(e.target.value)}
              placeholder="GitHub username (optional)"
              className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm"
            />
            <input
              value={githubToken}
              onChange={(e) => setGithubToken(e.target.value)}
              placeholder="GitHub personal access token (ghp_...)"
              type="password"
              className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm font-mono"
            />
            <p className="text-xs text-muted-foreground">
              Need a token? Go to GitHub Settings &gt; Developer settings &gt; Personal access tokens &gt; Generate new token. Grant <code className="text-primary">repo</code> scope.
            </p>
            <Button onClick={handleConnect} disabled={!githubToken || createConnection.isPending} className="w-full">
              {createConnection.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Link2 className="h-4 w-4 mr-2" />}
              Connect GitHub
            </Button>
          </div>
        )}

        {/* Step 1: Sync */}
        {currentStep === 1 && (
          <div className="space-y-4">
            {runningJobs.length > 0 ? (
              <div className="flex items-center gap-3 p-4 rounded-md border border-primary/30 bg-primary/5">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                <div>
                  <div className="text-sm font-medium text-foreground">Syncing in progress...</div>
                  <div className="text-xs text-muted-foreground">{runningJobs.length} job(s) running. Repos found so far: {repoList.length}</div>
                </div>
              </div>
            ) : completedJobs.length > 0 && repoList.length > 0 ? (
              <div className="flex items-center gap-3 p-4 rounded-md border border-success/30 bg-success/5">
                <CheckCircle2 className="h-5 w-5 text-success" />
                <div>
                  <div className="text-sm font-medium text-foreground">Sync complete!</div>
                  <div className="text-xs text-muted-foreground">{repoList.length} repositories synced</div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Click below to pull your GitHub repositories, issues, and commits.</p>
            )}

            <div className="flex gap-2">
              <Button onClick={handleSync} disabled={triggerSync.isPending || runningJobs.length > 0} variant={repoList.length > 0 ? "outline" : "default"} className="flex-1">
                <RefreshCw className={cn("h-4 w-4 mr-2", runningJobs.length > 0 && "animate-spin")} />
                {repoList.length > 0 ? "Re-sync" : "Start Sync"}
              </Button>
              {repoList.length > 0 && (
                <Button onClick={() => setCurrentStep(2)} className="flex-1">
                  Next <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Step 2: Dashboard */}
        {currentStep === 2 && (
          <div className="space-y-3">
            <input
              value={dashboardName}
              onChange={(e) => setDashboardName(e.target.value)}
              placeholder="Dashboard name"
              className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm"
            />
            <p className="text-xs text-muted-foreground">
              We'll create a dashboard with your first {Math.min(repoList.length, 5)} repositories. You can customize it later.
            </p>
            <Button onClick={handleCreateDashboard} disabled={createDashboard.isPending} className="w-full">
              {createDashboard.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <LayoutDashboard className="h-4 w-4 mr-2" />}
              Create Dashboard & Finish
            </Button>
          </div>
        )}

        {error && <div className="mt-3 text-xs text-destructive">{error}</div>}

        <div className="mt-4 pt-4 border-t border-border flex justify-between items-center">
          <button onClick={handleSkip} className="text-xs text-muted-foreground hover:text-foreground transition-colors">
            Skip setup
          </button>
          {currentStep > 0 && (
            <button onClick={() => setCurrentStep(currentStep - 1)} className="text-xs text-muted-foreground hover:text-foreground transition-colors">
              Back
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
