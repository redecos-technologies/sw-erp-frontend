import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Lock } from "lucide-react";
import { toast } from "sonner";

import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { UpdateDispatchStatusDialog } from "@/components/dispatch/dispatch-dialogs";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import {
  canManageDispatch,
  canReadDispatch,
  useDispatchDetailQuery,
  useUpdateDispatchStatusMutation,
} from "@/hooks/use-qc-dispatch-queries";
import { getAllowedNextDispatchStatus } from "@/services/dispatch-service";
import type { DispatchStatus, UpdateDispatchStatusRequest } from "@/types/qc-dispatch";

export const Route = createFileRoute("/_erp/dispatch/$dispatchId")({
  component: DispatchDetailPage,
});

const ACTION_LABEL: Record<DispatchStatus, string> = {
  PENDING: "Start",
  READY_FOR_DISPATCH: "Mark Ready for Dispatch",
  DISPATCHED: "Mark Dispatched",
  DELIVERED: "Mark Delivered",
};

function DispatchDetailPage() {
  const { dispatchId } = Route.useParams();
  const { role, isAuthenticated, authUser } = useErp();
  const { formatDateTime } = useDateTimeFormatter();
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);

  const canRead = canReadDispatch(role);
  const canManage = canManageDispatch(role);

  const detailQuery = useDispatchDetailQuery(dispatchId);
  const updateStatus = useUpdateDispatchStatusMutation();

  if (!canRead) {
    return (
      <Unauthorized message="Only Owner, Admin, and Dispatch / Billing can view dispatches." />
    );
  }

  if (detailQuery.isLoading) {
    return <LoadingState rows={6} />;
  }

  if (detailQuery.isError) {
    return (
      <ErrorState
        title="Could not load dispatch"
        description={
          detailQuery.error instanceof Error
            ? detailQuery.error.message
            : "Failed to load dispatch record."
        }
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  const dispatch = detailQuery.data;
  if (!dispatch) {
    return (
      <EmptyState
        title="Dispatch not found"
        description="The requested dispatch record does not exist."
        action={
          <Button asChild variant="outline" size="sm">
            <Link to="/dispatch">Back to dispatch dashboard</Link>
          </Button>
        }
      />
    );
  }

  const nextStatus = getAllowedNextDispatchStatus(dispatch.status);
  const actorName = isAuthenticated && authUser ? authUser.fullName : roleUser(role);

  async function handleStatusUpdate(payload: UpdateDispatchStatusRequest) {
    const updated = await updateStatus.mutateAsync(payload);
    toast.success(`Dispatch ${updated.dispatchNumber} updated to ${updated.status}`);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={
          <Link to="/dispatch" className="inline-flex items-center gap-1 hover:text-foreground">
            <ArrowLeft className="size-3.5" />
            Dispatch Dashboard
          </Link>
        }
        title={`${dispatch.dispatchNumber} · ${dispatch.customerName}`}
        description={`Invoice: ${dispatch.invoiceNumber} · Work Order: ${dispatch.workOrderNumber}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={dispatch.status} />
            {canManage && nextStatus && (
              <Button size="sm" onClick={() => setStatusDialogOpen(true)}>
                <ArrowRight className="mr-1.5 size-3.5" />
                {ACTION_LABEL[nextStatus]}
              </Button>
            )}
          </div>
        }
      />

      {!canManage && (
        <Alert>
          <Lock className="size-4" />
          <AlertDescription className="text-xs">
            Read-only monitoring view. Only Dispatch / Billing (Role 6) can update dispatch statuses.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Dispatch & Logistics Information">
          <dl className="px-4 py-1">
            <DetailRow label="Dispatch ID">
              <span className="font-mono text-xs">{dispatch.id}</span>
            </DetailRow>
            <DetailRow label="Dispatch Number">
              <span className="font-mono">{dispatch.dispatchNumber}</span>
            </DetailRow>
            <DetailRow label="Dispatch Status">
              <StatusBadge status={dispatch.status} />
            </DetailRow>
            <DetailRow label="Dispatch Date">{dispatch.dispatchDate}</DetailRow>
            <DetailRow label="Reference Number">
              <span className="font-mono">{dispatch.dispatchReferenceNumber ?? "—"}</span>
            </DetailRow>
            <DetailRow label="Transport Details">{dispatch.transportDetails ?? "—"}</DetailRow>
            <DetailRow label="Remarks">{dispatch.remarks ?? "—"}</DetailRow>
          </dl>
        </Section>

        <Section title="Invoice, Work Order & Customer">
          <dl className="px-4 py-1">
            <DetailRow label="Invoice">
              <Link
                to="/invoices/$invoiceId"
                params={{ invoiceId: dispatch.invoiceId }}
                className="font-mono text-primary hover:underline"
              >
                {dispatch.invoiceNumber}
              </Link>
            </DetailRow>
            <DetailRow label="Invoice ID">
              <span className="font-mono text-xs">{dispatch.invoiceId}</span>
            </DetailRow>
            <DetailRow label="Work Order">
              {dispatch.workOrderId.startsWith("wo-demo-") ? (
                <Link
                  to="/work-orders/$workOrderId"
                  params={{ workOrderId: dispatch.workOrderId }}
                  className="font-mono text-primary hover:underline"
                >
                  {dispatch.workOrderNumber}
                </Link>
              ) : (
                <span className="font-mono">{dispatch.workOrderNumber}</span>
              )}
            </DetailRow>
            <DetailRow label="Work Order ID">
              <span className="font-mono text-xs">{dispatch.workOrderId}</span>
            </DetailRow>
            <DetailRow label="Customer">
              {dispatch.customerCode} — {dispatch.customerName}
            </DetailRow>
            <DetailRow label="Created By">{dispatch.createdBy}</DetailRow>
          </dl>
        </Section>
      </div>

      <Section
        title="Dispatched Parts & Quantities"
        description={`Parts included under ${dispatch.invoiceNumber}`}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Part #</TableHead>
              <TableHead>Part Description</TableHead>
              <TableHead>Work Order Part ID</TableHead>
              <TableHead>Dispatched Qty</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {dispatch.items.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-mono text-xs font-medium">{item.partNumber}</TableCell>
                <TableCell className="text-sm">{item.partDescription}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  <div>{item.workOrderPartId}</div>
                  {item.claimedPieceCodes.length > 0 && (
                    <div className="mt-0.5 text-[11px] text-foreground/80">
                      Pieces: {item.claimedPieceCodes.join(", ")}
                    </div>
                  )}
                </TableCell>
                <TableCell className="font-mono text-xs font-semibold">
                  {item.invoicedQuantity} {item.unitOfMeasure}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>

      <Section
        title="Dispatch Status History"
        description="Chronological audit trail of dispatch lifecycle updates"
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Transition</TableHead>
              <TableHead>Updated By</TableHead>
              <TableHead>Timestamp</TableHead>
              <TableHead>Remarks</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {dispatch.history.map((entry) => (
              <TableRow key={entry.id}>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {entry.fromStatus ? (
                      <>
                        <StatusBadge status={entry.fromStatus} />
                        <span className="text-xs text-muted-foreground">→</span>
                      </>
                    ) : (
                      <span className="text-xs text-muted-foreground">Created as</span>
                    )}
                    <StatusBadge status={entry.toStatus} />
                  </div>
                </TableCell>
                <TableCell className="text-xs">{entry.changedBy}</TableCell>
                <TableCell className="tabular text-xs text-muted-foreground">
                  {formatDateTime(entry.changedAt)}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {entry.remarks ?? "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>

      {canManage && nextStatus && (
        <UpdateDispatchStatusDialog
          open={statusDialogOpen}
          onOpenChange={setStatusDialogOpen}
          dispatch={dispatch}
          nextStatus={nextStatus}
          changedBy={actorName}
          isPending={updateStatus.isPending}
          onConfirm={handleStatusUpdate}
        />
      )}
    </div>
  );
}
