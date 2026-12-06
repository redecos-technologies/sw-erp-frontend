import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { CheckCircle2, Clock, Lock, PackageCheck, Plus, Search, Truck } from "lucide-react";
import { toast } from "sonner";

import { KpiCard, KpiGrid } from "@/components/common/kpi-card";
import { PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { CreateDispatchDialog } from "@/components/dispatch/dispatch-dialogs";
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
import { roleUser } from "@/config/roles";
import { useErp } from "@/context/erp-context";
import {
  canManageDispatch,
  canReadDispatch,
  useCreateDispatchMutation,
  useDispatchesQuery,
  useDispatchSummaryQuery,
  useInvoicesEligibleForDispatchQuery,
} from "@/hooks/use-qc-dispatch-queries";
import type { CreateDispatchRequest, DispatchStatus, ListDispatchesQuery } from "@/types/qc-dispatch";

export const Route = createFileRoute("/_erp/dispatch/")({
  component: DispatchDashboardPage,
});

const PAGE_SIZE = 5;

function DispatchDashboardPage() {
  const navigate = useNavigate();
  const { role, isAuthenticated, authUser } = useErp();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<DispatchStatus | "ALL">("ALL");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);

  const canRead = canReadDispatch(role);
  const canManage = canManageDispatch(role);

  const queryParams: ListDispatchesQuery = {
    page,
    limit: PAGE_SIZE,
    status,
    ...(search.trim() ? { search: search.trim() } : {}),
  };

  const dispatchListQuery = useDispatchesQuery(queryParams);
  const summaryQuery = useDispatchSummaryQuery();
  const eligibleInvoicesQuery = useInvoicesEligibleForDispatchQuery();
  const createDispatch = useCreateDispatchMutation();

  if (!canRead) {
    return (
      <Unauthorized message="Only Owner, Admin, and Dispatch / Billing can access Dispatch." />
    );
  }

  const items = dispatchListQuery.data?.items ?? [];
  const pagination = dispatchListQuery.data?.pagination;
  const totalItems = pagination?.totalItems ?? 0;
  const totalPages = pagination?.totalPages ?? 0;
  const summary = summaryQuery.data;
  const eligibleInvoices = eligibleInvoicesQuery.data ?? [];
  const actorName = isAuthenticated && authUser ? authUser.fullName : roleUser(role);

  async function handleCreateDispatch(payload: CreateDispatchRequest) {
    const created = await createDispatch.mutateAsync(payload);
    toast.success(`Dispatch ${created.dispatchNumber} created`);
    void navigate({ to: "/dispatch/$dispatchId", params: { dispatchId: created.id } });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Commercial"
        title="Dispatch Dashboard"
        description={
          canManage
            ? "Create dispatches from generated invoices and record Ready for Dispatch, Dispatched, and Delivered statuses."
            : "Read-only monitoring of commercial dispatch schedules and delivery statuses."
        }
        actions={
          canManage ? (
            <Button
              size="sm"
              disabled={eligibleInvoices.length === 0}
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="mr-1.5 size-4" />
              Create dispatch ({eligibleInvoices.length} ready)
            </Button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs text-muted-foreground">
              <Lock className="size-3.5" />
              Read-only monitor
            </span>
          )
        }
      />

      {summary && (
        <KpiGrid cols={4}>
          <KpiCard
            label="Pending Dispatch"
            value={summary.pendingCount}
            icon={Clock}
            tone="warning"
          />
          <KpiCard
            label="Ready for Dispatch"
            value={summary.readyForDispatchCount}
            icon={PackageCheck}
            tone="teal"
          />
          <KpiCard
            label="Dispatched"
            value={summary.dispatchedCount}
            icon={Truck}
          />
          <KpiCard
            label="Delivered"
            value={summary.deliveredCount}
            icon={CheckCircle2}
            tone="success"
          />
        </KpiGrid>
      )}

      <Section
        title="Dispatch Register"
        description={
          pagination
            ? `${totalItems} ${totalItems === 1 ? "dispatch" : "dispatches"} matching current filters`
            : "Track dispatches and carrier references"
        }
      >
        <div className="flex flex-wrap items-center gap-2.5 border-b px-4 py-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="Search Dispatch #, Invoice #, WO #, customer, or reference #…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v as DispatchStatus | "ALL");
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[185px]">
              <SelectValue placeholder="Dispatch Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All statuses</SelectItem>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="READY_FOR_DISPATCH">Ready for dispatch</SelectItem>
              <SelectItem value="DISPATCHED">Dispatched</SelectItem>
              <SelectItem value="DELIVERED">Delivered</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {dispatchListQuery.isLoading ? (
          <div className="p-6">
            <LoadingState rows={6} />
          </div>
        ) : dispatchListQuery.isError ? (
          <div className="p-6">
            <ErrorState
              title="Could not load dispatches"
              description={
                dispatchListQuery.error instanceof Error
                  ? dispatchListQuery.error.message
                  : "Failed to load dispatch records."
              }
              onRetry={() => void dispatchListQuery.refetch()}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No dispatch records found"
              description={
                search.trim() || status !== "ALL"
                  ? "No dispatches match your active filters."
                  : "Generate an invoice first to create a dispatch record."
              }
            />
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dispatch #</TableHead>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Work Order #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Dispatch Date</TableHead>
                  <TableHead>Reference / Transport</TableHead>
                  <TableHead>Dispatch Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((dsp) => (
                  <TableRow key={dsp.id}>
                    <TableCell className="font-mono text-xs font-medium">
                      <Link
                        to="/dispatch/$dispatchId"
                        params={{ dispatchId: dsp.id }}
                        className="text-primary hover:underline"
                      >
                        {dsp.dispatchNumber}
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      <Link
                        to="/invoices/$invoiceId"
                        params={{ invoiceId: dsp.invoiceId }}
                        className="hover:underline"
                      >
                        {dsp.invoiceNumber}
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{dsp.workOrderNumber}</TableCell>
                    <TableCell>
                      <div className="text-sm font-medium">{dsp.customerName}</div>
                      <div className="font-mono text-xs text-muted-foreground">
                        {dsp.customerCode}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {dsp.dispatchDate}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      <div className="font-mono">{dsp.dispatchReferenceNumber ?? "—"}</div>
                      {dsp.transportDetails && (
                        <div className="max-w-[200px] truncate">{dsp.transportDetails}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={dsp.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link to="/dispatch/$dispatchId" params={{ dispatchId: dsp.id }}>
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

      {canManage && (
        <CreateDispatchDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          eligibleInvoices={eligibleInvoices}
          createdBy={actorName}
          isPending={createDispatch.isPending}
          onConfirm={handleCreateDispatch}
        />
      )}
    </div>
  );
}
