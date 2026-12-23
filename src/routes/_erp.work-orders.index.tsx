import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Search } from "lucide-react";

import { KpiCard } from "@/components/common/kpi-card";
import { PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { WORK_ORDER_PRIORITY_OPTIONS } from "@/components/work-orders/work-order-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { useErp } from "@/context/erp-context";
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import {
  canManageWorkOrders,
  canReadWorkOrders,
  canViewWorkOrderCustomer,
  useWorkOrdersQuery,
  useWorkOrderSummaryQuery,
} from "@/hooks/use-erp-queries";
import type {
  ListWorkOrdersQuery,
  WorkOrderPriority,
  WorkOrderSortField,
  WorkOrderStatus,
} from "@/types/api";

export const Route = createFileRoute("/_erp/work-orders/")({
  component: WorkOrdersPage,
});

const PAGE_SIZE = 20;

function WorkOrdersPage() {
  const { role } = useErp();
  const { formatDateOnly } = useDateTimeFormatter();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<WorkOrderStatus | "ALL">("ALL");
  const [priority, setPriority] = useState<WorkOrderPriority | "ALL">("ALL");
  const [sortBy, setSortBy] = useState<WorkOrderSortField>("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  const canRead = canReadWorkOrders(role);
  const canManage = canManageWorkOrders(role);
  const showCustomer = canViewWorkOrderCustomer(role);

  const queryParams: ListWorkOrdersQuery = {
    page,
    limit: PAGE_SIZE,
    status,
    sortBy,
    sortOrder,
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(priority !== "ALL" ? { priority } : {}),
  };

  const workOrdersQuery = useWorkOrdersQuery(queryParams);
  const summaryQuery = useWorkOrderSummaryQuery();

  if (!canRead) {
    return <Unauthorized message="You do not have permission to view work orders." />;
  }

  const data = workOrdersQuery.data;
  const items = data?.items ?? [];
  const pagination = data?.pagination;
  const totalItems = pagination?.totalItems ?? 0;
  const totalPages = pagination?.totalPages ?? 0;
  const summary = summaryQuery.data;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Work Orders"
        description="Manage customer manufacturing orders, part specifications, priorities, releases, and cancellations."
        actions={
          canManage ? (
            <Button asChild size="sm">
              <Link to="/work-orders/new">
                <Plus className="mr-1.5 size-4" />
                New work order
              </Link>
            </Button>
          ) : undefined
        }
      />

      {summary && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <KpiCard label="Total Orders" value={summary.total} />
          <KpiCard label="Draft" value={summary.byStatus.draft} />
          <KpiCard label="Released" value={summary.byStatus.released} />
          <KpiCard label="Urgent Parts" value={summary.byPriority.urgent} />
          <KpiCard
            label="Overdue Parts"
            value={summary.overdueCount}
            hint={summary.overdueCount > 0 ? "Part due date passed" : "On schedule"}
          />
        </div>
      )}

      <Section
        title="Work order register"
        description={
          pagination
            ? `${totalItems} ${totalItems === 1 ? "work order" : "work orders"} matching current filters`
            : "Search and filter work orders"
        }
      >
        <div className="flex flex-wrap items-center gap-2.5 border-b px-4 py-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder={
                showCustomer
                  ? "Search WO #, title, customer, PO #, or part #…"
                  : "Search WO #, title, or part #…"
              }
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <Select
            value={status}
            onValueChange={(value) => {
              setStatus(value as WorkOrderStatus | "ALL");
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All statuses</SelectItem>
              <SelectItem value="DRAFT">Draft</SelectItem>
              <SelectItem value="RELEASED">Released</SelectItem>
              <SelectItem value="CANCELLED">Cancelled</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={priority}
            onValueChange={(value) => {
              setPriority(value as WorkOrderPriority | "ALL");
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All priorities</SelectItem>
              {WORK_ORDER_PRIORITY_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={`${sortBy}:${sortOrder}`}
            onValueChange={(value) => {
              const [nextSortBy, nextSortOrder] = value.split(":") as [
                WorkOrderSortField,
                "asc" | "desc",
              ];
              setSortBy(nextSortBy);
              setSortOrder(nextSortOrder);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[175px]">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt:desc">Newest first</SelectItem>
              <SelectItem value="dueDate:asc">Earliest ref due date</SelectItem>
              <SelectItem value="dueDate:desc">Latest ref due date</SelectItem>
              <SelectItem value="workOrderNumber:asc">WO # (A–Z)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {workOrdersQuery.isLoading ? (
          <div className="p-6">
            <LoadingState rows={6} />
          </div>
        ) : workOrdersQuery.isError ? (
          <div className="p-6">
            <ErrorState
              title="Could not load work orders"
              description={
                workOrdersQuery.error instanceof Error
                  ? workOrdersQuery.error.message
                  : "Failed to load work orders."
              }
              onRetry={() => void workOrdersQuery.refetch()}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No work orders found"
              description={
                search.trim() || status !== "ALL" || priority !== "ALL"
                  ? "No work orders match your active filter criteria."
                  : "Create your first customer work order to start tracking parts and release readiness."
              }
              action={
                canManage ? (
                  <Button asChild size="sm">
                    <Link to="/work-orders/new">
                      <Plus className="mr-1.5 size-4" />
                      New work order
                    </Link>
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
                  <TableHead className="w-[125px]">WO #</TableHead>
                  <TableHead>{showCustomer ? "Customer & Title" : "Order Title"}</TableHead>
                  {showCustomer && <TableHead>PO #</TableHead>}
                  <TableHead>Order / Part Due</TableHead>
                  <TableHead>Part Priorities</TableHead>
                  <TableHead>Parts</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((wo) => (
                  <TableRow key={wo.id}>
                    <TableCell className="font-mono text-xs font-medium text-muted-foreground">
                      <Link
                        to="/work-orders/$workOrderId"
                        params={{ workOrderId: wo.id }}
                        className="hover:text-foreground hover:underline"
                      >
                        {wo.workOrderNumber}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link
                        to="/work-orders/$workOrderId"
                        params={{ workOrderId: wo.id }}
                        className="font-medium hover:underline"
                      >
                        {wo.title ?? (showCustomer && wo.customer ? wo.customer.customerName : wo.workOrderNumber)}
                      </Link>
                      {showCustomer && wo.customer && (
                        <div className="text-xs text-muted-foreground">
                          {wo.customer.customerCode} — {wo.customer.customerName}
                        </div>
                      )}
                    </TableCell>
                    {showCustomer && (
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {wo.customerPoNumber ?? "—"}
                      </TableCell>
                    )}
                    <TableCell className="text-xs">
                      <div>Order: {formatDateOnly(wo.orderDate)}</div>
                      <div className="font-medium">
                        Part due: {wo.earliestPartDueDate ? formatDateOnly(wo.earliestPartDueDate) : "—"}
                      </div>
                      {wo.dueDate && (
                        <div className="text-muted-foreground">Order ref: {formatDateOnly(wo.dueDate)}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      {wo.partCount === 0 ? (
                        <span className="text-xs text-muted-foreground">No parts</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {wo.partPrioritySummary.urgent > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs">
                              <StatusBadge status="URGENT" />
                              <span className="font-mono text-muted-foreground">
                                ×{wo.partPrioritySummary.urgent}
                              </span>
                            </span>
                          )}
                          {wo.partPrioritySummary.strict > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs">
                              <StatusBadge status="STRICT" />
                              <span className="font-mono text-muted-foreground">
                                ×{wo.partPrioritySummary.strict}
                              </span>
                            </span>
                          )}
                          {wo.partPrioritySummary.flexible > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs">
                              <StatusBadge status="FLEXIBLE" />
                              <span className="font-mono text-muted-foreground">
                                ×{wo.partPrioritySummary.flexible}
                              </span>
                            </span>
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{wo.partCount}</TableCell>
                    <TableCell>
                      <StatusBadge status={wo.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link to="/work-orders/$workOrderId" params={{ workOrderId: wo.id }}>
                          View
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground">
                <span>
                  Page {page} of {totalPages} ({totalItems} total)
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Section>
    </div>
  );
}
