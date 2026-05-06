import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { CycleDto } from "@/services/api/types";

interface CycleSelectorProps {
  cycles: CycleDto[];
  selectedCycleId: string | null;
  onSelect: (cycleId: string) => void;
  loading?: boolean;
}

const CycleSelector = ({ cycles, selectedCycleId, onSelect, loading }: CycleSelectorProps) => {
  const sorted = [...cycles].sort((a, b) => b.featureStartUtc.localeCompare(a.featureStartUtc));

  return (
    <div className="flex items-center gap-3">
      <span className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Cycle</span>
      <Select value={selectedCycleId ?? undefined} onValueChange={onSelect} disabled={loading || sorted.length === 0}>
        <SelectTrigger className="w-72">
          <SelectValue placeholder={sorted.length === 0 ? "No cycles configured" : "Select cycle"} />
        </SelectTrigger>
        <SelectContent>
          {sorted.map((cycle) => (
            <SelectItem key={cycle.id} value={cycle.id}>
              {cycle.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};

export default CycleSelector;
