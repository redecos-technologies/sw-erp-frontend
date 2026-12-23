import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Ban, CheckCircle2, Lock, PackagePlus, Printer } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { CreateDispatchDialog } from "@/components/dispatch/dispatch-dialogs";
import { formatInrCurrency } from "@/components/invoices/invoice-create-flow";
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
  canManageInvoices,
  canReadInvoices,
  useCancelInvoiceMutation,
  useCreateDispatchMutation,
  useGenerateInvoiceMutation,
  useInvoiceDetailQuery,
} from "@/hooks/use-qc-dispatch-queries";
import type { CreateDispatchRequest } from "@/types/qc-dispatch";

export const Route = createFileRoute("/_erp/invoices/$invoiceId")({
  component: InvoiceDetailPage,
});

function InvoiceDetailPage() {
  const { invoiceId } = Route.useParams();
  const navigate = useNavigate();
  const { role, isAuthenticated, authUser } = useErp();
  const { formatDateTime } = useDateTimeFormatter();
  const [dispatchDialogOpen, setDispatchDialogOpen] = useState(false);

  const canRead = canReadInvoices(role);
  const canManageInv = canManageInvoices(role);
  const canManageDsp = canManageDispatch(role);

  const detailQuery = useInvoiceDetailQuery(invoiceId);
  const generateInvoice = useGenerateInvoiceMutation();
  const cancelInvoice = useCancelInvoiceMutation();
  const createDispatch = useCreateDispatchMutation();

  if (!canRead) {
    return (
      <Unauthorized message="Only Owner, Admin, and Dispatch / Billing can view invoices." />
    );
  }

  if (detailQuery.isLoading) {
    return <LoadingState rows={6} />;
  }

  if (detailQuery.isError) {
    return (
      <ErrorState
        title="Could not load invoice"
        description={
          detailQuery.error instanceof Error ? detailQuery.error.message : "Failed to load invoice."
        }
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  const invoice = detailQuery.data;
  if (!invoice) {
    return (
      <EmptyState
        title="Invoice not found"
        description="The requested invoice does not exist."
        action={
          <Button asChild variant="outline" size="sm">
            <Link to="/invoices">Back to invoices</Link>
          </Button>
        }
      />
    );
  }

  const actorName = isAuthenticated && authUser ? authUser.fullName : roleUser(role);
  const canCreateDispatch =
    canManageDsp && invoice.status === "GENERATED" && invoice.dispatch === null;

  async function handleGenerate() {
    if (!invoice) return;
    try {
      await generateInvoice.mutateAsync(invoice.id);
      toast.success(`Invoice ${invoice.invoiceNumber} generated`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate invoice");
    }
  }

  async function handleCancel() {
    if (!invoice) return;
    try {
      await cancelInvoice.mutateAsync(invoice.id);
      toast.success(`Invoice ${invoice.invoiceNumber} cancelled`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to cancel invoice");
    }
  }

  async function handleCreateDispatch(payload: CreateDispatchRequest) {
    const created = await createDispatch.mutateAsync(payload);
    toast.success(`Dispatch ${created.dispatchNumber} created`);
    void navigate({ to: "/dispatch/$dispatchId", params: { dispatchId: created.id } });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={
          <Link to="/invoices" className="inline-flex items-center gap-1 hover:text-foreground">
            <ArrowLeft className="size-3.5" />
            Invoices & Billing
          </Link>
        }
        title={`${invoice.invoiceNumber} · ${invoice.customerName}`}
        description={`${invoice.workOrderNumber} · Invoice date: ${invoice.invoiceDate}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={invoice.status} />
            <StatusBadge status={invoice.dispatch?.status ?? "NOT_CREATED"} />

            <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="mr-1.5 size-3.5" />
              Print preview
            </Button>

            {canManageInv && invoice.status === "DRAFT" && (
              <ConfirmDialog
                trigger={
                  <Button size="sm" disabled={generateInvoice.isPending}>
                    <CheckCircle2 className="mr-1.5 size-3.5" />
                    Generate invoice
                  </Button>
                }
                title={`Generate ${invoice.invoiceNumber}?`}
                description="Once generated, this invoice becomes eligible for Dispatch creation."
                confirmLabel="Generate invoice"
                onConfirm={() => void handleGenerate()}
              />
            )}

            {canCreateDispatch && (
              <Button size="sm" onClick={() => setDispatchDialogOpen(true)}>
                <PackagePlus className="mr-1.5 size-3.5" />
                Create dispatch
              </Button>
            )}

            {canManageInv && invoice.status !== "CANCELLED" && !invoice.dispatch && (
              <ConfirmDialog
                trigger={
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    disabled={cancelInvoice.isPending}
                  >
                    <Ban className="mr-1.5 size-3.5" />
                    Cancel invoice
                  </Button>
                }
                title={`Cancel ${invoice.invoiceNumber}?`}
                description="Cancelling releases its invoiced part quantities back into invoice-eligible QC balance."
                confirmLabel="Cancel invoice"
                destructive
                onConfirm={() => void handleCancel()}
              />
            )}
          </div>
        }
      />

      {!canManageInv && (
        <Alert>
          <Lock className="size-4" />
          <AlertDescription className="text-xs">
            Read-only monitoring view. Only Dispatch / Billing (Role 6) can generate, cancel, or dispatch invoices.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Invoice Summary">
          <dl className="px-4 py-1">
            <DetailRow label="Invoice Number">
              <span className="font-mono">{invoice.invoiceNumber}</span>
            </DetailRow>
            <DetailRow label="Work Order">
              {invoice.workOrderId.startsWith("wo-demo-") ? (
                <Link
                  to="/work-orders/$workOrderId"
                  params={{ workOrderId: invoice.workOrderId }}
                  className="font-mono text-primary hover:underline"
                >
                  {invoice.workOrderNumber}
                </Link>
              ) : (
                <span className="font-mono">{invoice.workOrderNumber}</span>
              )}
            </DetailRow>
            <DetailRow label="Customer">
              {invoice.customerCode} — {invoice.customerName}
            </DetailRow>
            <DetailRow label="Creation Mode">
              {invoice.creationMode === "FULL_WORK_ORDER"
                ? "Full Work Order Invoice"
                : "Part-wise Invoice"}
            </DetailRow>
            <DetailRow label="Invoice Date">{invoice.invoiceDate}</DetailRow>
            <DetailRow label="Total Quantity">{invoice.totalQuantity}</DetailRow>
            <DetailRow label="Total Amount">
              <span className="font-mono font-semibold">{formatInrCurrency(invoice.totalAmount)}</span>
            </DetailRow>
            <DetailRow label="Notes">{invoice.notes ?? "—"}</DetailRow>
          </dl>
        </Section>

        <Section title="Status & Dispatch Tracking">
          <dl className="px-4 py-1">
            <DetailRow label="Invoice Status">
              <StatusBadge status={invoice.status} />
            </DetailRow>
            <DetailRow label="Dispatch Status">
              <StatusBadge status={invoice.dispatch?.status ?? "NOT_CREATED"} />
            </DetailRow>
            <DetailRow label="Dispatch Record">
              {invoice.dispatch ? (
                <Link
                  to="/dispatch/$dispatchId"
                  params={{ dispatchId: invoice.dispatch.id }}
                  className="font-mono text-primary hover:underline"
                >
                  {invoice.dispatch.dispatchNumber}
                </Link>
              ) : invoice.status === "GENERATED" ? (
                "No dispatch record created yet"
              ) : (
                "Available once invoice is GENERATED"
              )}
            </DetailRow>
            <DetailRow label="Created By">{invoice.createdBy}</DetailRow>
            <DetailRow label="Created At">
              {formatDateTime(invoice.createdAt)}
            </DetailRow>
          </dl>
        </Section>
      </div>

      <Section
        title="Invoice Line Items"
        description={`${invoice.items.length} ${invoice.items.length === 1 ? "part" : "parts"} billed against QC-accepted quantities`}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Part #</TableHead>
              <TableHead>Part Description</TableHead>
              <TableHead>Work Order Part ID</TableHead>
              <TableHead>Invoiced Qty</TableHead>
              <TableHead>Unit Price</TableHead>
              <TableHead className="text-right">Line Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoice.items.map((item) => (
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
                <TableCell className="font-mono text-xs font-medium">
                  {item.invoicedQuantity} {item.unitOfMeasure}
                </TableCell>
                <TableCell className="font-mono text-xs">
                  {formatInrCurrency(item.unitPrice)}
                </TableCell>
                <TableCell className="text-right font-mono text-xs font-semibold">
                  {formatInrCurrency(item.lineTotal)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>

      {canManageDsp && (
        <CreateDispatchDialog
          open={dispatchDialogOpen}
          onOpenChange={setDispatchDialogOpen}
          eligibleInvoices={[invoice]}
          fixedInvoiceId={invoice.id}
          createdBy={actorName}
          isPending={createDispatch.isPending}
          onConfirm={handleCreateDispatch}
        />
      )}
    </div>
  );
}
