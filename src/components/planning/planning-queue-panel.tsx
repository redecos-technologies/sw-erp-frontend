import { Link } from "@tanstack/react-router";
import { Calendar, FolderOpen, Play, RefreshCw, RotateCcw, Search } from "lucide-react";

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
import { normalizeProductionPlanApiError } from "@/hooks/use-production-plan-queries";
import { formatUomQuantity } from "@/lib/quantity-precision";
import { cn } from "@/lib/utils";
import type { WorkOrderPriority } from "@/types/api";
import type {
  PlanQueueSortField,
  PlanQueueStatusFilter,
  PlanningQueueItemDto,
  PlanningQueueResponse,
} from "@/types/production-plans";

export interface PlanningQueueFilterState {
  search: string;
  planningStatus: PlanQueueStatusFilter;
  priority: WorkOrderPriority | "ALL";
  dueFrom: string;
  dueTo: string;
  overdueOnly: boolean;
  sortBy: PlanQueueSortField;
  sortOrder: "asc" | "desc";
  page: number;
}

interface PlanningQueuePanelProps {
  filters: PlanningQueueFilterState;
  onFiltersChange: (next: PlanningQueueFilterState) => void;
  onResetFilters: () => void;
  queueData: PlanningQueueResponse | undefined;
  isLoading: boolean;
  isFetching: boolean;
  error: unknown;
  onRefresh: () => void;
  canWritePlans: boolean;
}

function PlanningQueueActionCell({
  item,
  canWritePlans,
}: {
  item: PlanningQueueItemDto;
  canWritePlans: boolean;
}) {
  if (!item.productionPlanId) {
    if (!canWritePlans) {
      return (
        <div className="flex flex-col items-end gap-0.5">
          <Button
            size="sm"
            variant="default"
            className="h-7 text-xs"
            disabled
            title="Programmer / Planner role required to start planning"
          >
            <Play className="mr-1 size-3" />
            Start Planning
          </Button>
          <span className="text-[10px] text-muted-foreground">Read-only</span>
        </div>
      );
    }

    return (
      <div className="flex flex-col items-end gap-0.5">
        <Button asChild size="sm" variant="default" className="h-7 text-xs">
          <Link
            to="/planning/new/$workOrderPartId"
            params={{ workOrderPartId: item.workOrderPart.id }}
          >
            <Play className="mr-1 size-3" />
            Start Planning
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-0.5">
      <Button asChild size="sm" variant="outline" className="h-7 text-xs">
        <Link to="/planning/$planId" params={{ planId: item.productionPlanId }}>
          <FolderOpen className="mr-1 size-3" />
          Open Plan
        </Link>
      </Button>
    </div>
  );
}

export function PlanningQueuePanel({
  filters,
  onFiltersChange,
  onResetFilters,
  queueData,
  isLoading,
  isFetching,
  error,
  onRefresh,
  canWritePlans,
}: PlanningQueuePanelProps) {
  const { formatDateOnly } = useDateTimeFormatter();
  const items = queueData?.items ?? [];
  const pagination = queueData?.pagination;
  const totalItems = pagination?.totalItems ?? 0;
  const totalPages = Math.max(1, pagination?.totalPages ?? 1);

  const hasActiveFilters =
    filters.search.trim() !== "" ||
    filters.planningStatus !== "ALL" ||
    filters.priority !== "ALL" ||
    filters.dueFrom !== "" ||
    filters.dueTo !== "" ||
    filters.overdueOnly;

  const hasInvalidDateRange =
    Boolean(filters.dueFrom) && Boolean(filters.dueTo) && filters.dueTo < filters.dueFrom;

  const normalizedError = error ? normalizeProductionPlanApiError(error) : null;

  return (
    <Section
      title="Production Planning Queue"
      description={
        pagination
          ? `${totalItems} released work order ${totalItems === 1 ? "part" : "parts"} matching current filters`
          : "Released work order parts queued for engineering planning"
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
              aria-label="Search planning queue"
              className="pl-8"
              placeholder="Search WO #, part #, name, drawing #, or material…"
              value={filters.search}
              onChange={(event) =>
                onFiltersChange({ ...filters, search: event.target.value, page: 1 })
              }
            />
          </div>

          <Select
            value={filters.planningStatus}
            onValueChange={(value) =>
              onFiltersChange({
                ...filters,
                planningStatus: value as PlanQueueStatusFilter,
                page: 1,
              })
            }
          >
            <SelectTrigger aria-label="Filter by planning status" className="w-[185px]">
              <SelectValue placeholder="Planning status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All planning states</SelectItem>
              <SelectItem value="UNPLANNED">Awaiting planning</SelectItem>
              <SelectItem value="DRAFT">Draft plan</SelectItem>
              <SelectItem value="RELEASED">Released plan</SelectItem>
              <SelectItem value="REVISION_IN_PROGRESS">Revision in progress</SelectItem>
              <SelectItem value="CANCELLED">Cancelled plan</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={filters.priority}
            onValueChange={(value) =>
              onFiltersChange({
                ...filters,
                priority: value as WorkOrderPriority | "ALL",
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
                PlanQueueSortField,
                "asc" | "desc",
              ];
              onFiltersChange({ ...filters, sortBy, sortOrder, page: 1 });
            }}
          >
            <SelectTrigger aria-label="Sort queue" className="w-[185px]">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="dueDate:asc">Earliest due date</SelectItem>
              <SelectItem value="dueDate:desc">Latest due date</SelectItem>
              <SelectItem value="priority:asc">Highest priority</SelectItem>
              <SelectItem value="partNumber:asc">Part # (A–Z)</SelectItem>
              <SelectItem value="workOrderNumber:asc">WO # (A–Z)</SelectItem>
              <SelectItem value="createdAt:desc">Newest order date</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <Label htmlFor="queue-due-from" className="text-xs text-muted-foreground">
              Due from
            </Label>
            <Input
              id="queue-due-from"
              type="date"
              className="h-8 w-[142px] text-xs"
              value={filters.dueFrom}
              onChange={(event) =>
                onFiltersChange({ ...filters, dueFrom: event.target.value, page: 1 })
              }
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Label htmlFor="queue-due-to" className="text-xs text-muted-foreground">
              Due to
            </Label>
            <Input
              id="queue-due-to"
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
              id="queue-overdue-only"
              checked={filters.overdueOnly}
              onCheckedChange={(checked) =>
                onFiltersChange({
                  ...filters,
                  overdueOnly: checked === true,
                  page: 1,
                })
              }
            />
            <Label htmlFor="queue-overdue-only" className="cursor-pointer text-xs font-medium">
              Overdue parts only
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
            title="Could not load planning queue"
            description={normalizedError.message}
            onRetry={onRefresh}
          />
        </div>
      ) : items.length === 0 ? (
        <div className="p-4">
          <EmptyState
            title="No parts in planning queue"
            description={
              hasActiveFilters
                ? "No released work order parts match your active search or filters."
                : "Released work order parts will appear here once released for production planning."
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
                <TableHead className="w-[140px]">Work Order / Pos</TableHead>
                <TableHead>Part &amp; Material</TableHead>
                <TableHead>Qty &amp; Commitment</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Planning Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => {
                const part = item.workOrderPart;
                const reqFormatted =
                  formatUomQuantity(part.requiredQuantity, part.unitOfMeasure) ??
                  part.requiredQuantity;
                const plannedFormatted = formatUomQuantity(item.plannedQuantity, part.unitOfMeasure);
                const remainingFormatted = formatUomQuantity(
                  item.remainingUncommittedQuantity,
                  part.unitOfMeasure,
                );
                const revNum =
                  item.activeReleasedRevisionNumber ?? item.currentRevisionNumber ?? null;

                return (
                  <TableRow key={part.id}>
                    <TableCell className="align-top">
                      <div className="font-mono text-xs font-semibold">{part.workOrderNumber}</div>
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        Pos #{part.positionNumber}
                      </div>
                      {part.workOrderTitle && (
                        <div className="mt-0.5 max-w-[160px] truncate text-[11px] text-muted-foreground">
                          {part.workOrderTitle}
                        </div>
                      )}
                    </TableCell>

                    <TableCell className="align-top">
                      <div className="font-mono text-xs font-semibold">{part.partNumber}</div>
                      <div className="text-xs text-foreground">{part.partName ?? "—"}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                        <span>{part.material}</span>
                        {part.drawingNumber && (
                          <span className="font-mono">
                            · {part.drawingNumber}
                            {part.drawingRevision ? ` Rev ${part.drawingRevision}` : ""}
                          </span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="align-top text-xs">
                      <div className="tabular font-semibold">
                        {reqFormatted} {part.unitOfMeasure}
                      </div>
                      {plannedFormatted && (
                        <div className="tabular mt-0.5 text-[11px] text-muted-foreground">
                          Plan: {plannedFormatted} {part.unitOfMeasure}
                          {remainingFormatted !== null ? ` · Rem: ${remainingFormatted}` : ""}
                        </div>
                      )}
                    </TableCell>

                    <TableCell className="align-top">
                      <StatusBadge status={part.priority} />
                    </TableCell>

                    <TableCell className="align-top text-xs">
                      <div
                        className={cn(
                          "tabular flex items-center gap-1 font-medium",
                          item.isOverdue && "text-destructive",
                        )}
                      >
                        <Calendar className="size-3 shrink-0" />
                        {formatDateOnly(part.dueDate)}
                      </div>
                      {item.isOverdue && (
                        <div className="mt-1">
                          <StatusBadge status="OVERDUE" />
                        </div>
                      )}
                    </TableCell>

                    <TableCell className="align-top">
                      <StatusBadge status={item.planningStatus} />
                      {item.planNumber && (
                        <div className="mt-1 font-mono text-[11px] text-muted-foreground">
                          {item.planNumber}
                          {revNum !== null ? ` · Rev v${revNum}` : ""}
                        </div>
                      )}
                    </TableCell>

                    <TableCell className="text-right align-top">
                      <PlanningQueueActionCell item={item} canWritePlans={canWritePlans} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-xs text-muted-foreground">
            <span className="tabular">
              Page {filters.page} of {totalPages} ({totalItems}{" "}
              {totalItems === 1 ? "part" : "parts"} total)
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
