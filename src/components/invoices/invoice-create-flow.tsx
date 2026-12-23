import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, FileText, Layers } from "lucide-react";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { EmptyState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Textarea } from "@/components/ui/textarea";
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import type { WorkOrderInvoiceCandidate } from "@/services/invoice-service";
import type {
  CreateInvoiceLineInput,
  CreateInvoiceRequest,
  InvoiceCreationMode,
  InvoiceEligiblePart,
} from "@/types/qc-dispatch";

interface LineDraftState {
  selected: boolean;
  quantity: string;
  unitPrice: string;
}

export function formatInrCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function InvoiceCreateFlow({
  workOrders,
  selectedWorkOrderId,
  onSelectWorkOrder,
  parts,
  isLoadingParts,
  createdBy,
  isPending,
  onSubmitInvoice,
  onCancel,
}: {
  workOrders: WorkOrderInvoiceCandidate[];
  selectedWorkOrderId: string;
  onSelectWorkOrder: (woId: string) => void;
  parts: InvoiceEligiblePart[];
  isLoadingParts: boolean;
  createdBy: string;
  isPending: boolean;
  onSubmitInvoice: (payload: CreateInvoiceRequest) => Promise<void>;
  onCancel: () => void;
}) {
  const { getTodayDateKey } = useDateTimeFormatter();
  const [mode, setMode] = useState<InvoiceCreationMode>("PART_WISE");
  const [invoiceDate, setInvoiceDate] = useState(() => getTodayDateKey());
  const [notes, setNotes] = useState("");
  const [lineDrafts, setLineDrafts] = useState<Record<string, LineDraftState>>({});
  const [error, setError] = useState<string | null>(null);

  const eligibleParts = parts.filter((p) => p.remainingEligibleQuantity > 0);
  const ineligibleParts = parts.filter((p) => p.remainingEligibleQuantity === 0);

  useEffect(() => {
    const next: Record<string, LineDraftState> = {};
    for (const part of parts) {
      if (part.remainingEligibleQuantity > 0) {
        next[part.workOrderPartId] = {
          selected: mode === "FULL_WORK_ORDER",
          quantity: String(part.remainingEligibleQuantity),
          unitPrice: String(part.defaultUnitPrice),
        };
      }
    }
    setLineDrafts(next);
    setError(null);
  }, [parts, mode, selectedWorkOrderId]);

  function updateDraft(partId: string, patch: Partial<LineDraftState>) {
    setLineDrafts((prev) => ({
      ...prev,
      [partId]: {
        ...(prev[partId] ?? { selected: false, quantity: "0", unitPrice: "0" }),
        ...patch,
      },
    }));
    setError(null);
  }

  function validateAndBuildLines(): { items: CreateInvoiceLineInput[]; validationError: string | null } {
    if (!selectedWorkOrderId) {
      return { items: [], validationError: "Select a Work Order first." };
    }
    if (!invoiceDate.trim()) {
      return { items: [], validationError: "Invoice date is required." };
    }

    const chosen: CreateInvoiceLineInput[] = [];
    for (const part of eligibleParts) {
      const draft = lineDrafts[part.workOrderPartId];
      if (!draft?.selected) continue;

      const qtyRaw = draft.quantity.trim();
      if (!/^\d+$/.test(qtyRaw) || Number(qtyRaw) <= 0) {
        return {
          items: [],
          validationError: `Quantity for ${part.partNumber} must be a positive integer.`,
        };
      }
      const qty = Number(qtyRaw);
      if (qty > part.remainingEligibleQuantity) {
        return {
          items: [],
          validationError: `Quantity for ${part.partNumber} (${qty}) exceeds remaining eligible accepted quantity (${part.remainingEligibleQuantity}).`,
        };
      }

      const price = Number(draft.unitPrice.trim());
      if (!Number.isFinite(price) || price < 0) {
        return {
          items: [],
          validationError: `Unit price for ${part.partNumber} must be a valid non-negative number.`,
        };
      }

      chosen.push({
        workOrderPartId: part.workOrderPartId,
        invoicedQuantity: qty,
        unitPrice: price,
      });
    }

    if (chosen.length === 0) {
      return {
        items: [],
        validationError: "Select at least one eligible part with positive invoice quantity.",
      };
    }

    return { items: chosen, validationError: null };
  }

  const { items: computedLines, validationError } = validateAndBuildLines();
  const totalQuantity = computedLines.reduce((sum, l) => sum + l.invoicedQuantity, 0);
  const totalAmount = computedLines.reduce(
    (sum, l) => sum + Math.round(l.invoicedQuantity * l.unitPrice * 100) / 100,
    0,
  );

  async function submitWithStatus(status: "DRAFT" | "GENERATED") {
    const check = validateAndBuildLines();
    if (check.validationError) {
      setError(check.validationError);
      return;
    }
    setError(null);
    try {
      await onSubmitInvoice({
        workOrderId: selectedWorkOrderId,
        creationMode: mode,
        invoiceDate,
        status,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        createdBy,
        items: check.items,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create invoice.");
    }
  }

  return (
    <div className="space-y-6">
      {/* Step 1: Creation Mode & Work Order Selection */}
      <div className="grid gap-4 rounded-lg border bg-card p-4 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setMode("PART_WISE")}
          className={`flex items-start gap-3 rounded-md border p-3.5 text-left transition-colors ${
            mode === "PART_WISE"
              ? "border-primary bg-primary/5"
              : "border-border hover:bg-muted/40"
          }`}
        >
          <FileText className="mt-0.5 size-5 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-semibold">Part-wise Invoice</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Select specific QC-accepted parts and invoice partial or full remaining quantities.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMode("FULL_WORK_ORDER")}
          className={`flex items-start gap-3 rounded-md border p-3.5 text-left transition-colors ${
            mode === "FULL_WORK_ORDER"
              ? "border-primary bg-primary/5"
              : "border-border hover:bg-muted/40"
          }`}
        >
          <Layers className="mt-0.5 size-5 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-semibold">Full Work Order Invoice</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Load all remaining QC-accepted parts for a Work Order into one invoice (with optional qty adjustments).
            </p>
          </div>
        </button>
      </div>

      {/* Work Order & Invoice Header Fields */}
      <div className="grid gap-4 rounded-lg border bg-card p-4 md:grid-cols-3">
        <div className="space-y-1.5 md:col-span-2">
          <Label htmlFor="inv-wo-select">Work Order *</Label>
          <Select value={selectedWorkOrderId} onValueChange={onSelectWorkOrder}>
            <SelectTrigger id="inv-wo-select">
              <SelectValue placeholder="Select a Work Order with QC parts" />
            </SelectTrigger>
            <SelectContent>
              {workOrders.map((wo) => (
                <SelectItem key={wo.workOrderId} value={wo.workOrderId}>
                  {wo.workOrderNumber} — {wo.customerName} ({wo.totalRemainingEligibleQty} eligible across {wo.eligiblePartCount} {wo.eligiblePartCount === 1 ? "part" : "parts"})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="inv-date">Invoice date *</Label>
          <Input
            id="inv-date"
            type="date"
            value={invoiceDate}
            onChange={(e) => {
              setInvoiceDate(e.target.value);
              setError(null);
            }}
          />
        </div>

        <div className="space-y-1.5 md:col-span-3">
          <Label htmlFor="inv-notes">Invoice remarks (optional)</Label>
          <Textarea
            id="inv-notes"
            rows={2}
            placeholder="Delivery batch notes, PO reference, or packing instructions..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </div>
      )}

      {/* Step 2: Eligible Parts Table */}
      <div className="rounded-lg border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          <div>
            <h3 className="text-sm font-semibold">
              {mode === "FULL_WORK_ORDER"
                ? "Eligible Parts for Full Work Order Invoice"
                : "Select Parts for Part-wise Invoice"}
            </h3>
            <p className="text-xs text-muted-foreground">
              Only QC-accepted, uninvoiced quantities can be invoiced. Rejected, rework-pending, and pending-QC quantities are excluded automatically.
            </p>
          </div>
          {mode === "FULL_WORK_ORDER" && eligibleParts.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setLineDrafts((prev) => {
                  const updated = { ...prev };
                  for (const part of eligibleParts) {
                    updated[part.workOrderPartId] = {
                      selected: true,
                      quantity: String(part.remainingEligibleQuantity),
                      unitPrice:
                        prev[part.workOrderPartId]?.unitPrice ?? String(part.defaultUnitPrice),
                    };
                  }
                  return updated;
                });
              }}
            >
              Use full eligible quantities
            </Button>
          )}
        </div>

        {!selectedWorkOrderId ? (
          <div className="p-6">
            <EmptyState
              title="Select a Work Order"
              description="Choose a Work Order above to inspect its QC-accepted parts and remaining invoice-eligible quantities."
            />
          </div>
        ) : isLoadingParts ? (
          <div className="p-6 text-sm text-muted-foreground">Loading eligible parts…</div>
        ) : eligibleParts.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No invoice-eligible quantities available"
              description="All QC-accepted units in this Work Order have already been invoiced, or parts are still awaiting QC acceptance / rework."
            />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[46px]">Include</TableHead>
                <TableHead>Part</TableHead>
                <TableHead>QC Status</TableHead>
                <TableHead>Accepted</TableHead>
                <TableHead>Already Invoiced</TableHead>
                <TableHead>Remaining Eligible</TableHead>
                <TableHead className="w-[125px]">Invoice Qty *</TableHead>
                <TableHead className="w-[130px]">Unit Price (₹) *</TableHead>
                <TableHead className="text-right">Line Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {eligibleParts.map((part) => {
                const draft = lineDrafts[part.workOrderPartId] ?? {
                  selected: false,
                  quantity: String(part.remainingEligibleQuantity),
                  unitPrice: String(part.defaultUnitPrice),
                };
                const qtyNum = /^\d+$/.test(draft.quantity) ? Number(draft.quantity) : 0;
                const priceNum = Number(draft.unitPrice);
                const lineTotal =
                  draft.selected && Number.isFinite(priceNum) ? qtyNum * priceNum : 0;

                return (
                  <TableRow key={part.workOrderPartId}>
                    <TableCell>
                      <Checkbox
                        aria-label={`Select ${part.partNumber}`}
                        checked={draft.selected}
                        onCheckedChange={(checked) =>
                          updateDraft(part.workOrderPartId, { selected: Boolean(checked) })
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <div className="font-mono text-xs font-medium">{part.partNumber}</div>
                      <div className="text-xs text-muted-foreground">{part.partDescription}</div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={part.qcStatus} />
                    </TableCell>
                    <TableCell className="font-mono text-xs text-success">
                      {part.acceptedQuantity} {part.unitOfMeasure}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {part.alreadyInvoicedQuantity} {part.unitOfMeasure}
                    </TableCell>
                    <TableCell>
                      <div className="font-mono text-xs font-semibold">
                        {part.remainingEligibleQuantity} {part.unitOfMeasure}
                      </div>
                      {part.eligiblePieceCodes.length > 0 && (
                        <div className="font-mono text-[10px] text-muted-foreground">
                          {part.eligiblePieceCodes.join(", ")}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={1}
                        max={part.remainingEligibleQuantity}
                        step={1}
                        disabled={!draft.selected}
                        value={draft.quantity}
                        onChange={(e) =>
                          updateDraft(part.workOrderPartId, { quantity: e.target.value })
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        disabled={!draft.selected}
                        value={draft.unitPrice}
                        onChange={(e) =>
                          updateDraft(part.workOrderPartId, { unitPrice: e.target.value })
                        }
                      />
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold">
                      {formatInrCurrency(lineTotal)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}

        {ineligibleParts.length > 0 && (
          <div className="border-t bg-muted/20 px-4 py-3">
            <Alert>
              <AlertTriangle className="size-4" />
              <AlertDescription className="text-xs">
                <span className="font-medium">Excluded non-eligible parts on this Work Order: </span>
                {ineligibleParts
                  .map(
                    (p) =>
                      `${p.partNumber} (Accepted: ${p.acceptedQuantity}, Already Invoiced: ${p.alreadyInvoicedQuantity}, Rework: ${p.reworkQuantity}, Rejected: ${p.rejectedQuantity}, Pending QC: ${p.pendingQcQuantity})`,
                  )
                  .join(" · ")}
              </AlertDescription>
            </Alert>
          </div>
        )}
      </div>

      {/* Footer Totals & Submit */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3">
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div>
            <span className="text-muted-foreground">Selected parts: </span>
            <span className="font-mono font-semibold">{computedLines.length}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Total qty: </span>
            <span className="font-mono font-semibold">{totalQuantity}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Invoice total: </span>
            <span className="font-mono text-base font-semibold">
              {formatInrCurrency(totalAmount)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={Boolean(validationError) || isPending}
            onClick={() => void submitWithStatus("DRAFT")}
          >
            Save as Draft
          </Button>
          <ConfirmDialog
            trigger={
              <Button type="button" disabled={Boolean(validationError) || isPending}>
                <CheckCircle2 className="mr-1.5 size-4" />
                {isPending ? "Saving…" : "Generate Invoice"}
              </Button>
            }
            title="Generate invoice?"
            description={
              <p>
                This will generate an invoice covering{" "}
                <span className="font-mono font-semibold">{computedLines.length}</span>{" "}
                {computedLines.length === 1 ? "part" : "parts"} ({totalQuantity} total units) totaling{" "}
                <span className="font-mono font-semibold">{formatInrCurrency(totalAmount)}</span> and lock those QC-accepted units against duplicate billing.
              </p>
            }
            confirmLabel="Generate invoice"
            onConfirm={() => void submitWithStatus("GENERATED")}
          />
        </div>
      </div>
    </div>
  );
}
