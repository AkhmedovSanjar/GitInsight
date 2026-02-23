import PageHeader from "@/components/layout/PageHeader";
import StatusBadge from "@/components/data-display/StatusBadge";
import { Button } from "@/components/ui/button";
import { RefreshCw, Clock, CheckCircle2, XCircle, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCancelSync, useConnections, useSyncJobs, useTriggerSync } from "@/hooks/useGitInsight";
import { useState } from "react";

const SyncJobs = () => {
  const jobsQuery = useSyncJobs();
  const connectionsQuery = useConnections();
  const triggerSync = useTriggerSync();
  const cancelSync = useCancelSync();
  const [actionError, setActionError] = useState<string | null>(null);

  const jobs = jobsQuery.data || [];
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
            disabled={triggerSync.isPending || !connectionsQuery.data?.[0]?.id}
            onClick={async () => {
              const connectionId = connectionsQuery.data?.[0]?.id;
              if (connectionId) {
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
    </div>
  );
};

export default SyncJobs;
