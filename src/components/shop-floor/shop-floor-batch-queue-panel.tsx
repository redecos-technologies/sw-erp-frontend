import { Link } from "@tanstack/react-router";
import { Calendar, Eye, RefreshCw, RotateCcw, Search } from "lucide-react";

import { Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import { formatUomQuantity } from "@/lib/quantity-precision";
import { cn } from "@/lib/utils";
import { normalizeProductionPlanApiError } from "@/services/production-plans-api";
import type { WorkOrderPriority } from "@/types/api";
import type { ProductionBatchStatus } from "@/types/production-plans";
import type { ShopFloorBatchListResponse, ShopFloorBatchSortField } from "@/types/shop-floor";

export interface ShopFloorQueueFilterState {
  search: string;
  status: "ALL" | ProductionBatchStatus;
  priority: "ALL" | WorkOrderPriority;
  dueFrom: string;
  dueTo: string;
  overdueOnly: boolean;
  sortBy: ShopFloorBatchSortField;
  sortOrder: "asc" | "desc";
  page: number;
}

interface ShopFloorBatchQueuePanelProps {
  filters: ShopFloorQueueFilterState;
  onFiltersChange: (next: ShopFloorQueueFilterState) => void;
  onResetFilters: () => void;
  queueData: ShopFloorBatchListResponse | undefined;
  isLoading: boolean;
  isFetching: boolean;
  error: unknown;
  onRefresh: () => void;
}

export function ShopFloorBatchQueuePanel({
  filters,
  onFiltersChange,
  onResetFilters,
  queueData,
  isLoading,
  isFetching,
  error,
  onRefresh,
}: ShopFloorBatchQueuePanelProps) {
  const { formatDateOnly, formatDateTime } = useDateTimeFormatter();
  const items = queueData?.items ?? [];
  const pagination = queueData?.pagination;
  const totalItems = pagination?.totalItems ?? 0;
  const totalPages = Math.max(1, pagination?.totalPages ?? 1);

  const hasActiveFilters =
    filters.search.trim() !== "" ||
    filters.status !== "ALL" ||
    filters.priority !== "ALL" ||
    filters.dueFrom !== "" ||
    filters.dueTo !== "" ||
    filters.overdueOnly;

  const hasInvalidDateRange =
    Boolean(filters.dueFrom) && Boolean(filters.dueTo) && filters.dueTo < filters.dueFrom;

  const normalizedError = error ? normalizeProductionPlanApiError(error) : null;

  return (
    <Section
      title="Production Batch Queue"
      description={
        pagination
          ? `${totalItems} ${totalItems === 1 ? "batch" : "batches"} pinned to released/historical revisions`
          : "Server-filtered shop floor production batches (read-only)"
      }
      actions={
        <div className="flex items-center gap-2">
          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs"
              onClick={onResetFilters}
            >
              <RotateCcw className="mr-1 size-3" />
              Clear filters
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={onRefresh}
            disabled={isFetching}
          >
            <RefreshCw className={cn("mr-1 size-3", isFetching && "animate-spin")} />
            {isFetching ? "Refreshing…" : "Refresh"}
          </Button>
        </div>
      }
    >
      {/* Server-side filter toolbar */}
      <div className="space-y-2.5 border-b px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[230px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              aria-label="Search shop floor batches"
              className="pl-8"
              placeholder="Search batch #, plan #, WO #, part #, or material…"
              value={filters.search}
              onChange={(event) =>
                onFiltersChange({ ...filters, search: event.target.value, page: 1 })
              }
            />
          </div>

          <Select
            value={filters.status}
            onValueChange={(value) =>
              onFiltersChange({
                ...filters,
                status: value as "ALL" | ProductionBatchStatus,
                page: 1,
              })
            }
          >
            <SelectTrigger aria-label="Filter by batch status" className="w-[180px]">
              <SelectValue placeholder="Batch status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All batch statuses</SelectItem>
              <SelectItem value="PLANNED">Planned</SelectItem>
              <SelectItem value="RELEASED_TO_FLOOR">Released to floor</SelectItem>
              <SelectItem value="IN_PROGRESS">In progress</SelectItem>
              <SelectItem value="COMPLETED">Completed</SelectItem>
              <SelectItem value="CANCELLED">Cancelled</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={filters.priority}
            onValueChange={(value) =>
              onFiltersChange({
                ...filters,
                priority: value as "ALL" | WorkOrderPriority,
                page: 1,
              })
            }
          >
            <SelectTrigger aria-label="Filter by part priority" className="w-[145px]">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All priorities</SelectItem>
              <SelectItem value="URGENT">Urgent</SelectItem>
              <SelectItem value="STRICT">Strict</SelectItem>
              <SelectItem value="FLEXIBLE">Flexible</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={`${filters.sortBy}:${filters.sortOrder}`}
            onValueChange={(value) => {
              const [sortBy, sortOrder] = value.split(":") as [
                ShopFloorBatchSortField,
                "asc" | "desc",
              ];
              onFiltersChange({ ...filters, sortBy, sortOrder, page: 1 });
            }}
          >
            <SelectTrigger aria-label="Sort shop floor queue" className="w-[185px]">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="dueDate:asc">Earliest due date</SelectItem>
              <SelectItem value="dueDate:desc">Latest due date</SelectItem>
              <SelectItem value="priority:asc">Highest priority</SelectItem>
              <SelectItem value="status:asc">Batch status</SelectItem>
              <SelectItem value="batchNumber:asc">Batch # (A–Z)</SelectItem>
              <SelectItem value="createdAt:desc">Newest created</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <Label htmlFor="sf-due-from" className="text-xs text-muted-foreground">
              Due from
            </Label>
            <Input
              id="sf-due-from"
              type="date"
              className="h-8 w-[142px] text-xs"
              value={filters.dueFrom}
              onChange={(event) =>
                onFiltersChange({ ...filters, dueFrom: event.target.value, page: 1 })
              }
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Label htmlFor="sf-due-to" className="text-xs text-muted-foreground">
              Due to
            </Label>
            <Input
              id="sf-due-to"
              type="date"
              className="h-8 w-[142px] text-xs"
              value={filters.dueTo}
              onChange={(event) =>
                onFiltersChange({ ...filters, dueTo: event.target.value, page: 1 })
              }
            />
          </div>

          <div className="flex items-center gap-2 pl-1">
            <Checkbox
              id="sf-overdue-only"
              checked={filters.overdueOnly}
              onCheckedChange={(checked) =>
                onFiltersChange({
                  ...filters,
                  overdueOnly: checked === true,
                  page: 1,
                })
              }
            />
            <Label htmlFor="sf-overdue-only" className="cursor-pointer text-xs font-medium">
              Overdue batches only
            </Label>
          </div>

          {hasInvalidDateRange && (
            <span className="text-xs font-medium text-destructive">
              &ldquo;Due to&rdquo; date must be on or after &ldquo;Due from&rdquo; date.
            </span>
          )}
        </div>
      </div>

      {/* Queue body */}
      {isLoading ? (
        <div className="p-4">
          <LoadingState rows={6} />
        </div>
      ) : normalizedError ? (
        <div className="p-4">
          <ErrorState
            title="Could not load shop floor batch queue"
            description={normalizedError.message}
            onRetry={onRefresh}
          />
        </div>
      ) : items.length === 0 ? (
        <div className="p-4">
          <EmptyState
            title="No batches in shop floor queue"
            description={
              hasActiveFilters
                ? "No production batches match your current search or filter criteria."
                : "Batches created against released production plan revisions will appear here."
            }
            action={
              hasActiveFilters ? (
                <Button type="button" size="sm" variant="outline" onClick={onResetFilters}>
                  Reset filters
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Batch / Created</TableHead>
                <TableHead>Work Order / Part</TableHead>
                <TableHead>Batch Qty</TableHead>
                <TableHead>Pinned Revision</TableHead>
                <TableHead>Routing / Lead Op</TableHead>
                <TableHead>Priority &amp; Due</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => {
                const part = item.workOrderPart;
                const qtyFormatted =
                  formatUomQuantity(item.batchQuantity, item.unitOfMeasure) ?? item.batchQuantity;
                const hasNewerActiveRevision =
                  item.activeReleasedRevisionNumber !== null &&
                  item.activeReleasedRevisionNumber !== item.pinnedRevisionNumber;

                return (
                  <TableRow key={item.id}>
                    <TableCell className="align-top">
                      <Link
                        to="/shop-floor/$batchId"
                        params={{ batchId: item.id }}
                        className="font-mono text-xs font-semibold text-primary hover:underline"
                      >
                        {item.batchNumber}
                      </Link>
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        {item.batchType} · {formatDateTime(item.createdAt)}
                      </div>
                    </TableCell>

                    <TableCell className="align-top">
                      <div className="font-mono text-xs font-semibold">
                        {part.workOrderNumber} · Pos #{part.positionNumber}
                      </div>
                      <div className="text-xs font-medium text-foreground">
                        <span className="font-mono">{part.partNumber}</span>
                        {part.partName ? ` — ${part.partName}` : ""}
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        {part.material}
                      </div>
                    </TableCell>

                    <TableCell className="align-top text-xs">
                      <div className="tabular font-semibold">
                        {qtyFormatted} {item.unitOfMeasure}
                      </div>
                    </TableCell>

                    <TableCell className="align-top text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-semibold">
                          Rev v{item.pinnedRevisionNumber}
                        </span>
                        <StatusBadge status={item.pinnedRevisionStatus} />
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                        {item.planNumber}
                        {hasNewerActiveRevision
                          ? ` (Active: v${item.activeReleasedRevisionNumber})`
                          : ""}
                      </div>
                    </TableCell>

                    <TableCell className="align-top text-xs">
                      {item.leadOperation ? (
                        <div>
                          <div className="font-medium">
                            <span className="font-mono">{item.leadOperation.operationNumber}</span>{" "}
                            {item.leadOperation.operationName}
                          </div>
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            {item.pinnedRevisionOperationCount}{" "}
                            {item.pinnedRevisionOperationCount === 1 ? "step" : "steps"}
                            {item.leadOperation.assignedMachineCode
                              ? ` · ${item.leadOperation.assignedMachineCode}${item.leadOperation.shopFloorBay ? ` (${item.leadOperation.shopFloorBay})` : ""}`
                              : " · Manual / Unassigned"}
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>

                    <TableCell className="align-top text-xs">
                      <div className="flex flex-wrap items-center gap-1">
                        <StatusBadge status={part.priority} />
                        {item.isOverdue && <StatusBadge status="OVERDUE" />}
                      </div>
                      <div
                        className={cn(
                          "tabular mt-1 flex items-center gap-1 font-medium",
                          item.isOverdue && "text-destructive",
                        )}
                      >
                        <Calendar className="size-3 shrink-0" />
                        {formatDateOnly(part.dueDate)}
                      </div>
                    </TableCell>

                    <TableCell className="align-top">
                      <StatusBadge status={item.status} />
                    </TableCell>

                    <TableCell className="text-right align-top">
                      <Button asChild size="sm" variant="outline" className="h-7 text-xs">
                        <Link to="/shop-floor/$batchId" params={{ batchId: item.id }}>
                          <Eye className="mr-1 size-3" />
                          View Batch
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-xs text-muted-foreground">
            <span className="tabular">
              Page {filters.page} of {totalPages} ({totalItems}{" "}
              {totalItems === 1 ? "batch" : "batches"} total)
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                disabled={filters.page <= 1 || isFetching}
                onClick={() => onFiltersChange({ ...filters, page: Math.max(1, filters.page - 1) })}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                disabled={filters.page >= totalPages || isFetching}
                onClick={() => onFiltersChange({ ...filters, page: filters.page + 1 })}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </Section>
  );
}
