import { Bug, CheckCircle2, CircleDashed, ClipboardList, ListChecks, ShieldAlert } from "lucide-react";
import MetricCard from "@/components/data-display/MetricCard";
import type { DeliveryCardsDto } from "@/services/api/types";

interface KpiCardsProps {
  data: DeliveryCardsDto;
}

const KpiCards = ({ data }: KpiCardsProps) => (
  <div className="grid gap-4 md:grid-cols-3">
    <MetricCard
      title="Tasks open"
      value={data.tasksOpen}
      icon={<ClipboardList className="h-5 w-5" />}
      status="info"
    />
    <MetricCard
      title="Tasks closed"
      value={data.tasksClosed}
      icon={<CheckCircle2 className="h-5 w-5" />}
      status="success"
    />
    <MetricCard
      title="Tasks total"
      value={data.tasksTotal}
      icon={<ListChecks className="h-5 w-5" />}
      status="neutral"
    />
    <MetricCard
      title="Bugs open"
      value={data.bugsOpen}
      icon={<Bug className="h-5 w-5" />}
      status="destructive"
    />
    <MetricCard
      title="Bugs closed"
      value={data.bugsClosed}
      icon={<ShieldAlert className="h-5 w-5" />}
      status="warning"
    />
    <MetricCard
      title="Bugs total"
      value={data.bugsTotal}
      icon={<CircleDashed className="h-5 w-5" />}
      status="neutral"
    />
  </div>
);

export default KpiCards;
