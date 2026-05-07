import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { CycleDto, DeliveryPeriodKind } from "@/services/api/types";
import { cn } from "@/lib/utils";

interface PeriodSelectorProps {
  period: DeliveryPeriodKind;
  cycleId?: string;
  from?: string;
  to?: string;
  cycles: CycleDto[];
  onChange: (next: { period: DeliveryPeriodKind; cycleId?: string; from?: string; to?: string }) => void;
}

const presets: { value: DeliveryPeriodKind; label: string }[] = [
  { value: "current_cycle", label: "Current cycle" },
  { value: "last_30", label: "Last 30 days" },
  { value: "cycle", label: "Specific cycle" },
  { value: "custom", label: "Custom" },
];

const PeriodSelector = ({ period, cycleId, from, to, cycles, onChange }: PeriodSelectorProps) => {
  const sortedCycles = useMemo(
    () => [...cycles].sort((a, b) => b.featureStartUtc.localeCompare(a.featureStartUtc)),
    [cycles],
  );

  const selectedCycleId = cycleId ?? sortedCycles[0]?.id ?? "";

  return (
    <div className="rounded-[28px] border border-border/70 bg-card/75 p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        {presets.map((preset) => (
          <Button
            key={preset.value}
            type="button"
            variant={period === preset.value ? "default" : "outline"}
            size="sm"
            className={cn("rounded-full", period === preset.value && "shadow-sm")}
            onClick={() => {
              if (preset.value === "cycle") {
                onChange({ period: "cycle", cycleId: selectedCycleId });
              } else if (preset.value === "custom") {
                const todayIso = new Date().toISOString().slice(0, 10);
                const monthAgoIso = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
                onChange({ period: "custom", from: from ?? monthAgoIso, to: to ?? todayIso });
              } else {
                onChange({ period: preset.value });
              }
            }}
          >
            {preset.label}
          </Button>
        ))}

        {period === "cycle" && (
          <Select
            value={selectedCycleId}
            onValueChange={(value) => onChange({ period: "cycle", cycleId: value })}
          >
            <SelectTrigger className="ml-2 h-9 w-56 rounded-full text-xs">
              <SelectValue placeholder="Pick a cycle" />
            </SelectTrigger>
            <SelectContent>
              {sortedCycles.map((cycle) => (
                <SelectItem key={cycle.id} value={cycle.id}>
                  {cycle.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {period === "custom" && (
          <div className="ml-2 flex items-center gap-2 text-xs text-muted-foreground">
            <span>From</span>
            <Input
              type="date"
              value={from ?? ""}
              onChange={(event) => onChange({ period: "custom", from: event.target.value, to })}
              className="h-9 w-40 rounded-full"
            />
            <span>to</span>
            <Input
              type="date"
              value={to ?? ""}
              onChange={(event) => onChange({ period: "custom", from, to: event.target.value })}
              className="h-9 w-40 rounded-full"
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default PeriodSelector;
