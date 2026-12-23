import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import type {
  CreateDispatchRequest,
  DispatchDetail,
  DispatchStatus,
  InvoiceRecord,
  UpdateDispatchStatusRequest,
} from "@/types/qc-dispatch";

export function CreateDispatchDialog({
  open,
  onOpenChange,
  eligibleInvoices,
  fixedInvoiceId,
  createdBy,
  isPending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eligibleInvoices: InvoiceRecord[];
  fixedInvoiceId?: string | undefined;
  createdBy: string;
  isPending: boolean;
  onConfirm: (payload: CreateDispatchRequest) => Promise<void>;
}) {
  const { getTodayDateKey } = useDateTimeFormatter();
  const [invoiceId, setInvoiceId] = useState(fixedInvoiceId ?? "");
  const [dispatchDate, setDispatchDate] = useState(() => getTodayDateKey());
  const [dispatchReferenceNumber, setDispatchReferenceNumber] = useState("");
  const [transportDetails, setTransportDetails] = useState("");
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setInvoiceId(fixedInvoiceId ?? eligibleInvoices[0]?.id ?? "");
    setDispatchDate(getTodayDateKey());
    setDispatchReferenceNumber("");
    setTransportDetails("");
    setRemarks("");
    setError(null);
  }, [open, fixedInvoiceId, eligibleInvoices]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!invoiceId) {
      setError("Select a GENERATED invoice to dispatch.");
      return;
    }
    if (!dispatchDate.trim()) {
      setError("Dispatch date is required.");
      return;
    }

    setError(null);
    try {
      await onConfirm({
        invoiceId,
        dispatchDate,
        ...(dispatchReferenceNumber.trim()
          ? { dispatchReferenceNumber: dispatchReferenceNumber.trim() }
          : {}),
        ...(transportDetails.trim() ? { transportDetails: transportDetails.trim() } : {}),
        ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
        createdBy,
      });
      onOpenChange(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to create dispatch record";
      setError(msg);
      toast.error(msg);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Create Dispatch Record</DialogTitle>
          <DialogDescription>
            Create a single V1 dispatch record from a generated invoice. Duplicate dispatches for the same invoice are blocked.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="dsp-invoice-select">Generated Invoice *</Label>
            <Select
              value={invoiceId}
              onValueChange={setInvoiceId}
              disabled={Boolean(fixedInvoiceId)}
            >
              <SelectTrigger id="dsp-invoice-select">
                <SelectValue placeholder="Select invoice" />
              </SelectTrigger>
              <SelectContent>
                {eligibleInvoices.map((inv) => (
                  <SelectItem key={inv.id} value={inv.id}>
                    {inv.invoiceNumber} — {inv.customerName} ({inv.workOrderNumber}, {inv.totalQuantity} units)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="dsp-date">Dispatch date *</Label>
              <Input
                id="dsp-date"
                type="date"
                value={dispatchDate}
                onChange={(e) => setDispatchDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dsp-ref">Dispatch reference # (optional)</Label>
              <Input
                id="dsp-ref"
                placeholder="LR-KL07-88412 / DC-104"
                value={dispatchReferenceNumber}
                onChange={(e) => setDispatchReferenceNumber(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="dsp-transport">Transport details (optional)</Label>
            <Input
              id="dsp-transport"
              placeholder="Carrier name, vehicle registration, docket #..."
              value={transportDetails}
              onChange={(e) => setTransportDetails(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="dsp-remarks">Remarks (optional)</Label>
            <Textarea
              id="dsp-remarks"
              rows={2}
              placeholder="Packing checklist, bay number, POD contact..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || eligibleInvoices.length === 0}>
              {isPending ? "Creating…" : "Create dispatch"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function UpdateDispatchStatusDialog({
  open,
  onOpenChange,
  dispatch,
  nextStatus,
  changedBy,
  isPending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dispatch: DispatchDetail;
  nextStatus: DispatchStatus;
  changedBy: string;
  isPending: boolean;
  onConfirm: (payload: UpdateDispatchStatusRequest) => Promise<void>;
}) {
  const [dispatchReferenceNumber, setDispatchReferenceNumber] = useState(
    dispatch.dispatchReferenceNumber ?? "",
  );
  const [transportDetails, setTransportDetails] = useState(dispatch.transportDetails ?? "");
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDispatchReferenceNumber(dispatch.dispatchReferenceNumber ?? "");
    setTransportDetails(dispatch.transportDetails ?? "");
    setRemarks("");
    setError(null);
  }, [open, dispatch]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await onConfirm({
        dispatchId: dispatch.id,
        nextStatus,
        dispatchReferenceNumber,
        transportDetails,
        ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
        changedBy,
      });
      onOpenChange(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update dispatch status";
      setError(msg);
      toast.error(msg);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Update Dispatch Status: {dispatch.status} → {nextStatus}
          </DialogTitle>
          <DialogDescription>
            Record logistics reference and remarks for {dispatch.dispatchNumber}. Every status transition is preserved in Dispatch History.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="upd-dsp-ref">Dispatch reference # (optional)</Label>
            <Input
              id="upd-dsp-ref"
              placeholder="LR / AWB / Delivery Challan #"
              value={dispatchReferenceNumber}
              onChange={(e) => setDispatchReferenceNumber(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="upd-dsp-transport">Transport details (optional)</Label>
            <Input
              id="upd-dsp-transport"
              placeholder="Carrier name & vehicle #"
              value={transportDetails}
              onChange={(e) => setTransportDetails(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="upd-dsp-remarks">Transition remarks (optional)</Label>
            <Textarea
              id="upd-dsp-remarks"
              rows={2}
              placeholder="Gate pass verification, carrier handover, or customer POD details..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Updating…" : `Confirm ${nextStatus}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
