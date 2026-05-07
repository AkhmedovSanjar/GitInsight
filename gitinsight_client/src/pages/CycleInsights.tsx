import { useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import PageHeader from "@/components/layout/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/PageState";
import CycleSelector from "@/components/cycle-insights/CycleSelector";
import CycleSummaryHeader from "@/components/cycle-insights/CycleSummaryHeader";
import CycleCompositionPanel from "@/components/cycle-insights/CycleCompositionPanel";
import RepoBreakdownTable from "@/components/cycle-insights/RepoBreakdownTable";
import TaskBugRatioByRepoChart from "@/components/cycle-insights/TaskBugRatioByRepoChart";
import OpenClosedByRepoChart from "@/components/cycle-insights/OpenClosedByRepoChart";
import BurnupChart from "@/components/cycle-insights/BurnupChart";
import BugsIncomingChart from "@/components/cycle-insights/BugsIncomingChart";
import BugTrendChart from "@/components/cycle-insights/BugTrendChart";
import FlowChart from "@/components/cycle-insights/FlowChart";
import RatioChart from "@/components/cycle-insights/RatioChart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useCurrentCycle, useCycleInsights, useCycles } from "@/hooks/useGitInsight";
import type { CycleInsightsFlowKind } from "@/services/api/types";

const VALID_FLOWS: CycleInsightsFlowKind[] = ["cycle", "last_30", "custom"];

function parseFlow(value: string | null): CycleInsightsFlowKind {
  if (value && VALID_FLOWS.includes(value as CycleInsightsFlowKind)) {
    return value as CycleInsightsFlowKind;
  }
  return "cycle";
}

const CycleInsights = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const cyclesQuery = useCycles();
  const currentCycleQuery = useCurrentCycle();
  const cycles = useMemo(() => cyclesQuery.data ?? [], [cyclesQuery.data]);

  const cycleIdParam = searchParams.get("cycleId");
  const flow = parseFlow(searchParams.get("flow"));
  const flowFrom = searchParams.get("flowFrom") ?? undefined;
  const flowTo = searchParams.get("flowTo") ?? undefined;
  const compareCount = Number(searchParams.get("compare") ?? "6") || 6;

  const fallbackCycleId = currentCycleQuery.data?.id ?? cycles[0]?.id ?? null;
  const cycleId = cycleIdParam ?? fallbackCycleId ?? null;

  useEffect(() => {
    if (!cycleIdParam && fallbackCycleId) {
      const next = new URLSearchParams(searchParams);
      next.set("cycleId", fallbackCycleId);
      setSearchParams(next, { replace: true });
    }
  }, [cycleIdParam, fallbackCycleId, searchParams, setSearchParams]);

  const insightsQuery = useCycleInsights({
    cycleId: cycleId ?? undefined,
    compareCount,
    flow,
    flowFrom: flow === "custom" ? flowFrom : undefined,
    flowTo: flow === "custom" ? flowTo : undefined,
  });

  const updateUrl = (mutator: (params: URLSearchParams) => void) => {
    const next = new URLSearchParams(searchParams);
    mutator(next);
    setSearchParams(next, { replace: false });
  };

  const handleCycleSelect = (id: string) =>
    updateUrl((params) => {
      params.set("cycleId", id);
    });

  const handleFlowChange = (value: string) =>
    updateUrl((params) => {
      const next = parseFlow(value);
      params.set("flow", next);
      if (next !== "custom") {
        params.delete("flowFrom");
        params.delete("flowTo");
      }
    });

  const handleFlowFromChange = (value: string) =>
    updateUrl((params) => {
      if (value) params.set("flowFrom", value); else params.delete("flowFrom");
    });

  const handleFlowToChange = (value: string) =>
    updateUrl((params) => {
      if (value) params.set("flowTo", value); else params.delete("flowTo");
    });

  const flowAccessory = (
    <div className="flex items-center gap-2">
      <Select value={flow} onValueChange={handleFlowChange}>
        <SelectTrigger className="w-36 h-8 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="cycle">This cycle</SelectItem>
          <SelectItem value="last_30">Last 30 days</SelectItem>
          <SelectItem value="custom">Custom</SelectItem>
        </SelectContent>
      </Select>
      {flow === "custom" && (
        <>
          <Input
            type="date"
            value={flowFrom ?? ""}
            onChange={(event) => handleFlowFromChange(event.target.value)}
            className="h-8 w-36 text-xs"
          />
          <Input
            type="date"
            value={flowTo ?? ""}
            onChange={(event) => handleFlowToChange(event.target.value)}
            className="h-8 w-36 text-xs"
          />
        </>
      )}
    </div>
  );

  const data = insightsQuery.data;
  const noCycles = !cyclesQuery.isLoading && cycles.length === 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Cycle Insights"
        eyebrow="Shape Up"
        description="Burnup, bug intake, and trend signals across the active and recent cycles."
      />

      {!noCycles && (
        <CycleSelector
          cycles={cycles}
          selectedCycleId={cycleId}
          onSelect={handleCycleSelect}
          loading={cyclesQuery.isLoading}
        />
      )}

      {noCycles && (
        <EmptyState
          title="No cycles configured"
          description="Create your first cycle on the Cycles page to see Shape Up insights."
        />
      )}

      {!noCycles && insightsQuery.isLoading && <LoadingState title="Loading cycle insights" />}

      {!noCycles && insightsQuery.isError && (
        <ErrorState
          title="Couldn't load cycle insights"
          description={(insightsQuery.error as Error)?.message ?? "Try again."}
          onRetry={() => insightsQuery.refetch()}
        />
      )}

      {!noCycles && !insightsQuery.isLoading && !insightsQuery.isError && data && (
        <>
          <CycleSummaryHeader cycle={data.cycle} />

          <CycleCompositionPanel type={data.type} />

          <RepoBreakdownTable rows={data.byRepo} />

          <div className="grid gap-3 lg:grid-cols-2">
            <TaskBugRatioByRepoChart rows={data.byRepo} />
            <OpenClosedByRepoChart rows={data.byRepo} />
          </div>

          <BurnupChart data={data.burnup} />

          <div className="grid gap-4 lg:grid-cols-2">
            <BugsIncomingChart data={data.bugsIncoming} />
            <FlowChart series={data.flow} rightAccessory={flowAccessory} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <BugTrendChart data={data.bugTrend} />
            <RatioChart data={data.ratio} />
          </div>
        </>
      )}
    </div>
  );
};

export default CycleInsights;
