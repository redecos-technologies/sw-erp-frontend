import { AlertTriangle, Boxes, CheckCircle2, ClipboardCheck, PlayCircle } from "lucide-react";

import { KpiCard, KpiGrid } from "@/components/common/kpi-card";
import { ErrorState } from "@/components/common/states";
import { normalizeProductionPlanApiError } from "@/services/production-plans-api";
import type { ShopFloorSummaryDto } from "@/types/shop-floor";

interface ShopFloorSummaryCardsProps {
  summary: ShopFloorSummaryDto | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}

export function ShopFloorSummaryCards({
  summary,
  isLoading,
  error,
  onRetry,
}: ShopFloorSummaryCardsProps) {
  if (isLoading && !summary) {
    return (
      <KpiGrid cols={5}>
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="h-[88px] animate-pulse rounded-lg border bg-card/60 p-4"
            aria-label="Loading shop floor metric"
          />
        ))}
      </KpiGrid>
    );
  }

  if (error && !summary) {
    const normalized = normalizeProductionPlanApiError(error);
    return (
      <ErrorState
        title="Could not load shop floor summary"
        description={normalized.message}
        onRetry={onRetry}
      />
    );
  }

  if (!summary) {
    return null;
  }

  return (
    <KpiGrid cols={5}>
      <KpiCard
        label="Planned Batches"
        value={summary.totalPlannedCount}
        icon={Boxes}
        tone="teal"
        hint="Batches awaiting floor release"
      />
      <KpiCard
        label="Released to Floor"
        value={summary.releasedToFloorCount}
        icon={ClipboardCheck}
        tone="default"
        hint="Ready at workstations"
      />
      <KpiCard
        label="In Progress"
        value={summary.inProgressCount}
        icon={PlayCircle}
        tone="default"
        hint="Active floor batches"
      />
      <KpiCard
        label="Completed"
        value={summary.completedCount}
        icon={CheckCircle2}
        tone="success"
        hint={
          summary.cancelledCount > 0
            ? `${summary.cancelledCount} cancelled`
            : "Finished production lots"
        }
      />
      <KpiCard
        label="Overdue Batches"
        value={summary.overdueBatchesCount}
        icon={AlertTriangle}
        tone={summary.overdueBatchesCount > 0 ? "danger" : "default"}
        hint={summary.overdueBatchesCount > 0 ? "Past part due date" : "All batches on schedule"}
      />
    </KpiGrid>
  );
}
