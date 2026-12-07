import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Clock, Layers, RotateCcw, Search, XCircle } from "lucide-react";

import { KpiCard, KpiGrid } from "@/components/common/kpi-card";
import { PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { CurrentShiftBanner } from "@/components/qc/current-shift-banner";
import { StatusBadge } from "@/components/common/status-badge";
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
import {
  canPerformQcInspection,
  canReadQc,
  useQcSubmissionsQuery,
  useQcSummaryQuery,
} from "@/hooks/use-qc-dispatch-queries";
import type { ListQcSubmissionsQuery, QcStatus } from "@/types/qc-dispatch";

export const Route = createFileRoute("/_erp/qc/")({
  component: QcDashboardPage,
});

const PAGE_SIZE = 5;

const QC_STATUS_FILTERS: Array<{ value: QcStatus | "ALL"; label: string }> = [
  { value: "ALL", label: "All statuses" },
  { value: "PENDING_QC", label: "Pending QC" },
  { value: "PARTIALLY_ACCEPTED", label: "Partially accepted" },
  { value: "ACCEPTED", label: "Accepted" },
  { value: "REWORK_PENDING", label: "Rework pending" },
  { value: "REJECTED", label: "Rejected" },
];

function QcDashboardPage() {
  const { role } = useErp();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<QcStatus | "ALL">("ALL");
  const [page, setPage] = useState(1);

  const canRead = canReadQc(role);
  const canInspect = canPerformQcInspection(role);
  const showCustomer = role === "owner" || role === "admin" || role === "dispatch";

  const queryParams: ListQcSubmissionsQuery = {
    page,
    limit: PAGE_SIZE,
    status,
    ...(search.trim() ? { search: search.trim() } : {}),
  };

  const qcListQuery = useQcSubmissionsQuery(queryParams);
  const summaryQuery = useQcSummaryQuery();

  if (!canRead) {
    return <Unauthorized message="Only Owner, Admin, and Quality Control can access QC Management." />;
  }

  const items = qcListQuery.data?.items ?? [];
  const pagination = qcListQuery.data?.pagination;
  const totalItems = pagination?.totalItems ?? 0;
  const totalPages = pagination?.totalPages ?? 0;
  const summary = summaryQuery.data;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Quality Control"
        title="QC Dashboard"
        description={
          canInspect
            ? "Inspect physical pieces individually, track rework cycles, and verify active shift coverage."
            : "Read-only monitoring of individual piece QC outcomes, rework queues, and shift coverage."
        }
      />

      <CurrentShiftBanner />

      {summary && (
        <KpiGrid cols={5}>
          <KpiCard label="Pending QC" value={summary.pendingQcCount} icon={Clock} tone="warning" />
          <KpiCard
            label="Fully Accepted"
            value={summary.fullyAcceptedCount}
            icon={CheckCircle2}
            tone="success"
          />
          <KpiCard
            label="Partially Accepted"
            value={summary.partiallyAcceptedCount}
            icon={Layers}
            tone="teal"
          />
          <KpiCard
            label="Rework Pending"
            value={summary.reworkPendingCount}
            icon={RotateCcw}
            tone="warning"
          />
          <KpiCard
            label="Rejected Pieces"
            value={summary.totalRejectedPieces}
            icon={XCircle}
            tone="danger"
          />
        </KpiGrid>
      )}

      <Section
        title="QC Inspection Queue"
        description={
          pagination
            ? `${totalItems} ${totalItems === 1 ? "submission" : "submissions"} matching current filters`
            : "Part submissions awaiting or completed in QC"
        }
      >
        <div className="flex flex-wrap items-center gap-2.5 border-b px-4 py-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder={
                showCustomer
                  ? "Search WO #, part #, description, or customer…"
                  : "Search WO #, part #, or description…"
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
              setStatus(value as QcStatus | "ALL");
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[185px]">
              <SelectValue placeholder="QC Status" />
            </SelectTrigger>
            <SelectContent>
              {QC_STATUS_FILTERS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {qcListQuery.isLoading ? (
          <div className="p-6">
            <LoadingState rows={6} />
          </div>
        ) : qcListQuery.isError ? (
          <div className="p-6">
            <ErrorState
              title="Could not load QC submissions"
              description={
                qcListQuery.error instanceof Error
                  ? qcListQuery.error.message
                  : "Failed to load QC queue."
              }
              onRetry={() => void qcListQuery.refetch()}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No QC submissions found"
              description={
                search.trim() || status !== "ALL"
                  ? "No QC records match your active search or status filter."
                  : "Parts submitted to Quality Control appear here for inspection."
              }
            />
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Work Order #</TableHead>
                  <TableHead>Part #</TableHead>
                  <TableHead>Part Description</TableHead>
                  <TableHead>Total Qty</TableHead>
                  <TableHead>Submitted for QC</TableHead>
                  <TableHead>QC Status</TableHead>
                  <TableHead>Submission Date</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => {
                  const available = item.pendingQuantity + item.reworkQuantity;
                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="font-mono text-xs font-medium">{item.workOrderNumber}</div>
                        {showCustomer && item.customerName && (
                          <div className="text-xs text-muted-foreground">{item.customerName}</div>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-medium">
                        {item.partNumber}
                      </TableCell>
                      <TableCell className="text-sm">{item.partDescription}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {item.totalQuantity} {item.unitOfMeasure}
                      </TableCell>
                      <TableCell className="text-xs">
                        <div className="font-mono font-medium">
                          {item.submittedQuantity} {item.unitOfMeasure} ({item.inspectedQuantity} inspected · {item.pendingQuantity} pending)
                        </div>
                        <div className="text-muted-foreground">
                          Acc: {item.acceptedQuantity} · Rework: {item.reworkQuantity} · Rej: {item.rejectedQuantity}
                        </div>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={item.qcStatus} />
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {item.submissionDate}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          asChild
                          variant={canInspect && available > 0 ? "default" : "ghost"}
                          size="sm"
                        >
                          <Link to="/qc/$submissionId" params={{ submissionId: item.id }}>
                            {canInspect && available > 0 ? "Inspect" : "View"}
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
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
