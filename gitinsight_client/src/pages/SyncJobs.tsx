import PageHeader from "@/components/layout/PageHeader";
import StatusBadge from "@/components/data-display/StatusBadge";
import { Button } from "@/components/ui/button";
import { RefreshCw, Clock, CheckCircle2, XCircle, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

const jobs = [
  { id: "sync-001", repo: "acme/frontend", type: "full", status: "synced" as const, started: "14:32", duration: "2m 14s", issues: 1243, errors: 0 },
  { id: "sync-002", repo: "acme/api-server", type: "incremental", status: "syncing" as const, started: "14:35", duration: "—", issues: 876, errors: 0 },
  { id: "sync-003", repo: "acme/infrastructure", type: "full", status: "synced" as const, started: "14:20", duration: "1m 48s", issues: 234, errors: 0 },
  { id: "sync-004", repo: "acme/mobile-app", type: "full", status: "error" as const, started: "13:15", duration: "5m 02s", issues: 567, errors: 3 },
  { id: "sync-005", repo: "acme/docs", type: "incremental", status: "synced" as const, started: "14:05", duration: "32s", issues: 123, errors: 0 },
  { id: "sync-006", repo: "acme/ml-pipeline", type: "full", status: "pending" as const, started: "—", duration: "—", issues: 89, errors: 0 },
];

const webhookEvents = [
  { event: "push", repo: "acme/frontend", time: "14:35:12", status: "processed" },
  { event: "issues.opened", repo: "acme/api-server", time: "14:33:45", status: "processed" },
  { event: "pull_request.merged", repo: "acme/frontend", time: "14:31:08", status: "processed" },
  { event: "issues.closed", repo: "acme/mobile-app", time: "14:28:55", status: "failed" },
  { event: "push", repo: "acme/docs", time: "14:25:30", status: "processed" },
];

const SyncJobs = () => (
  <div className="animate-slide-in">
    <PageHeader
      title="Sync & Webhooks"
      description="Monitor sync jobs and webhook event processing"
      actions={<Button size="sm" className="gap-1.5"><RefreshCw className="h-3.5 w-3.5" /> Trigger Sync</Button>}
    />

    {/* Stats */}
    <div className="grid grid-cols-4 gap-4 mb-6">
      {[
        { icon: CheckCircle2, label: "Completed", value: "3", color: "text-success" },
        { icon: RefreshCw, label: "In Progress", value: "1", color: "text-info" },
        { icon: XCircle, label: "Failed", value: "1", color: "text-destructive" },
        { icon: Clock, label: "Pending", value: "1", color: "text-warning" },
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

    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Jobs Table */}
      <div className="lg:col-span-2 glass-panel rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-border">
          <h3 className="text-sm font-medium text-foreground">Sync Jobs</h3>
        </div>
        <table className="w-full">
          <thead>
            <tr className="border-b border-border/50">
              <th className="text-left text-xs font-medium text-muted-foreground px-5 py-2.5">Repository</th>
              <th className="text-left text-xs font-medium text-muted-foreground px-5 py-2.5">Type</th>
              <th className="text-left text-xs font-medium text-muted-foreground px-5 py-2.5">Status</th>
              <th className="text-right text-xs font-medium text-muted-foreground px-5 py-2.5">Duration</th>
              <th className="text-right text-xs font-medium text-muted-foreground px-5 py-2.5">Errors</th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((j) => (
              <tr key={j.id} className="border-b border-border/30 hover:bg-accent/30 transition-colors cursor-pointer">
                <td className="px-5 py-3"><span className="text-sm font-mono text-foreground">{j.repo}</span></td>
                <td className="px-5 py-3"><span className="text-xs text-muted-foreground capitalize">{j.type}</span></td>
                <td className="px-5 py-3"><StatusBadge status={j.status} /></td>
                <td className="px-5 py-3 text-right"><span className="text-sm font-mono text-muted-foreground">{j.duration}</span></td>
                <td className="px-5 py-3 text-right">
                  <span className={cn("text-sm font-mono", j.errors > 0 ? "text-destructive" : "text-muted-foreground")}>{j.errors}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Webhook Events */}
      <div className="glass-panel rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-border">
          <h3 className="text-sm font-medium text-foreground">Recent Webhooks</h3>
        </div>
        <div className="divide-y divide-border/30">
          {webhookEvents.map((e, i) => (
            <div key={i} className="px-5 py-3 hover:bg-accent/30 transition-colors">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-mono text-foreground">{e.event}</span>
                {e.status === "processed" ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
                )}
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-mono">{e.repo}</span>
                <span>{e.time}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

export default SyncJobs;
