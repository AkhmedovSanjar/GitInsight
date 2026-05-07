import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export interface LabelBreakdownRow {
  key: string;
  name: string;
  open: number;
  closed: number;
  total: number;
}

interface LabelBreakdownTableProps {
  title: string;
  rows: LabelBreakdownRow[];
  emptyHint?: ReactNode;
  maxBodyHeight?: number;
}

const LabelBreakdownTable = ({ title, rows, emptyHint, maxBodyHeight = 320 }: LabelBreakdownTableProps) => (
  <div className="flex flex-col rounded-[22px] border border-border/70 bg-card/75 p-3 shadow-sm">
    <div className="mb-2 flex items-center justify-between">
      <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{title}</div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground tabular-nums">{rows.length}</div>
    </div>
    {rows.length === 0 ? (
      <div className="rounded-xl border border-dashed border-border/60 bg-background/40 px-3 py-5 text-center text-xs text-muted-foreground">
        {emptyHint ?? "No issue labels for this period."}
      </div>
    ) : (
      <div className="overflow-y-auto pr-1" style={{ maxHeight: maxBodyHeight }}>
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-card/95 backdrop-blur">
            <TableRow className="border-border/60">
              <TableHead className="h-8 text-[11px]">Label</TableHead>
              <TableHead className="h-8 text-right text-[11px]">Open</TableHead>
              <TableHead className="h-8 text-right text-[11px]">Closed</TableHead>
              <TableHead className="h-8 text-right text-[11px]">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.key}>
                <TableCell className="py-1.5 text-xs font-medium text-foreground">
                  <span className="truncate">{row.name}</span>
                </TableCell>
                <TableCell className="py-1.5 text-right text-xs tabular-nums">{row.open}</TableCell>
                <TableCell className="py-1.5 text-right text-xs tabular-nums">{row.closed}</TableCell>
                <TableCell className="py-1.5 text-right text-xs tabular-nums">{row.total}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    )}
  </div>
);

export default LabelBreakdownTable;
