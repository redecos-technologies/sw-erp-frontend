import { AlertCircle, CheckCircle2, ClipboardList, Clock, FileEdit, GitBranch } from "lucide-react";

import { KpiCard, KpiGrid } from "@/components/common/kpi-card";
import { ErrorState } from "@/components/common/states";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeProductionPlanApiError } from "@/hooks/use-production-plan-queries";
import type { PlanningSummaryDto } from "@/types/production-plans";

interface PlanningSummaryDashboardProps {
  summary: PlanningSummaryDto | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}

export function PlanningSummaryDashboard({
  summary,
  isLoading,
  error,
  onRetry,
}: PlanningSummaryDashboardProps) {
  if (isLoading) {
    return (
      <div
        className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6"
        aria-busy
        aria-label="Loading planning summary metrics"
      >
        {Array.from({ length: 6 }, (_, idx) => (
          <div key={idx} className="rounded-lg border bg-card p-3.5 shadow-card">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-2 h-6 w-12" />
            <Skeleton className="mt-1.5 h-3 w-28" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    const normalized = normalizeProductionPlanApiError(error);
    return (
      <div className="rounded-lg border bg-card shadow-card">
        <ErrorState
          title="Unable to load planning summary"
          description={normalized.message}
          onRetry={onRetry}
        />
      </div>
    );
  }

  if (!summary) {
    return null;
  }

  return (
    <KpiGrid cols={6}>
      <KpiCard
        label="Released Parts"
        value={summary.totalActiveReleasedParts}
        icon={ClipboardList}
        hint={`${summary.cancelledCount} cancelled ${summary.cancelledCount === 1 ? "plan" : "plans"}`}
      />
      <KpiCard
        label="Awaiting Planning"
        value={summary.awaitingPlanningCount}
        icon={Clock}
        tone={summary.awaitingPlanningCount > 0 ? "warning" : "default"}
        hint="Released parts without plan"
      />
      <KpiCard
        label="Overdue Unplanned"
        value={summary.overdueAwaitingPlanningCount}
        icon={AlertCircle}
        tone={summary.overdueAwaitingPlanningCount > 0 ? "danger" : "success"}
        hint={
          summary.overdueAwaitingPlanningCount > 0
            ? "Past part due date"
            : "All unplanned on schedule"
        }
      />
      <KpiCard
        label="Draft Plans"
        value={summary.draftCount}
        icon={FileEdit}
        hint="In engineering authoring"
      />
      <KpiCard
        label="Released Plans"
        value={summary.releasedCount}
        icon={CheckCircle2}
        tone="teal"
        hint="Available for batching"
      />
      <KpiCard
        label="Revisions In Progress"
        value={summary.revisionInProgressCount}
        icon={GitBranch}
        tone={summary.revisionInProgressCount > 0 ? "warning" : "default"}
        hint="Draft changes over released"
      />
    </KpiGrid>
  );
}
