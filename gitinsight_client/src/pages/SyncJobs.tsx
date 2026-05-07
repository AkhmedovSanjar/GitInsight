import { useEffect, useMemo, useState } from "react";
import { Activity, AlertTriangle, CheckCircle2, Clock, RefreshCw, ShieldCheck, XCircle } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import StatusBadge from "@/components/data-display/StatusBadge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DataPanel, InlineNotice, StatPillRow } from "@/components/layout/PageScaffold";
import { useCancelSync, useConnections, useSyncJobs, useTriggerSync } from "@/hooks/useGitInsight";
import { cn } from "@/lib/utils";

const SyncJobs = () => {
  const jobsQuery = useSyncJobs();
  const connectionsQuery = useConnections();
  const triggerSync = useTriggerSync();
  const cancelSync = useCancelSync();
  const [actionError, setActionError] = useState<string | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  const jobs = jobsQuery.data || [];
  const hasActiveSync = jobs.some((job) => {
    const status = job.status.toLowerCase();
    return status === "pending" || status === "running";
  });
  const selectedJob = jobs.find((job) => job.id === selectedJobId) || null;
  const activeJob = useMemo(
    () =>
      jobs
        .filter((job) => {
          const status = job.status.toLowerCase();
          return status === "running" || status === "pending";
        })
        .sort((left, right) => new Date(right.startedAt || 0).getTime() - new Date(left.startedAt || 0).getTime())[0] || null,
    [jobs],
  );

  useEffect(() => {
    const handle = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(handle);
  }, []);

  // Centralized status constants — backend ships these as PascalCase
  // (SyncStatus enum names). Comparison after a single .toLowerCase() so
  // a typo in any literal becomes a TS error.
  const SYNC_STATUS = {
    pending: "pending",
    running: "running",
    completed: "completed",
    failed: "failed",
    cancelled: "cancelled",
    partial: "partial",
  } as const;
  type SyncStatusLower = typeof SYNC_STATUS[keyof typeof SYNC_STATUS];
  const isStatus = (job: { status: string }, target: SyncStatusLower) =>
    job.status.toLowerCase() === target;
  const isFinished = (job: { status: string }) => {
    const s = job.status.toLowerCase();
    return s === SYNC_STATUS.completed || s === SYNC_STATUS.failed || s === SYNC_STATUS.cancelled;
  };

  const finishedJobs = jobs.filter(isFinished);
  const completedJobs = jobs.filter((job) => isStatus(job, SYNC_STATUS.completed));
  const failedJobs = jobs.filter((job) => isStatus(job, SYNC_STATUS.failed));
  const lastSuccess = completedJobs.filter((job) => job.completedAt).sort((left, right) => new Date(right.completedAt || 0).getTime() - new Date(left.completedAt || 0).getTime())[0];
  const lastFailure = failedJobs.filter((job) => job.completedAt).sort((left, right) => new Date(right.completedAt || 0).getTime() - new Date(left.completedAt || 0).getTime())[0];
  const successRate = finishedJobs.length > 0 ? Math.round((completedJobs.length / finishedJobs.length) * 100) : 0;
  const avgDurationMinutes = completedJobs
    .map((job) => {
      if (!job.startedAt || !job.completedAt) return null;
      const durationMs = new Date(job.completedAt).getTime() - new Date(job.startedAt).getTime();
      return durationMs > 0 ? durationMs / 60000 : null;
    })
    .filter((value): value is number => value !== null);
  const avgDuration = avgDurationMinutes.length > 0 ? `${(avgDurationMinutes.reduce((sum, value) => sum + value, 0) / avgDurationMinutes.length).toFixed(1)}m` : "-";
  const counts = {
    completed: completedJobs.length,
    running: jobs.filter((job) => {
      const status = job.status.toLowerCase();
      return status === "running" || status === "pending";
    }).length,
    failed: failedJobs.length,
    cancelled: jobs.filter((job) => job.status.toLowerCase() === "cancelled").length,
  };

  return (
    <div className="animate-slide-in space-y-4">
      <PageHeader
        eyebrow="Operations center"
        title="Sync"
        description="Monitor running sync work, reliability trends, and job-level details from one cleaner control room."
        meta={(
          <>
            <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
              <RefreshCw className="h-3.5 w-3.5 text-primary" />
              {hasActiveSync ? "A sync is in progress" : "No sync currently running"}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              {connectionsQuery.data?.length ? `${connectionsQuery.data.length} connection${connectionsQuery.data.length === 1 ? "" : "s"} available` : "No connection configured"}
            </span>
          </>
        )}
        actions={(
          <Button
            size="sm"
            className="gap-1.5"
            disabled={triggerSync.isPending || !connectionsQuery.data?.[0]?.id || hasActiveSync}
            onClick={async () => {
              const connectionId = connectionsQuery.data?.[0]?.id;
              if (!connectionId) return;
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
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" /> Trigger Sync
          </Button>
        )}
      />

      {connectionsQuery.isError && (
        <InlineNotice
          title="Connection needed before syncing"
          description="No connection is currently available for trigger sync. Configure one from Settings."
          icon={<AlertTriangle className="h-4 w-4 text-warning" />}
          tone="warning"
        />
      )}
      {actionError && (
        <InlineNotice
          title="Sync action blocked"
          description={actionError}
          icon={<AlertTriangle className="h-4 w-4 text-warning" />}
          tone="warning"
        />
      )}

      {activeJob && (
        <InlineNotice
          title="Sync in progress"
          description={`Job ${activeJob.id.slice(0, 8)} is ${activeJob.status} with ${activeJob.itemsSynced} items synced so far.`}
          icon={<RefreshCw className="h-4 w-4 text-primary" />}
          action={<div className="text-xs font-semibold text-primary">{activeJob.startedAt ? `${Math.max(0, Math.floor((now - new Date(activeJob.startedAt).getTime()) / 1000))}s elapsed` : "-"}</div>}
        />
      )}

      <StatPillRow
        items={[
          { label: "Completed", value: counts.completed, tone: "success" },
          { label: "Running", value: counts.running, tone: "info" },
          { label: "Failed", value: counts.failed, tone: "danger" },
          { label: "Cancelled", value: counts.cancelled, tone: "warning" },
        ]}
      />

      <DataPanel title="Sync Health" description="Operational reliability, timing, and the most recent success or failure.">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {[
            { icon: CheckCircle2, label: "Success Rate", value: `${successRate}%`, tone: "text-success" },
            { icon: Clock, label: "Avg Duration", value: avgDuration, tone: "text-primary" },
            { icon: Activity, label: "Last Success", value: lastSuccess?.completedAt ? new Date(lastSuccess.completedAt).toLocaleString() : "-", tone: "text-foreground" },
            { icon: XCircle, label: "Last Failure", value: lastFailure?.completedAt ? new Date(lastFailure.completedAt).toLocaleString() : "-", tone: "text-destructive" },
          ].map((item) => (
            <div key={item.label} className="rounded-[24px] border border-border/60 bg-background/60 p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className={cn("rounded-2xl border border-border/70 bg-card/70 p-2", item.tone)}>
                  <item.icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{item.label}</div>
                  <div className="mt-1 text-sm font-semibold text-foreground">{item.value}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
        {lastFailure?.errorMessage && (
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
            <AlertTriangle className="mt-0.5 h-4 w-4" />
            <span>{lastFailure.errorMessage}</span>
          </div>
        )}
      </DataPanel>

      <DataPanel title="Sync Jobs" description="Review recent jobs, inspect details, and cancel running work when needed.">
        <div className="hidden md:block overflow-hidden rounded-[24px] border border-border/60">
          <table className="w-full">
            <thead className="bg-background/65">
              <tr className="border-b border-border/60">
                <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Job</th>
                <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Status</th>
                <th className="px-5 py-3 text-right text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Items</th>
                <th className="px-5 py-3 text-right text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Started</th>
                <th className="px-5 py-3 text-right text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Error</th>
                <th className="px-5 py-3 text-right text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => {
                const status = job.status.toLowerCase();
                const badgeStatus = status === "completed" ? "synced" : status === "running" ? "syncing" : status === "pending" ? "pending" : status === "failed" ? "error" : "stale";

                return (
                  <tr key={job.id} className="border-b border-border/40 bg-card/40 transition-colors hover:bg-accent/25">
                    <td className="px-5 py-4 text-sm font-mono text-foreground">{job.id.slice(0, 8)}</td>
                    <td className="px-5 py-4"><StatusBadge status={badgeStatus as never} label={job.status} /></td>
                    <td className="px-5 py-4 text-right text-sm font-medium text-foreground">{job.itemsSynced}</td>
                    <td className="px-5 py-4 text-right text-xs text-muted-foreground">{job.startedAt ? new Date(job.startedAt).toLocaleString() : "-"}</td>
                    <td className="px-5 py-4 text-right text-xs text-muted-foreground">{job.errorMessage || "-"}</td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => setSelectedJobId(job.id)}>Details</Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={status === "completed" || status === "cancelled" || cancelSync.isPending}
                          onClick={async () => {
                            await cancelSync.mutateAsync(job.id);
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
            <div className="px-5 py-6 text-sm text-muted-foreground">No sync jobs yet.</div>
          )}
        </div>

        <div className="grid gap-3 md:hidden">
          {jobs.map((job) => {
            const status = job.status.toLowerCase();
            const badgeStatus = status === "completed" ? "synced" : status === "running" ? "syncing" : status === "pending" ? "pending" : status === "failed" ? "error" : "stale";

            return (
              <div key={job.id} className="rounded-[24px] border border-border/60 bg-background/60 p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-foreground">{job.id.slice(0, 8)}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{job.startedAt ? new Date(job.startedAt).toLocaleString() : "No start time"}</div>
                  </div>
                  <StatusBadge status={badgeStatus as never} label={job.status} />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-2xl border border-border/60 bg-card/60 p-3">
                    <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Items</div>
                    <div className="mt-1 text-sm font-semibold text-foreground">{job.itemsSynced}</div>
                  </div>
                  <div className="rounded-2xl border border-border/60 bg-card/60 p-3">
                    <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Error</div>
                    <div className="mt-1 text-sm text-foreground">{job.errorMessage || "-"}</div>
                  </div>
                </div>
                <div className="mt-4 flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setSelectedJobId(job.id)}>Details</Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={status === "completed" || status === "cancelled" || cancelSync.isPending}
                    onClick={async () => {
                      await cancelSync.mutateAsync(job.id);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </DataPanel>

      <Sheet open={Boolean(selectedJob)} onOpenChange={(open) => setSelectedJobId(open ? selectedJobId : null)}>
        <SheetContent side="right" className="w-[560px] border-border/70 bg-card/95 sm:w-[560px]">
          <SheetHeader>
            <SheetTitle>Sync Job Details</SheetTitle>
            <SheetDescription>Inspect status, timing, and error context for this sync run.</SheetDescription>
          </SheetHeader>

          {selectedJob && (
            <div className="mt-6 space-y-4">
              <div className="rounded-[24px] border border-border/60 bg-background/60 p-4">
                <div className="text-xs text-muted-foreground">Job ID</div>
                <div className="mt-1 break-all text-sm font-mono text-foreground">{selectedJob.id}</div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[24px] border border-border/60 bg-background/60 p-4">
                  <div className="text-xs text-muted-foreground">Status</div>
                  <div className="mt-1 text-sm font-medium text-foreground">{selectedJob.status}</div>
                </div>
                <div className="rounded-[24px] border border-border/60 bg-background/60 p-4">
                  <div className="text-xs text-muted-foreground">Items Synced</div>
                  <div className="mt-1 text-sm font-medium text-foreground">{selectedJob.itemsSynced}</div>
                </div>
                <div className="rounded-[24px] border border-border/60 bg-background/60 p-4">
                  <div className="text-xs text-muted-foreground">Started At</div>
                  <div className="mt-1 text-sm font-medium text-foreground">{selectedJob.startedAt ? new Date(selectedJob.startedAt).toLocaleString() : "-"}</div>
                </div>
                <div className="rounded-[24px] border border-border/60 bg-background/60 p-4">
                  <div className="text-xs text-muted-foreground">Completed At</div>
                  <div className="mt-1 text-sm font-medium text-foreground">{selectedJob.completedAt ? new Date(selectedJob.completedAt).toLocaleString() : "-"}</div>
                </div>
              </div>

              <div className="rounded-[24px] border border-border/60 bg-background/60 p-4">
                <div className="text-xs text-muted-foreground">Duration</div>
                <div className="mt-1 text-sm font-medium text-foreground">
                  {selectedJob.startedAt && selectedJob.completedAt
                    ? `${((new Date(selectedJob.completedAt).getTime() - new Date(selectedJob.startedAt).getTime()) / 1000).toFixed(1)}s`
                    : "-"}
                </div>
              </div>

              <div className="rounded-[24px] border border-border/60 bg-background/60 p-4">
                <div className="text-xs text-muted-foreground">Error Message</div>
                <div className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground">{selectedJob.errorMessage || "-"}</div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default SyncJobs;
