import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import PageHeader from "@/components/layout/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/PageState";
import PeriodSelector from "@/components/delivery/PeriodSelector";
import KpiCards from "@/components/delivery/KpiCards";
import BreakdownTable from "@/components/delivery/BreakdownTable";
import LabelBreakdownTable from "@/components/delivery/LabelBreakdownTable";
import TrendChart from "@/components/delivery/TrendChart";
import AgingCard from "@/components/delivery/AgingCard";
import { useCycles, useDeliveryMetrics, useRepositories } from "@/hooks/useGitInsight";
import type { DeliveryPeriodKind } from "@/services/api/types";
import { useAppConfigStore } from "@/store/useAppConfigStore";

const VALID_PERIODS: DeliveryPeriodKind[] = ["current_cycle", "last_30", "custom", "cycle"];

function parsePeriod(value: string | null): DeliveryPeriodKind {
  if (value && VALID_PERIODS.includes(value as DeliveryPeriodKind)) {
    return value as DeliveryPeriodKind;
  }
  return "current_cycle";
}

function parseCsv(value: string | null): string[] | undefined {
  if (!value) return undefined;
  const list = value.split(",").map((part) => part.trim()).filter(Boolean);
  return list.length > 0 ? list : undefined;
}

const Delivery = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const cyclesQuery = useCycles();
  const repositoriesQuery = useRepositories();
  const defaultRepositoryIds = useAppConfigStore((state) => state.defaultRepositoryIds);
  const cycles = useMemo(() => cyclesQuery.data ?? [], [cyclesQuery.data]);
  const repositories = useMemo(() => repositoriesQuery.data ?? [], [repositoriesQuery.data]);

  const period = parsePeriod(searchParams.get("period"));
  const cycleId = searchParams.get("cycleId") ?? undefined;
  const from = searchParams.get("from") ?? undefined;
  const to = searchParams.get("to") ?? undefined;
  const urlRepos = parseCsv(searchParams.get("repos"));
  const defaultScopedRepos = useMemo(() => {
    const configured = new Set(defaultRepositoryIds);
    return repositories.filter((repo) => configured.has(repo.id)).map((repo) => repo.id);
  }, [defaultRepositoryIds, repositories]);
  const shouldWaitForDefaultRepoScope = !urlRepos && defaultRepositoryIds.length > 0 && repositoriesQuery.isLoading;
  const repos = urlRepos ?? (defaultScopedRepos.length > 0 ? defaultScopedRepos : undefined);
  const teams = parseCsv(searchParams.get("teams"));

  const metricsQuery = useDeliveryMetrics(
    {
      period,
      cycleId: period === "cycle" ? cycleId : undefined,
      from: period === "custom" ? from : undefined,
      to: period === "custom" ? to : undefined,
      repos,
      teams,
    },
    { enabled: !shouldWaitForDefaultRepoScope },
  );

  const updateUrl = (mutator: (params: URLSearchParams) => void) => {
    const next = new URLSearchParams(searchParams);
    mutator(next);
    setSearchParams(next, { replace: false });
  };

  const handlePeriodChange = (next: { period: DeliveryPeriodKind; cycleId?: string; from?: string; to?: string }) =>
    updateUrl((params) => {
      params.set("period", next.period);
      if (next.period === "cycle" && next.cycleId) {
        params.set("cycleId", next.cycleId);
      } else {
        params.delete("cycleId");
      }
      if (next.period === "custom") {
        if (next.from) params.set("from", next.from); else params.delete("from");
        if (next.to) params.set("to", next.to); else params.delete("to");
      } else {
        params.delete("from");
        params.delete("to");
      }
    });

  const handleTeamFilter = (teamId: string) =>
    updateUrl((params) => {
      const current = parseCsv(params.get("teams")) ?? [];
      const next = current.includes(teamId)
        ? current.filter((id) => id !== teamId)
        : [...current, teamId];
      if (next.length === 0) params.delete("teams"); else params.set("teams", next.join(","));
    });

  const handleRepoFilter = (repoId: string) =>
    updateUrl((params) => {
      const current = parseCsv(params.get("repos")) ?? [];
      const next = current.includes(repoId)
        ? current.filter((id) => id !== repoId)
        : [...current, repoId];
      if (next.length === 0) params.delete("repos"); else params.set("repos", next.join(","));
    });

  const clearFilters = () =>
    updateUrl((params) => {
      params.delete("repos");
      params.delete("teams");
    });

  const data = metricsQuery.data;
  const periodLabel = data?.period.label;
  const hasUrlFilters = (urlRepos && urlRepos.length > 0) || (teams && teams.length > 0);
  const isDefaultRepoScoped = !urlRepos && defaultScopedRepos.length > 0;
  const isFiltering = hasUrlFilters || isDefaultRepoScoped;
  const isLoading = metricsQuery.isLoading || shouldWaitForDefaultRepoScope;

  return (
    <div className="space-y-3">
      <PageHeader
        title="Delivery"
        eyebrow="Shape Up"
        description={
          periodLabel
            ? `Tasks and bugs across the active scope for ${periodLabel}.`
            : "Tasks and bugs across the active scope."
        }
      />

      <PeriodSelector
        period={period}
        cycleId={cycleId}
        from={from}
        to={to}
        cycles={cycles}
        onChange={handlePeriodChange}
      />

      {isFiltering && (
        <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-background/40 px-3 py-1.5 text-[11px] text-muted-foreground">
          {hasUrlFilters
            ? "Filtering by URL params — click another row to add or remove a filter."
            : `Using ${defaultScopedRepos.length} repos from Settings default scope.`}
          {hasUrlFilters && (
            <button type="button" className="ml-auto text-primary underline-offset-2 hover:underline" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      )}

      {isLoading && <LoadingState title="Loading delivery metrics" />}

      {metricsQuery.isError && (
        <ErrorState
          title="Couldn't load delivery metrics"
          description={(metricsQuery.error as Error)?.message ?? "Try again."}
          onRetry={() => metricsQuery.refetch()}
        />
      )}

      {!isLoading && !metricsQuery.isError && data && (
        <>
          <KpiCards data={data.cards} buckets={data.cardBuckets} />

          <AgingCard data={data.aging} />

          <div className="grid gap-3 lg:grid-cols-3">
            <BreakdownTable
              title="By Repo"
              rows={data.byRepo.map((row) => ({
                key: row.repositoryId,
                name: row.repositoryFullName,
                tasksOpen: row.tasksOpen,
                tasksClosed: row.tasksClosed,
                bugsOpen: row.bugsOpen,
                bugsClosed: row.bugsClosed,
                onClick: () => handleRepoFilter(row.repositoryId),
              }))}
              emptyHint="Add repositories from the Repositories page."
            />
            <BreakdownTable
              title="By Team"
              rows={data.byTeam.map((row) => ({
                key: row.teamId ?? "unassigned",
                name: row.teamName,
                accent: row.colorHex,
                tasksOpen: row.tasksOpen,
                tasksClosed: row.tasksClosed,
                bugsOpen: row.bugsOpen,
                bugsClosed: row.bugsClosed,
                onClick: row.teamId ? () => handleTeamFilter(row.teamId!) : undefined,
              }))}
              emptyHint="Set up teams and assign GitHub logins on the Teams page."
            />
            <LabelBreakdownTable
              title="By Label"
              rows={data.byLabel.map((row) => ({
                key: row.labelName,
                name: row.labelName,
                open: row.open,
                closed: row.closed,
                total: row.total,
              }))}
            />
          </div>

          {data.trend.length > 0 ? (
            <TrendChart series={data.trend} />
          ) : (
            <EmptyState title="No trend data" description="Once issues land in the period, the trend chart fills in." />
          )}
        </>
      )}
    </div>
  );
};

export default Delivery;
