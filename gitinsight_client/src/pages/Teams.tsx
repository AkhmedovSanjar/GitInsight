import { useEffect, useMemo, useState } from "react";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/PageState";
import {
  useCreateTeam,
  useCycles,
  useDeleteTeam,
  useReplaceTeamMemberships,
  useTeamMemberships,
  useTeams,
  useUpdateTeam,
} from "@/hooks/useGitInsight";
import type { TeamDto } from "@/services/api/types";

const Teams = () => {
  const teamsQuery = useTeams();
  const cyclesQuery = useCycles();
  const createTeam = useCreateTeam();
  const updateTeam = useUpdateTeam();
  const deleteTeam = useDeleteTeam();
  const replaceMemberships = useReplaceTeamMemberships();

  const [editingTeam, setEditingTeam] = useState<TeamDto | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [teamForm, setTeamForm] = useState({ name: "", colorHex: "#3B82F6" });

  const [activeCycleId, setActiveCycleId] = useState<string>("");
  const [activeTeam, setActiveTeam] = useState<TeamDto | null>(null);
  const [logins, setLogins] = useState("");

  const sortedCycles = useMemo(
    () => [...(cyclesQuery.data ?? [])].sort((a, b) => b.featureStartUtc.localeCompare(a.featureStartUtc)),
    [cyclesQuery.data],
  );

  useEffect(() => {
    if (!activeCycleId && sortedCycles.length > 0) {
      setActiveCycleId(sortedCycles[0].id);
    }
  }, [activeCycleId, sortedCycles]);

  const membershipsQuery = useTeamMemberships(activeTeam?.id ?? null, activeCycleId || null);

  useEffect(() => {
    if (membershipsQuery.data) {
      setLogins(membershipsQuery.data.map((m) => m.gitHubLogin).join("\n"));
    } else if (!activeTeam) {
      setLogins("");
    }
  }, [membershipsQuery.data, activeTeam]);

  const teams = teamsQuery.data ?? [];

  const openCreate = () => {
    setEditingTeam(null);
    setTeamForm({ name: "", colorHex: "#3B82F6" });
    setEditOpen(true);
  };
  const openEdit = (team: TeamDto) => {
    setEditingTeam(team);
    setTeamForm({ name: team.name, colorHex: team.colorHex });
    setEditOpen(true);
  };
  const submitTeam = async () => {
    if (teamForm.name.trim().length === 0) return;
    if (editingTeam) {
      await updateTeam.mutateAsync({ teamId: editingTeam.id, payload: { name: teamForm.name.trim(), colorHex: teamForm.colorHex } });
    } else {
      await createTeam.mutateAsync({ name: teamForm.name.trim(), colorHex: teamForm.colorHex });
    }
    setEditOpen(false);
  };
  const handleDelete = async (team: TeamDto) => {
    if (window.confirm(`Delete team "${team.name}"? Memberships across all cycles will be removed.`)) {
      await deleteTeam.mutateAsync(team.id);
      if (activeTeam?.id === team.id) setActiveTeam(null);
    }
  };

  const handleSaveLogins = async () => {
    if (!activeTeam || !activeCycleId) return;
    const list = logins
      .split(/[\s,]+/)
      .map((value) => value.trim().replace(/^@/, ""))
      .filter(Boolean);
    await replaceMemberships.mutateAsync({ teamId: activeTeam.id, cycleId: activeCycleId, gitHubLogins: list });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Teams"
        eyebrow="Shape Up"
        description="Map GitHub logins to micro-teams. Memberships are scoped per cycle so the same dev can switch teams across pitches."
        actions={
          <Dialog open={editOpen} onOpenChange={setEditOpen}>
            <DialogTrigger asChild>
              <Button onClick={openCreate} size="sm" className="gap-2">
                <Plus className="h-4 w-4" /> New team
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingTeam ? `Edit ${editingTeam.name}` : "Create a team"}</DialogTitle>
                <DialogDescription>Teams live across cycles; rosters are per-cycle.</DialogDescription>
              </DialogHeader>
              <div className="grid gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="team-name">Name</Label>
                  <Input
                    id="team-name"
                    placeholder="Mobile"
                    value={teamForm.name}
                    onChange={(event) => setTeamForm((prev) => ({ ...prev, name: event.target.value }))}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="team-color">Color</Label>
                  <Input
                    id="team-color"
                    type="color"
                    value={teamForm.colorHex}
                    onChange={(event) => setTeamForm((prev) => ({ ...prev, colorHex: event.target.value }))}
                    className="h-10 w-20"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
                <Button
                  onClick={submitTeam}
                  disabled={teamForm.name.trim().length === 0 || createTeam.isPending || updateTeam.isPending}
                >
                  {editingTeam ? "Save changes" : "Create team"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      {teamsQuery.isLoading && <LoadingState title="Loading teams" />}
      {teamsQuery.isError && (
        <ErrorState
          title="Couldn't load teams"
          description={(teamsQuery.error as Error)?.message}
          onRetry={() => teamsQuery.refetch()}
        />
      )}

      {!teamsQuery.isLoading && !teamsQuery.isError && teams.length === 0 && (
        <EmptyState
          title="No teams yet"
          description="Create the micro-teams that issues are grouped by on the Delivery dashboard."
          action={<Button size="sm" className="gap-2" onClick={openCreate}><Plus className="h-4 w-4" /> New team</Button>}
        />
      )}

      {teams.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
          <div className="rounded-[26px] border border-border/70 bg-card/75 p-4 shadow-sm">
            <div className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Teams</div>
            <ul className="divide-y divide-border/60">
              {teams.map((team) => (
                <li
                  key={team.id}
                  className={`flex items-center justify-between gap-3 py-2 ${activeTeam?.id === team.id ? "bg-primary/5 -mx-2 px-2 rounded-lg" : ""}`}
                >
                  <button
                    type="button"
                    className="flex flex-1 items-center gap-3 text-left"
                    onClick={() => setActiveTeam(team)}
                  >
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: team.colorHex }} aria-hidden />
                    <span className="text-sm font-medium">{team.name}</span>
                  </button>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(team)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(team)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[26px] border border-border/70 bg-card/75 p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Roster {activeTeam ? `· ${activeTeam.name}` : ""}
              </div>
              <Select value={activeCycleId} onValueChange={setActiveCycleId}>
                <SelectTrigger className="h-9 w-56 rounded-full text-xs">
                  <SelectValue placeholder="Select a cycle" />
                </SelectTrigger>
                <SelectContent>
                  {sortedCycles.map((cycle) => (
                    <SelectItem key={cycle.id} value={cycle.id}>{cycle.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {!activeTeam && (
              <p className="text-sm text-muted-foreground">Select a team on the left to manage its roster for this cycle.</p>
            )}
            {activeTeam && sortedCycles.length === 0 && (
              <p className="text-sm text-muted-foreground">Add a cycle on the Cycles page first.</p>
            )}
            {activeTeam && activeCycleId && (
              <div className="space-y-3">
                <Textarea
                  rows={8}
                  placeholder="Paste GitHub logins, one per line. Lines beginning with @ are accepted."
                  value={logins}
                  onChange={(event) => setLogins(event.target.value)}
                />
                <div className="flex justify-end">
                  <Button onClick={handleSaveLogins} disabled={replaceMemberships.isPending} size="sm">
                    {replaceMemberships.isPending ? "Saving…" : "Save roster"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Teams;
