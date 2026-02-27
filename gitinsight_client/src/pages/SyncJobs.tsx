import PageHeader from "@/components/layout/PageHeader";
import StatusBadge from "@/components/data-display/StatusBadge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { RefreshCw, Clock, CheckCircle2, XCircle, AlertTriangle, Activity, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCancelSync, useConnections, useSyncJobs, useTriggerSync } from "@/hooks/useGitInsight";
import { useEffect, useMemo, useState } from "react";

const SyncJobs = () => {
  const jobsQuery = useSyncJobs();
  const connectionsQuery = useConnections();
  const triggerSync = useTriggerSync();
  const cancelSync = useCancelSync();
  const [actionError, setActionError] = useState<string | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  const jobs = jobsQuery.data || [];
  const hasActiveSync = jobs.some((x) => {
    const status = x.status.toLowerCase();
    return status === "pending" || status === "running";
  });
  const selectedJob = jobs.find((x) => x.id === selectedJobId) || null;
  const activeJob = useMemo(
    () =>
      jobs
        .filter((x) => {
          const status = x.status.toLowerCase();
          return status === "running" || status === "pending";
        })
        .sort((a, b) => new Date(b.startedAt || 0).getTime() - new Date(a.startedAt || 0).getTime())[0] || null,
    [jobs]
  );

  useEffect(() => {
    const handle = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(handle);
  }, []);

  const finishedJobs = jobs.filter((x) => {
    const status = x.status.toLowerCase();
    return status === "completed" || status === "failed" || status === "cancelled";
  });
  const completedJobs = jobs.filter((x) => x.status.toLowerCase() === "completed");
  const failedJobs = jobs.filter((x) => x.status.toLowerCase() === "failed");
  const lastSuccess = completedJobs
    .filter((x) => x.completedAt)
    .sort((a, b) => new Date(b.completedAt || 0).getTime() - new Date(a.completedAt || 0).getTime())[0];
  const lastFailure = failedJobs
    .filter((x) => x.completedAt)
    .sort((a, b) => new Date(b.completedAt || 0).getTime() - new Date(a.completedAt || 0).getTime())[0];

  const successRate = finishedJobs.length > 0
    ? Math.round((completedJobs.length / finishedJobs.length) * 100)
    : 0;
  const avgDurationMinutes = completedJobs
    .map((x) => {
      if (!x.startedAt || !x.completedAt) {
        return null;
      }

      const durationMs = new Date(x.completedAt).getTime() - new Date(x.startedAt).getTime();
      return durationMs > 0 ? durationMs / 60000 : null;
    })
    .filter((x): x is number => x !== null);
  const avgDuration = avgDurationMinutes.length > 0
    ? `${(avgDurationMinutes.reduce((sum, n) => sum + n, 0) / avgDurationMinutes.length).toFixed(1)}m`
    : "-";

  const counts = {
    completed: jobs.filter((x) => x.status.toLowerCase() === "completed").length,
    running: jobs.filter((x) => x.status.toLowerCase() === "running" || x.status.toLowerCase() === "pending").length,
    failed: jobs.filter((x) => x.status.toLowerCase() === "failed").length,
    cancelled: jobs.filter((x) => x.status.toLowerCase() === "cancelled").length,
  };

  return (
    <div className="animate-slide-in">
      <PageHeader
        title="Sync & Webhooks"
        description="Monitor sync jobs and webhook event processing"
        actions={
          <Button
            size="sm"
            className="gap-1.5"
            disabled={triggerSync.isPending || !connectionsQuery.data?.[0]?.id || hasActiveSync}
            onClick={async () => {
              const connectionId = connectionsQuery.data?.[0]?.id;
              if (connectionId) {
                if (hasActiveSync) {
                  setActionError("A sync is already running. Wait for it to finish or cancel it first.");
                  return;
                }

                try {
                  setActionError(null);
                  await triggerSync.mutateAsync(connectionId);
                } catch (error) {
                  setActionError(error instanceof Error ? error.message : "Unable to start sync.");
                }
              }
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" /> Trigger Sync
          </Button>
        }
      />

      {connectionsQuery.isError && (
        <div className="text-sm text-warning mb-3">No connection available for trigger sync. Configure in Settings/Connections.</div>
      )}
      {actionError && (
        <div className="text-sm text-warning mb-3">{actionError}</div>
      )}

      {activeJob && (
        <div className="glass-panel rounded-lg p-4 mb-4 border border-info/30">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-foreground">Sync in progress</div>
              <div className="text-xs text-muted-foreground">
                Job {activeJob.id.slice(0, 8)} · {activeJob.status} · {activeJob.itemsSynced} items synced
              </div>
            </div>
            <div className="text-sm font-mono text-info">
              {activeJob.startedAt ? `${Math.max(0, Math.floor((now - new Date(activeJob.startedAt).getTime()) / 1000))}s` : "-"}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { icon: CheckCircle2, label: "Completed", value: String(counts.completed), color: "text-success" },
          { icon: RefreshCw, label: "Running/Pending", value: String(counts.running), color: "text-info" },
          { icon: XCircle, label: "Failed", value: String(counts.failed), color: "text-destructive" },
          { icon: Clock, label: "Cancelled", value: String(counts.cancelled), color: "text-warning" },
        ].map((s) => (
          <div key={s.label} className="glass-panel rounded-lg p-4 flex items-center gap-3">
            <s.icon className={cn("h-5 w-5", s.color)} />
            <div>
              <div className="text-xl font-semibold text-foreground">{s.value}</div>
              <div className="text-xs text-muted-foreground">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="glass-panel rounded-lg p-4 mb-6">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-medium text-foreground">Sync Health</h3>
          <div className="text-xs text-muted-foreground">Based on {finishedJobs.length} finished jobs</div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="rounded-md border border-border bg-accent/30 p-3">
            <div className="text-xs text-muted-foreground mb-1">Success Rate</div>
            <div className="text-xl font-semibold text-foreground">{successRate}%</div>
          </div>
          <div className="rounded-md border border-border bg-accent/30 p-3">
            <div className="text-xs text-muted-foreground mb-1">Avg Duration</div>
            <div className="text-xl font-semibold text-foreground">{avgDuration}</div>
          </div>
          <div className="rounded-md border border-border bg-accent/30 p-3">
            <div className="text-xs text-muted-foreground mb-1">Last Success</div>
            <div className="text-sm font-medium text-foreground">{lastSuccess?.completedAt ? new Date(lastSuccess.completedAt).toLocaleString() : "-"}</div>
          </div>
          <div className="rounded-md border border-border bg-accent/30 p-3">
            <div className="text-xs text-muted-foreground mb-1">Last Failure</div>
            <div className="text-sm font-medium text-foreground">{lastFailure?.completedAt ? new Date(lastFailure.completedAt).toLocaleString() : "-"}</div>
          </div>
        </div>
        {lastFailure?.errorMessage && (
          <div className="mt-3 text-xs text-warning flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 mt-0.5" />
            <span>{lastFailure.errorMessage}</span>
          </div>
        )}
      </div>

      <div className="glass-panel rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-border">
          <h3 className="text-sm font-medium text-foreground">Sync Jobs</h3>
        </div>
        <table className="w-full">
          <thead>
            <tr className="border-b border-border/50">
              <th className="text-left text-xs font-medium text-muted-foreground px-5 py-2.5">Job</th>
              <th className="text-left text-xs font-medium text-muted-foreground px-5 py-2.5">Status</th>
              <th className="text-right text-xs font-medium text-muted-foreground px-5 py-2.5">Items</th>
              <th className="text-right text-xs font-medium text-muted-foreground px-5 py-2.5">Started</th>
              <th className="text-right text-xs font-medium text-muted-foreground px-5 py-2.5">Error</th>
              <th className="text-right text-xs font-medium text-muted-foreground px-5 py-2.5">Actions</th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((j) => {
              const status = j.status.toLowerCase();
              const badgeStatus = status === "completed" ? "synced" : status === "running" ? "syncing" : status === "pending" ? "pending" : status === "failed" ? "error" : "stale";

              return (
                <tr key={j.id} className="border-b border-border/30 hover:bg-accent/30 transition-colors">
                  <td className="px-5 py-3"><span className="text-sm font-mono text-foreground">{j.id.slice(0, 8)}</span></td>
                  <td className="px-5 py-3"><StatusBadge status={badgeStatus as any} label={j.status} /></td>
                  <td className="px-5 py-3 text-right"><span className="text-sm font-mono text-foreground">{j.itemsSynced}</span></td>
                  <td className="px-5 py-3 text-right"><span className="text-xs text-muted-foreground">{j.startedAt ? new Date(j.startedAt).toLocaleString() : "-"}</span></td>
                  <td className="px-5 py-3 text-right"><span className="text-xs text-muted-foreground">{j.errorMessage || "-"}</span></td>
                  <td className="px-5 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={() => setSelectedJobId(j.id)}>
                        Details
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={status === "completed" || status === "cancelled" || cancelSync.isPending}
                        onClick={async () => {
                          await cancelSync.mutateAsync(j.id);
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {jobs.length === 0 && (
          <div className="px-5 py-6 text-sm text-muted-foreground flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" /> No sync jobs yet.
          </div>
        )}
      </div>

      <Sheet open={Boolean(selectedJob)} onOpenChange={(open) => setSelectedJobId(open ? selectedJobId : null)}>
        <SheetContent side="right" className="w-[560px] sm:w-[560px]">
          <SheetHeader>
            <SheetTitle>Sync Job Details</SheetTitle>
            <SheetDescription>Inspect status, timing, and error context for this sync run.</SheetDescription>
          </SheetHeader>

          {selectedJob && (
            <div className="mt-6 space-y-4">
              <div className="rounded-md border border-border bg-accent/30 p-4">
                <div className="text-xs text-muted-foreground mb-1">Job ID</div>
                <div className="text-sm font-mono text-foreground break-all">{selectedJob.id}</div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-md border border-border bg-accent/30 p-3">
                  <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1"><Activity className="h-3.5 w-3.5" /> Status</div>
                  <div className="text-sm font-medium text-foreground">{selectedJob.status}</div>
                </div>
                <div className="rounded-md border border-border bg-accent/30 p-3">
                  <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" /> Items Synced</div>
                  <div className="text-sm font-medium text-foreground">{selectedJob.itemsSynced}</div>
                </div>
                <div className="rounded-md border border-border bg-accent/30 p-3">
                  <div className="text-xs text-muted-foreground mb-1">Started At</div>
                  <div className="text-sm font-medium text-foreground">{selectedJob.startedAt ? new Date(selectedJob.startedAt).toLocaleString() : "-"}</div>
                </div>
                <div className="rounded-md border border-border bg-accent/30 p-3">
                  <div className="text-xs text-muted-foreground mb-1">Completed At</div>
                  <div className="text-sm font-medium text-foreground">{selectedJob.completedAt ? new Date(selectedJob.completedAt).toLocaleString() : "-"}</div>
                </div>
              </div>

              <div className="rounded-md border border-border bg-accent/30 p-4">
                <div className="text-xs text-muted-foreground mb-1">Duration</div>
                <div className="text-sm font-medium text-foreground">
                  {selectedJob.startedAt && selectedJob.completedAt
                    ? `${((new Date(selectedJob.completedAt).getTime() - new Date(selectedJob.startedAt).getTime()) / 1000).toFixed(1)}s`
                    : "-"}
                </div>
              </div>

              <div className="rounded-md border border-border bg-accent/30 p-4">
                <div className="text-xs text-muted-foreground mb-1">Error Message</div>
                <div className="text-sm text-foreground whitespace-pre-wrap break-words">{selectedJob.errorMessage || "-"}</div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default SyncJobs;
