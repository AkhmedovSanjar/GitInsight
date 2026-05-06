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
}

const BreakdownTable = ({ title, rows, emptyHint }: BreakdownTableProps) => (
  <div className="rounded-[26px] border border-border/70 bg-card/75 p-4 shadow-sm">
    <div className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{title}</div>
    {rows.length === 0 ? (
      <div className="rounded-2xl border border-dashed border-border/60 bg-background/40 px-4 py-6 text-center text-xs text-muted-foreground">
        {emptyHint ?? "No data for this period."}
      </div>
    ) : (
      <Table>
        <TableHeader>
          <TableRow className="border-border/60">
            <TableHead className="text-xs">Name</TableHead>
            <TableHead className="text-right text-xs">Tasks open</TableHead>
            <TableHead className="text-right text-xs">Tasks closed</TableHead>
            <TableHead className="text-right text-xs">Bugs open</TableHead>
            <TableHead className="text-right text-xs">Bugs closed</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow
              key={row.key}
              className={row.onClick ? "cursor-pointer hover:bg-background/40" : undefined}
              onClick={row.onClick}
            >
              <TableCell className="text-sm font-medium text-foreground">
                <span className="inline-flex items-center gap-2">
                  {row.accent && (
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: row.accent }}
                      aria-hidden
                    />
                  )}
                  {row.name}
                </span>
              </TableCell>
              <TableCell className="text-right text-sm tabular-nums">{row.tasksOpen}</TableCell>
              <TableCell className="text-right text-sm tabular-nums">{row.tasksClosed}</TableCell>
              <TableCell className="text-right text-sm tabular-nums">{row.bugsOpen}</TableCell>
              <TableCell className="text-right text-sm tabular-nums">{row.bugsClosed}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    )}
  </div>
);

export default BreakdownTable;
