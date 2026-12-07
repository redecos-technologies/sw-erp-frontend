import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Lock,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { KpiCard, KpiGrid } from "@/components/common/kpi-card";
import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { CurrentShiftBanner } from "@/components/qc/current-shift-banner";
import { QcPieceInspector } from "@/components/qc/qc-piece-inspector";
import { Button } from "@/components/ui/button";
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
  canPerformQcInspection,
  canReadQc,
  useInspectQcPieceMutation,
  useQcSubmissionDetailQuery,
} from "@/hooks/use-qc-dispatch-queries";
import type { QcInspectionOutcome } from "@/types/qc-dispatch";

export const Route = createFileRoute("/_erp/qc/$submissionId")({
  component: QcInspectionDetailPage,
});

function formatTimestamp(value: string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString();
}

function QcInspectionDetailPage() {
  const { submissionId } = Route.useParams();
  const { role, isAuthenticated, authUser } = useErp();

  const canRead = canReadQc(role);
  const canInspect = canPerformQcInspection(role);
  const showCustomer = role === "owner" || role === "admin" || role === "dispatch";

  const detailQuery = useQcSubmissionDetailQuery(submissionId);
  const inspectPiece = useInspectQcPieceMutation(submissionId);

  if (!canRead) {
    return <Unauthorized message="Only Owner, Admin, and Quality Control can view QC details." />;
  }

  if (detailQuery.isLoading) {
    return <LoadingState rows={6} />;
  }

  if (detailQuery.isError) {
    return (
      <ErrorState
        title="Could not load QC submission"
        description={
          detailQuery.error instanceof Error ? detailQuery.error.message : "Failed to load QC record."
        }
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  const submission = detailQuery.data;
  if (!submission) {
    return (
      <EmptyState
        title="QC submission not found"
        description="The requested QC submission does not exist."
        action={
          <Button asChild variant="outline" size="sm">
            <Link to="/qc">Back to QC dashboard</Link>
          </Button>
        }
      />
    );
  }

  const actorName = isAuthenticated && authUser ? authUser.fullName : roleUser(role);
  const totalSubmitted = Math.max(submission.submittedQuantity, 1);

  async function handleInspectPiece(payload: {
    qcPieceId: string;
    outcome: QcInspectionOutcome;
    remarks?: string | undefined;
  }) {
    const updated = await inspectPiece.mutateAsync({
      qcPieceId: payload.qcPieceId,
      outcome: payload.outcome,
      ...(payload.remarks ? { remarks: payload.remarks } : {}),
      inspectedBy: actorName,
    });
    const piece = updated.pieces.find((p) => p.id === payload.qcPieceId);
    toast.success(
      `Piece ${piece?.pieceCode ?? ""} recorded as ${payload.outcome}.`,
    );
    return updated;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={
          <Link to="/qc" className="inline-flex items-center gap-1 hover:text-foreground">
            <ArrowLeft className="size-3.5" />
            QC Dashboard
          </Link>
        }
        title={`${submission.partNumber} · ${submission.partDescription}`}
        description={
          showCustomer && submission.customerCode && submission.customerName
            ? `${submission.workOrderNumber} · ${submission.customerCode} — ${submission.customerName}`
            : submission.workOrderNumber
        }
        actions={<StatusBadge status={submission.qcStatus} />}
      />

      <CurrentShiftBanner />

      {/* Aggregate Piece Counts Calculated Automatically from Individual Piece Records */}
      <KpiGrid cols={6}>
        <KpiCard
          label="Total Submitted"
          value={`${submission.submittedQuantity} ${submission.unitOfMeasure}`}
          icon={ClipboardCheck}
        />
        <KpiCard
          label="Inspected"
          value={`${submission.inspectedQuantity} ${submission.unitOfMeasure}`}
          icon={ClipboardCheck}
          tone="teal"
        />
        <KpiCard
          label="Pending Inspection"
          value={`${submission.pendingQuantity} ${submission.unitOfMeasure}`}
          icon={Clock}
          tone="warning"
        />
        <KpiCard
          label="Accepted (Invoice Eligible)"
          value={`${submission.acceptedQuantity} ${submission.unitOfMeasure}`}
          icon={CheckCircle2}
          tone="success"
          hint={`${submission.eligibleForInvoiceQuantity} uninvoiced`}
        />
        <KpiCard
          label="Rework Pending"
          value={`${submission.reworkQuantity} ${submission.unitOfMeasure}`}
          icon={RotateCcw}
          tone="warning"
        />
        <KpiCard
          label="Rejected"
          value={`${submission.rejectedQuantity} ${submission.unitOfMeasure}`}
          icon={XCircle}
          tone="danger"
        />
      </KpiGrid>

      <Section title="Work Order & Part Metadata">
        <div className="grid gap-4 p-4 lg:grid-cols-2">
          <dl className="divide-y">
            <DetailRow label="Work Order #">
              {submission.workOrderId.startsWith("wo-demo-") ? (
                <Link
                  to="/work-orders/$workOrderId"
                  params={{ workOrderId: submission.workOrderId }}
                  className="font-mono text-primary hover:underline"
                >
                  {submission.workOrderNumber}
                </Link>
              ) : (
                <span className="font-mono">{submission.workOrderNumber}</span>
              )}
            </DetailRow>
            <DetailRow label="Work Order Part ID">
              <span className="font-mono text-xs">{submission.workOrderPartId}</span>
            </DetailRow>
            <DetailRow label="Part Number">
              <span className="font-mono font-medium">{submission.partNumber}</span>
            </DetailRow>
            <DetailRow label="Description">{submission.partDescription}</DetailRow>
          </dl>

          <div className="space-y-3">
            <dl className="divide-y">
              {showCustomer && submission.customerCode && submission.customerName && (
                <DetailRow label="Customer">
                  {submission.customerCode} — {submission.customerName}
                </DetailRow>
              )}
              <DetailRow label="Order Required Qty">
                {submission.totalQuantity} {submission.unitOfMeasure}
              </DetailRow>
              <DetailRow label="Submission Date">{submission.submissionDate}</DetailRow>
            </dl>

            <div className="space-y-1.5 rounded-md border bg-muted/20 p-3 text-xs">
              <div className="flex items-center justify-between font-medium">
                <span>Lot Piece Breakdown</span>
                <span className="font-mono">
                  {submission.acceptedQuantity} Acc · {submission.rejectedQuantity} Rej ·{" "}
                  {submission.reworkQuantity} Rew · {submission.pendingQuantity} Pend
                </span>
              </div>
              <div
                aria-label="Piece outcome breakdown"
                className="flex h-3 w-full overflow-hidden rounded-full border bg-muted"
              >
                {submission.acceptedQuantity > 0 && (
                  <div
                    className="h-full bg-emerald-600"
                    style={{ width: `${(submission.acceptedQuantity / totalSubmitted) * 100}%` }}
                  />
                )}
                {submission.rejectedQuantity > 0 && (
                  <div
                    className="h-full bg-rose-600"
                    style={{ width: `${(submission.rejectedQuantity / totalSubmitted) * 100}%` }}
                  />
                )}
                {submission.reworkQuantity > 0 && (
                  <div
                    className="h-full bg-amber-500"
                    style={{ width: `${(submission.reworkQuantity / totalSubmitted) * 100}%` }}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </Section>

      {/* Individual-Piece Inspection Workflow */}
      <QcPieceInspector
        submission={submission}
        canInspect={canInspect}
        isPending={inspectPiece.isPending}
        onInspectPiece={handleInspectPiece}
      />

      {/* Append-only Piece Inspection Audit Log */}
      <Section
        title="Append-Only Piece Inspection History"
        description="Immutable inspection records across all piece cycles — reinspection appends new entries and preserves prior outcomes."
        actions={
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Lock className="size-3.5" />
            Immutable log ({submission.history.length})
          </span>
        }
      >
        {submission.history.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No piece inspections recorded yet"
              description="Inspect the first pending piece above to create an immutable inspection entry."
            />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Piece ID</TableHead>
                <TableHead>Cycle</TableHead>
                <TableHead>Transition</TableHead>
                <TableHead>Outcome</TableHead>
                <TableHead>Remarks</TableHead>
                <TableHead>Inspected By</TableHead>
                <TableHead>Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {submission.history.map((record) => (
                <TableRow key={record.id}>
                  <TableCell className="font-mono text-xs font-semibold">
                    {record.pieceCode}
                  </TableCell>
                  <TableCell className="font-mono text-xs">#{record.cycleNumber}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {record.previousStatus} → {record.outcome}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={record.outcome} />
                  </TableCell>
                  <TableCell className="max-w-[260px] text-xs text-muted-foreground">
                    {record.remarks ?? "—"}
                  </TableCell>
                  <TableCell className="text-xs">{record.inspectedBy}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {formatTimestamp(record.inspectedAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>
    </div>
  );
}
