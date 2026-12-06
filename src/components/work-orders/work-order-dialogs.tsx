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
import {
  WORK_ORDER_PRIORITY_OPTIONS,
  WORK_ORDER_UOM_OPTIONS,
} from "@/components/work-orders/work-order-form";
import type {
  CancelWorkOrderRequest,
  CreateWorkOrderPartRequest,
  ReleaseWorkOrderRequest,
  UpdateWorkOrderPartRequest,
  WorkOrderPartDto,
  WorkOrderPriority,
  WorkOrderUnitOfMeasure,
} from "@/types/api";

const QTY_REGEX = /^\d{1,9}(\.\d{1,3})?$/;
const INTEGER_UOMS = new Set<WorkOrderUnitOfMeasure>(["NOS", "PCS", "SET"]);

export function WorkOrderPartDialog({
  open,
  onOpenChange,
  mode,
  orderDate,
  initialPart,
  isPending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  orderDate?: string | undefined;
  initialPart?: WorkOrderPartDto | null | undefined;
  isPending: boolean;
  onConfirm: (body: CreateWorkOrderPartRequest | UpdateWorkOrderPartRequest) => Promise<void>;
}) {
  const [positionNumber, setPositionNumber] = useState("");
  const [partNumber, setPartNumber] = useState("");
  const [partName, setPartName] = useState("");
  const [drawingNumber, setDrawingNumber] = useState("");
  const [drawingRevision, setDrawingRevision] = useState("");
  const [material, setMaterial] = useState("");
  const [requiredQuantity, setRequiredQuantity] = useState("");
  const [unitOfMeasure, setUnitOfMeasure] = useState<WorkOrderUnitOfMeasure>("NOS");
  const [priority, setPriority] = useState<WorkOrderPriority | "">("");
  const [dueDate, setDueDate] = useState("");
  const [technicalNotes, setTechnicalNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPositionNumber(initialPart ? String(initialPart.positionNumber) : "");
    setPartNumber(initialPart?.partNumber ?? "");
    setPartName(initialPart?.partName ?? "");
    setDrawingNumber(initialPart?.drawingNumber ?? "");
    setDrawingRevision(initialPart?.drawingRevision ?? "");
    setMaterial(initialPart?.material ?? "");
    setRequiredQuantity(initialPart?.requiredQuantity ?? "1");
    setUnitOfMeasure(initialPart?.unitOfMeasure ?? "NOS");
    setPriority(initialPart?.priority ?? "");
    setDueDate(initialPart?.dueDate ?? "");
    setTechnicalNotes(initialPart?.technicalNotes ?? "");
    setError(null);
  }, [open, initialPart]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!partNumber.trim()) {
      setError("Part number is required.");
      return;
    }
    if (!material.trim()) {
      setError("Material is required.");
      return;
    }
    if (!priority) {
      setError("Part priority is required.");
      return;
    }
    if (!dueDate.trim()) {
      setError("Part due date is required.");
      return;
    }
    if (orderDate && dueDate.trim() < orderDate) {
      setError(`Part due date (${dueDate.trim()}) cannot precede order date (${orderDate}).`);
      return;
    }
    if (!QTY_REGEX.test(requiredQuantity.trim()) || Number(requiredQuantity) <= 0) {
      setError("Required quantity must be a positive number (up to 3 decimals).");
      return;
    }
    if (INTEGER_UOMS.has(unitOfMeasure) && !Number.isInteger(Number(requiredQuantity))) {
      setError(`Unit ${unitOfMeasure} requires an integer quantity.`);
      return;
    }
    if (positionNumber.trim()) {
      const pos = Number(positionNumber.trim());
      if (!Number.isInteger(pos) || pos < 1) {
        setError("Position number must be an integer >= 1.");
        return;
      }
    }

    setError(null);
    try {
      const payload: CreateWorkOrderPartRequest = {
        partNumber: partNumber.trim(),
        material: material.trim(),
        requiredQuantity: requiredQuantity.trim(),
        unitOfMeasure,
        priority,
        dueDate: dueDate.trim(),
        ...(positionNumber.trim() ? { positionNumber: Number(positionNumber.trim()) } : {}),
        ...(partName.trim() ? { partName: partName.trim() } : mode === "edit" ? { partName: null } : {}),
        ...(drawingNumber.trim()
          ? { drawingNumber: drawingNumber.trim() }
          : mode === "edit"
            ? { drawingNumber: null }
            : {}),
        ...(drawingRevision.trim()
          ? { drawingRevision: drawingRevision.trim() }
          : mode === "edit"
            ? { drawingRevision: null }
            : {}),
        ...(technicalNotes.trim()
          ? { technicalNotes: technicalNotes.trim() }
          : mode === "edit"
            ? { technicalNotes: null }
            : {}),
      };
      await onConfirm(payload);
      onOpenChange(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save work order part";
      setError(msg);
      toast.error(msg);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "Add work order part" : `Edit part #${initialPart?.positionNumber ?? ""}`}
          </DialogTitle>
          <DialogDescription>
            NOS, PCS, and SET require integer quantities; KG and M allow up to 3 decimal places.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="wo-part-pos">Position #</Label>
              <Input
                id="wo-part-pos"
                type="number"
                min={1}
                placeholder="Auto"
                value={positionNumber}
                onChange={(e) => setPositionNumber(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wo-part-num">Part number *</Label>
              <Input
                id="wo-part-num"
                placeholder="MAN-101-A"
                value={partNumber}
                onChange={(e) => setPartNumber(e.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="wo-part-name">Part name</Label>
              <Input
                id="wo-part-name"
                placeholder="Hydraulic Manifold Housing"
                value={partName}
                onChange={(e) => setPartName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wo-part-drw">Drawing number</Label>
              <Input
                id="wo-part-drw"
                placeholder="DRW-MAN-101"
                value={drawingNumber}
                onChange={(e) => setDrawingNumber(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wo-part-rev">Drawing revision</Label>
              <Input
                id="wo-part-rev"
                placeholder="R01"
                value={drawingRevision}
                onChange={(e) => setDrawingRevision(e.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="wo-part-mat">Material *</Label>
              <Input
                id="wo-part-mat"
                placeholder="Al 6061-T6 / SS316L / EN24"
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wo-part-qty">Required quantity *</Label>
              <Input
                id="wo-part-qty"
                placeholder="25"
                value={requiredQuantity}
                onChange={(e) => setRequiredQuantity(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wo-part-uom">Unit of measure</Label>
              <Select
                value={unitOfMeasure}
                onValueChange={(v) => setUnitOfMeasure(v as WorkOrderUnitOfMeasure)}
              >
                <SelectTrigger id="wo-part-uom">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WORK_ORDER_UOM_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wo-part-priority">Priority *</Label>
              <Select
                value={priority}
                onValueChange={(v) => setPriority(v as WorkOrderPriority)}
              >
                <SelectTrigger id="wo-part-priority">
                  <SelectValue placeholder="Select priority" />
                </SelectTrigger>
                <SelectContent>
                  {WORK_ORDER_PRIORITY_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wo-part-due">Part due date *</Label>
              <Input
                id="wo-part-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="wo-part-notes">Technical notes</Label>
            <Textarea
              id="wo-part-notes"
              rows={2}
              placeholder="Surface finish, heat treatment, GD&T tolerances..."
              value={technicalNotes}
              onChange={(e) => setTechnicalNotes(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : mode === "create" ? "Add part" : "Save part"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ReleaseWorkOrderDialog({
  open,
  onOpenChange,
  workOrderNumber,
  initialNotes,
  isPending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workOrderNumber: string;
  initialNotes?: string | null | undefined;
  isPending: boolean;
  onConfirm: (body: ReleaseWorkOrderRequest) => Promise<void>;
}) {
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setNotes(initialNotes ?? "");
    setError(null);
  }, [open, initialNotes]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await onConfirm(notes.trim() ? { notes: notes.trim() } : {});
      onOpenChange(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to release work order";
      setError(msg);
      toast.error(msg);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Release {workOrderNumber}</DialogTitle>
          <DialogDescription>
            Releasing locks customer, title, order date, and all work order parts so downstream
            planning can schedule operations.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="wo-rel-notes">Release notes (optional)</Label>
            <Textarea
              id="wo-rel-notes"
              rows={2}
              placeholder="Ready for CAM & CNC planning"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Releasing…" : "Confirm release"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CancelWorkOrderDialog({
  open,
  onOpenChange,
  workOrderNumber,
  isPending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workOrderNumber: string;
  isPending: boolean;
  onConfirm: (body: CancelWorkOrderRequest) => Promise<void>;
}) {
  const [cancellationReason, setCancellationReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCancellationReason("");
    setError(null);
  }, [open]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (cancellationReason.trim().length < 3) {
      setError("Cancellation reason must be at least 3 characters.");
      return;
    }
    setError(null);
    try {
      await onConfirm({ cancellationReason: cancellationReason.trim() });
      onOpenChange(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to cancel work order";
      setError(msg);
      toast.error(msg);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cancel {workOrderNumber}</DialogTitle>
          <DialogDescription>
            Cancellation is permanent and makes this work order read-only with an audit record.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="wo-cancel-reason">Cancellation reason *</Label>
            <Textarea
              id="wo-cancel-reason"
              rows={3}
              placeholder="Customer cancelled purchase order or superseded revision"
              value={cancellationReason}
              onChange={(e) => setCancellationReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Keep order
            </Button>
            <Button type="submit" variant="destructive" disabled={isPending}>
              {isPending ? "Cancelling…" : "Confirm cancel"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
