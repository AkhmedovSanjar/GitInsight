import { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export interface BreakdownRow {
  key: string;
  name: string;
  accent?: string;
  tasksOpen: number;
  tasksClosed: number;
  bugsOpen: number;
  bugsClosed: number;
  onClick?: () => void;
}

interface BreakdownTableProps {
  title: string;
  rows: BreakdownRow[];
  emptyHint?: ReactNode;
  /** Max body height in pixels for the scrollable area. */
  maxBodyHeight?: number;
}

const BreakdownTable = ({ title, rows, emptyHint, maxBodyHeight = 320 }: BreakdownTableProps) => (
  <div className="flex flex-col rounded-[22px] border border-border/70 bg-card/75 p-3 shadow-sm">
    <div className="mb-2 flex items-center justify-between">
      <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{title}</div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground tabular-nums">{rows.length}</div>
    </div>
    {rows.length === 0 ? (
      <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-3 py-5 text-center text-xs text-muted-foreground">
        {emptyHint ?? "No data for this period."}
      </div>
    ) : (
      <div className="overflow-y-auto pr-1" style={{ maxHeight: maxBodyHeight }}>
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-card/95 backdrop-blur">
            <TableRow className="border-border/60">
              <TableHead className="h-8 text-[11px]">Name</TableHead>
              <TableHead className="h-8 text-right text-[11px]" title="Tasks open">T open</TableHead>
              <TableHead className="h-8 text-right text-[11px]" title="Tasks closed">T closed</TableHead>
              <TableHead className="h-8 text-right text-[11px]" title="Bugs open">B open</TableHead>
              <TableHead className="h-8 text-right text-[11px]" title="Bugs closed">B closed</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.key}
                className={row.onClick ? "cursor-pointer hover:bg-background/40" : undefined}
                onClick={row.onClick}
              >
                <TableCell className="py-1.5 text-xs font-medium text-foreground">
                  <span className="inline-flex items-center gap-2">
                    {row.accent && (
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: row.accent }}
                        aria-hidden
                      />
                    )}
                    <span className="truncate">{row.name}</span>
                  </span>
                </TableCell>
                <TableCell className="py-1.5 text-right text-xs tabular-nums">{row.tasksOpen}</TableCell>
                <TableCell className="py-1.5 text-right text-xs tabular-nums">{row.tasksClosed}</TableCell>
                <TableCell className="py-1.5 text-right text-xs tabular-nums">{row.bugsOpen}</TableCell>
                <TableCell className="py-1.5 text-right text-xs tabular-nums">{row.bugsClosed}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    )}
  </div>
);

export default BreakdownTable;
