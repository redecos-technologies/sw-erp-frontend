import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ClipboardList, Cpu, ShieldAlert } from "lucide-react";

import { PageHeader, Section } from "@/components/common/page-header";
import { Unauthorized } from "@/components/common/states";
import {
  PlanningQueuePanel,
  type PlanningQueueFilterState,
} from "@/components/planning/planning-queue-panel";
import { PlanningSummaryDashboard } from "@/components/planning/planning-summary-dashboard";
import { Button } from "@/components/ui/button";
import { useErp } from "@/context/erp-context";
import {
  canAccessPlannerWorkspace,
  canWriteProductionPlans,
  usePlanningQueueQuery,
  usePlanningSummaryQuery,
} from "@/hooks/use-production-plan-queries";
import type { ListPlanningQueueQuery } from "@/types/production-plans";

export const Route = createFileRoute("/_erp/planning/")({
  component: ProductionPlanningDashboardPage,
});

const PAGE_SIZE = 20;

const INITIAL_FILTERS: PlanningQueueFilterState = {
  search: "",
  planningStatus: "ALL",
  priority: "ALL",
  dueFrom: "",
  dueTo: "",
  overdueOnly: false,
  sortBy: "dueDate",
  sortOrder: "asc",
  page: 1,
};

function ProductionPlanningDashboardPage() {
  const { isAuthenticated, role, authUser } = useErp();
  const [filters, setFilters] = useState<PlanningQueueFilterState>(INITIAL_FILTERS);

  const canAccessWorkspace = canAccessPlannerWorkspace(role, authUser?.permissions);
  const canWritePlans = canWriteProductionPlans(role, authUser?.permissions);

  const hasInvalidDateRange =
    Boolean(filters.dueFrom) && Boolean(filters.dueTo) && filters.dueTo < filters.dueFrom;

  const queryParams: ListPlanningQueueQuery = {
    page: filters.page,
    limit: PAGE_SIZE,
    planningStatus: filters.planningStatus,
    sortBy: filters.sortBy,
    sortOrder: filters.sortOrder,
    ...(filters.search.trim() ? { search: filters.search.trim() } : {}),
    ...(filters.priority !== "ALL" ? { priority: filters.priority } : {}),
    ...(!hasInvalidDateRange && filters.dueFrom ? { dueFrom: filters.dueFrom } : {}),
    ...(!hasInvalidDateRange && filters.dueTo ? { dueTo: filters.dueTo } : {}),
    ...(filters.overdueOnly ? { overdueOnly: true } : {}),
  };

  const summaryQuery = usePlanningSummaryQuery({
    enabled: canAccessWorkspace,
  });
  const queueQuery = usePlanningQueueQuery(queryParams, {
    enabled: canAccessWorkspace && !hasInvalidDateRange,
  });

  if (!canAccessWorkspace) {
    return (
      <Unauthorized message="You do not have permission to access the Production Planning workspace." />
    );
  }

  const handleRefresh = () => {
    void summaryQuery.refetch();
    void queueQuery.refetch();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Manufacturing · Engineering"
        title="Production Planning"
        description="Released work order parts awaiting CNC programming, operation sequencing, machine eligibility checks, and plan release."
        actions={
          <Button asChild size="sm" variant="outline">
            <Link to="/work-orders">
              <ClipboardList className="mr-1.5 size-4" />
              Work Orders
            </Link>
          </Button>
        }
      />

      {!isAuthenticated ? (
        <Section
          title="Authentication Required"
          description="Sign in to view live production planning metrics and the released part queue."
        >
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-2">
              <ShieldAlert className="size-4 text-warning" />
              No synthetic or demo records are shown in Production Planning. Sign in with an
              authorized account to inspect your tenant&apos;s live planning queue.
            </span>
            <Button asChild size="sm">
              <Link to="/login">Sign in</Link>
            </Button>
          </div>
        </Section>
      ) : (
        <>
          <PlanningSummaryDashboard
            summary={summaryQuery.data}
            isLoading={summaryQuery.isLoading}
            error={summaryQuery.error}
            onRetry={() => void summaryQuery.refetch()}
          />

          <PlanningQueuePanel
            filters={filters}
            onFiltersChange={setFilters}
            onResetFilters={() => setFilters(INITIAL_FILTERS)}
            queueData={queueQuery.data}
            isLoading={queueQuery.isLoading}
            isFetching={queueQuery.isFetching}
            error={queueQuery.error}
            onRefresh={handleRefresh}
            canWritePlans={canWritePlans}
          />

          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Cpu className="size-3.5 shrink-0" />
            Customer identity and commercial PO details are omitted across the Production Planning
            workspace. Operation sequencing, machine eligibility &amp; tooling arrive in Stage 3D
            Part 2B.
          </p>
        </>
      )}
    </div>
  );
}
