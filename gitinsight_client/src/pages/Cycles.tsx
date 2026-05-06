import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/PageState";
import { useCreateCycle, useCycles, useDeleteCycle, useUpdateCycle } from "@/hooks/useGitInsight";
import type { CycleDto } from "@/services/api/types";

function formatDate(value: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

function isoToInput(value: string | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toISOString().slice(0, 10);
}

interface CycleFormState {
  name: string;
  cycleKey: string;
  featureStartUtc: string;
  featureEndUtc: string;
  cooldownEndUtc: string;
}

const blankForm: CycleFormState = {
  name: "",
  cycleKey: "",
  featureStartUtc: "",
  featureEndUtc: "",
  cooldownEndUtc: "",
};

const Cycles = () => {
  const cyclesQuery = useCycles();
  const createCycle = useCreateCycle();
  const updateCycle = useUpdateCycle();
  const deleteCycle = useDeleteCycle();

  const [editing, setEditing] = useState<CycleDto | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<CycleFormState>(blankForm);

  const cycles = cyclesQuery.data ?? [];

  const openCreate = () => {
    setEditing(null);
    setForm(blankForm);
    setOpen(true);
  };

  const openEdit = (cycle: CycleDto) => {
    setEditing(cycle);
    setForm({
      name: cycle.name,
      cycleKey: cycle.cycleKey,
      featureStartUtc: isoToInput(cycle.featureStartUtc),
      featureEndUtc: isoToInput(cycle.featureEndUtc),
      cooldownEndUtc: isoToInput(cycle.cooldownEndUtc),
    });
    setOpen(true);
  };

  const isValid =
    form.name.trim().length > 0 &&
    form.featureStartUtc &&
    form.featureEndUtc &&
    form.cooldownEndUtc;

  const handleSubmit = async () => {
    if (!isValid) return;
    const payload = {
      name: form.name.trim(),
      cycleKey: form.cycleKey.trim() || undefined,
      featureStartUtc: new Date(form.featureStartUtc).toISOString(),
      featureEndUtc: new Date(form.featureEndUtc).toISOString(),
      cooldownEndUtc: new Date(form.cooldownEndUtc).toISOString(),
    };
    if (editing) {
      await updateCycle.mutateAsync({ cycleId: editing.id, payload });
    } else {
      await createCycle.mutateAsync(payload);
    }
    setOpen(false);
  };

  const handleDelete = async (cycle: CycleDto) => {
    if (window.confirm(`Delete cycle "${cycle.name}"? This will remove its team memberships.`)) {
      await deleteCycle.mutateAsync(cycle.id);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Cycles"
        eyebrow="Shape Up"
        description="Add a row each time a new pitch starts. Cycles drive the period selector on the Delivery page."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button onClick={openCreate} size="sm" className="gap-2">
                <Plus className="h-4 w-4" /> New cycle
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editing ? `Edit ${editing.name}` : "Create a cycle"}</DialogTitle>
                <DialogDescription>
                  Feature work runs from start to end; cooldown extends the window through cooldown end.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="cycle-name">Name</Label>
                  <Input
                    id="cycle-name"
                    placeholder="Pitch 26-1"
                    value={form.name}
                    onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="cycle-key">Key (optional)</Label>
                  <Input
                    id="cycle-key"
                    placeholder="pitch-26-1"
                    value={form.cycleKey}
                    onChange={(event) => setForm((prev) => ({ ...prev, cycleKey: event.target.value }))}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="feature-start">Feature start</Label>
                  <Input
                    id="feature-start"
                    type="date"
                    value={form.featureStartUtc}
                    onChange={(event) => setForm((prev) => ({ ...prev, featureStartUtc: event.target.value }))}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="feature-end">Feature end</Label>
                  <Input
                    id="feature-end"
                    type="date"
                    value={form.featureEndUtc}
                    onChange={(event) => setForm((prev) => ({ ...prev, featureEndUtc: event.target.value }))}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="cooldown-end">Cooldown end</Label>
                  <Input
                    id="cooldown-end"
                    type="date"
                    value={form.cooldownEndUtc}
                    onChange={(event) => setForm((prev) => ({ ...prev, cooldownEndUtc: event.target.value }))}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button
                  onClick={handleSubmit}
                  disabled={!isValid || createCycle.isPending || updateCycle.isPending}
                >
                  {editing ? "Save changes" : "Create cycle"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      {cyclesQuery.isLoading && <LoadingState title="Loading cycles" />}
      {cyclesQuery.isError && (
        <ErrorState
          title="Couldn't load cycles"
          description={(cyclesQuery.error as Error)?.message}
          onRetry={() => cyclesQuery.refetch()}
        />
      )}

      {!cyclesQuery.isLoading && !cyclesQuery.isError && cycles.length === 0 && (
        <EmptyState
          title="No cycles yet"
          description="Create your first Shape Up cycle to drive the period selector."
          action={
            <Button size="sm" className="gap-2" onClick={openCreate}>
              <Plus className="h-4 w-4" /> New cycle
            </Button>
          }
        />
      )}

      {!cyclesQuery.isLoading && cycles.length > 0 && (
        <div className="rounded-[26px] border border-border/70 bg-card/75 p-4 shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Key</TableHead>
                <TableHead>Feature start</TableHead>
                <TableHead>Feature end</TableHead>
                <TableHead>Cooldown end</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cycles.map((cycle) => (
                <TableRow key={cycle.id}>
                  <TableCell className="font-medium">{cycle.name}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{cycle.cycleKey}</TableCell>
                  <TableCell>{formatDate(cycle.featureStartUtc)}</TableCell>
                  <TableCell>{formatDate(cycle.featureEndUtc)}</TableCell>
                  <TableCell>{formatDate(cycle.cooldownEndUtc)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(cycle)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(cycle)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
};

export default Cycles;
