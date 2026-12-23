import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ClipboardList, Eye, ShieldAlert } from "lucide-react";

import { PageHeader, Section } from "@/components/common/page-header";
import { Unauthorized } from "@/components/common/states";
import {
  ShopFloorBatchQueuePanel,
  type ShopFloorQueueFilterState,
} from "@/components/shop-floor/shop-floor-batch-queue-panel";
import { ShopFloorMachineAvailabilityPanel } from "@/components/shop-floor/shop-floor-machine-availability-panel";
import { ShopFloorSummaryCards } from "@/components/shop-floor/shop-floor-summary-cards";
import { Button } from "@/components/ui/button";
import { useErp } from "@/context/erp-context";
import {
  canAccessShopFloorWorkspace,
  useShopFloorBatchesQuery,
  useShopFloorSummaryQuery,
} from "@/hooks/use-shop-floor-queries";
import type { ListShopFloorBatchesQuery } from "@/types/shop-floor";

export const Route = createFileRoute("/_erp/shop-floor/")({
  head: () => ({
    meta: [{ title: "Shop Floor · Single Window ERP" }],
  }),
  component: ShopFloorDashboardPage,
});

const PAGE_SIZE = 20;

const INITIAL_FILTERS: ShopFloorQueueFilterState = {
  search: "",
  status: "ALL",
  priority: "ALL",
  dueFrom: "",
  dueTo: "",
  overdueOnly: false,
  sortBy: "dueDate",
  sortOrder: "asc",
  page: 1,
};

function ShopFloorDashboardPage() {
  const { isAuthenticated, role, authUser } = useErp();
  const [filters, setFilters] = useState<ShopFloorQueueFilterState>(INITIAL_FILTERS);

  const canAccess = canAccessShopFloorWorkspace(role, authUser?.permissions);
  const hasInvalidDateRange =
    Boolean(filters.dueFrom) && Boolean(filters.dueTo) && filters.dueTo < filters.dueFrom;

  const queryParams: ListShopFloorBatchesQuery = {
    page: filters.page,
    limit: PAGE_SIZE,
    status: filters.status,
    priority: filters.priority,
    sortBy: filters.sortBy,
    sortOrder: filters.sortOrder,
    ...(filters.search.trim() ? { search: filters.search.trim() } : {}),
    ...(!hasInvalidDateRange && filters.dueFrom ? { dueFrom: filters.dueFrom } : {}),
    ...(!hasInvalidDateRange && filters.dueTo ? { dueTo: filters.dueTo } : {}),
    ...(filters.overdueOnly ? { overdueOnly: true } : {}),
  };

  const summaryQuery = useShopFloorSummaryQuery({ enabled: canAccess });
  const queueQuery = useShopFloorBatchesQuery(queryParams, {
    enabled: canAccess && !hasInvalidDateRange,
  });

  if (!canAccess) {
    return (
      <Unauthorized message="You do not have permission to access the Shop Floor workspace." />
    );
  }

  const handleRefresh = () => {
    void summaryQuery.refetch();
    void queueQuery.refetch();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Manufacturing · Operations"
        title="Shop Floor Dashboard & Queue"
        description="Read-only production batch dispatch queue, pinned routing revisions, and CNC machine availability."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md border bg-muted/50 px-2.5 py-1 text-xs font-medium text-muted-foreground">
              <Eye className="size-3.5" />
              Read-Only (Stage 4A)
            </span>
            <Button asChild size="sm" variant="outline">
              <Link to="/work-orders">
                <ClipboardList className="mr-1.5 size-4" />
                Work Orders
              </Link>
            </Button>
          </div>
        }
      />

      {!isAuthenticated ? (
        <Section
          title="Authentication Required"
          description="Sign in with an authorized Shop Floor IC, Admin, or Owner account to inspect live batches."
        >
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-2">
              <ShieldAlert className="size-4 text-warning" />
              No synthetic or demo shop-floor records are displayed. Authenticate to inspect your
              company&apos;s live production queue.
            </span>
            <Button asChild size="sm">
              <Link to="/login">Sign in</Link>
            </Button>
          </div>
        </Section>
      ) : (
        <>
          <ShopFloorSummaryCards
            summary={summaryQuery.data}
            isLoading={summaryQuery.isLoading}
            error={summaryQuery.error}
            onRetry={() => void summaryQuery.refetch()}
          />

          <ShopFloorBatchQueuePanel
            filters={filters}
            onFiltersChange={setFilters}
            onResetFilters={() => setFilters(INITIAL_FILTERS)}
            queueData={queueQuery.data}
            isLoading={queueQuery.isLoading}
            isFetching={queueQuery.isFetching}
            error={queueQuery.error}
            onRefresh={handleRefresh}
          />

          <ShopFloorMachineAvailabilityPanel />

          <p className="text-[11px] text-muted-foreground">
            Customer identity, commercial PO details, and financial rates are omitted across Shop
            Floor screens. Production execution actions will arrive in Stage 4B.
          </p>
        </>
      )}
    </div>
  );
}
