import type { CycleRepoBreakdownDto } from "@/services/api/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface RepoBreakdownTableProps {
  rows: CycleRepoBreakdownDto[];
  title?: string;
  maxBodyHeight?: number;
}

function pct(num: number, denom: number): string {
  if (denom <= 0) return "—";
  return ((num / denom) * 100).toFixed(1) + "%";
}

const RepoBreakdownTable = ({ rows, title = "By repo (cycle scope)", maxBodyHeight = 320 }: RepoBreakdownTableProps) => (
  <div className="flex flex-col rounded-[22px] border border-border/70 bg-card/75 p-3 shadow-sm">
    <div className="mb-2 flex items-center justify-between">
      <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{title}</div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground tabular-nums">{rows.length} repos</div>
    </div>
    {rows.length === 0 ? (
      <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-3 py-5 text-center text-xs text-muted-foreground">
        No repos in scope for this cycle.
      </div>
    ) : (
      <div className="overflow-y-auto pr-1" style={{ maxHeight: maxBodyHeight }}>
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-card/95 backdrop-blur">
            <TableRow className="border-border/60">
              <TableHead className="h-8 text-[11px]">Repo</TableHead>
              <TableHead className="h-8 text-right text-[11px]" title="Tasks created in period and currently open (is:open)">T·O</TableHead>
              <TableHead className="h-8 text-right text-[11px]" title="Tasks created in period and closed by period end">T·C</TableHead>
              <TableHead className="h-8 text-right text-[11px]" title="Bugs created in period and currently open (is:open)">B·O</TableHead>
              <TableHead className="h-8 text-right text-[11px]" title="Bugs created in period and closed by period end">B·C</TableHead>
              <TableHead className="h-8 text-right text-[11px]" title="Tasks created in period (open + closed within period)">Task tot</TableHead>
              <TableHead className="h-8 text-right text-[11px]" title="Bugs created in period (open + closed within period)">Bug tot</TableHead>
              <TableHead className="h-8 text-right text-[11px]">Total</TableHead>
              <TableHead className="h-8 text-right text-[11px]">Task %</TableHead>
              <TableHead className="h-8 text-right text-[11px]">Bug %</TableHead>
              <TableHead className="h-8 text-right text-[11px]" title="Currently open (T·O + B·O)">Open</TableHead>
              <TableHead className="h-8 text-right text-[11px]" title="Closed within period (T·C + B·C)">Closed</TableHead>
              <TableHead className="h-8 text-right text-[11px]">Compl. %</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const taskTotal = row.tasksOpen + row.tasksClosed;
              const bugTotal = row.bugsOpen + row.bugsClosed;
              const total = taskTotal + bugTotal;
              const openTotal = row.tasksOpen + row.bugsOpen;
              const closedTotal = row.tasksClosed + row.bugsClosed;
              const shortName = row.repositoryFullName.split("/").pop() ?? row.repositoryFullName;
              return (
                <TableRow key={row.repositoryId}>
                  <TableCell className="py-1.5 text-xs font-medium text-foreground" title={row.repositoryFullName}>
                    {shortName}
                  </TableCell>
                  <TableCell className="py-1.5 text-right text-xs tabular-nums">{row.tasksOpen}</TableCell>
                  <TableCell className="py-1.5 text-right text-xs tabular-nums">{row.tasksClosed}</TableCell>
                  <TableCell className="py-1.5 text-right text-xs tabular-nums">{row.bugsOpen}</TableCell>
                  <TableCell className="py-1.5 text-right text-xs tabular-nums">{row.bugsClosed}</TableCell>
                  <TableCell className="py-1.5 text-right text-xs tabular-nums">{taskTotal}</TableCell>
                  <TableCell className="py-1.5 text-right text-xs tabular-nums">{bugTotal}</TableCell>
                  <TableCell className="py-1.5 text-right text-xs tabular-nums">{total}</TableCell>
                  <TableCell className="py-1.5 text-right text-xs tabular-nums">{pct(taskTotal, total)}</TableCell>
                  <TableCell className="py-1.5 text-right text-xs tabular-nums">{pct(bugTotal, total)}</TableCell>
                  <TableCell className="py-1.5 text-right text-xs tabular-nums">{openTotal}</TableCell>
                  <TableCell className="py-1.5 text-right text-xs tabular-nums">{closedTotal}</TableCell>
                  <TableCell className="py-1.5 text-right text-xs tabular-nums">{pct(closedTotal, total)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    )}
  </div>
);

export default RepoBreakdownTable;
