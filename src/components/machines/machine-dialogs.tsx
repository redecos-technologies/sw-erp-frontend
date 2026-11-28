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
import type {
  CreateMaintenanceRequest,
  MachineMaintenanceDto,
  MachineStatus,
  MaintenanceStatus,
  MaintenanceType,
  UpdateMachineStatusRequest,
  UpdateMaintenanceRequest,
} from "@/types/api";

const ALLOWED_STATUS_TARGETS: Record<MachineStatus, MachineStatus[]> = {
  ACTIVE: ["INACTIVE", "UNDER_MAINTENANCE", "BREAKDOWN", "DECOMMISSIONED"],
  INACTIVE: ["ACTIVE", "UNDER_MAINTENANCE", "DECOMMISSIONED"],
  UNDER_MAINTENANCE: ["ACTIVE", "INACTIVE", "BREAKDOWN", "DECOMMISSIONED"],
  BREAKDOWN: ["ACTIVE", "UNDER_MAINTENANCE", "INACTIVE", "DECOMMISSIONED"],
  DECOMMISSIONED: [],
};

const REASON_REQUIRED_STATUSES = new Set<MachineStatus>([
  "BREAKDOWN",
  "UNDER_MAINTENANCE",
  "DECOMMISSIONED",
]);

const STATUS_LABELS: Record<MachineStatus, string> = {
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  UNDER_MAINTENANCE: "Under maintenance",
  BREAKDOWN: "Breakdown",
  DECOMMISSIONED: "Decommissioned (Permanent)",
};

export function ChangeMachineStatusDialog({
  open,
  onOpenChange,
  machineName,
  currentStatus,
  isPending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  machineName: string;
  currentStatus: MachineStatus;
  isPending: boolean;
  onConfirm: (body: UpdateMachineStatusRequest) => Promise<void>;
}) {
  const allowedTargets = ALLOWED_STATUS_TARGETS[currentStatus];
  const [status, setStatus] = useState<MachineStatus>(allowedTargets[0] ?? "ACTIVE");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setStatus(ALLOWED_STATUS_TARGETS[currentStatus][0] ?? "ACTIVE");
      setReason("");
      setNotes("");
      setError(null);
    }
  }, [open, currentStatus]);

  const reasonRequired = REASON_REQUIRED_STATUSES.has(status);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (reasonRequired && reason.trim() === "") {
      setError(`Reason is required when transitioning status to ${status}.`);
      return;
    }

    setError(null);
    try {
      await onConfirm({
        status,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update machine status");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Update machine status</DialogTitle>
          <DialogDescription>
            Transition lifecycle status for <strong>{machineName}</strong>. All changes are logged in
            status history.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="machine-next-status">New status</Label>
            <Select value={status} onValueChange={(value) => setStatus(value as MachineStatus)}>
              <SelectTrigger id="machine-next-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {allowedTargets.map((target) => (
                  <SelectItem key={target} value={target}>
                    {STATUS_LABELS[target]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {status === "DECOMMISSIONED" && (
              <p className="text-xs text-destructive">
                Decommissioning is permanent and cannot be restored later.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="machine-status-reason">
              Reason {reasonRequired ? "*" : "(optional)"}
            </Label>
            <Input
              id="machine-status-reason"
              placeholder="e.g. Scheduled spindle calibration"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="machine-status-notes">Notes (optional)</Label>
            <Textarea
              id="machine-status-notes"
              rows={2}
              placeholder="Shift context, technician, or expected return..."
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Updating…" : "Update status"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromDatetimeLocalValue(localValue: string): string | null {
  if (!localValue.trim()) return null;
  const date = new Date(localValue);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

const MAINTENANCE_TRANSITIONS: Record<MaintenanceStatus, MaintenanceStatus[]> = {
  OPEN: ["OPEN", "IN_PROGRESS", "COMPLETED", "CANCELLED"],
  IN_PROGRESS: ["IN_PROGRESS", "COMPLETED", "CANCELLED"],
  COMPLETED: ["COMPLETED"],
  CANCELLED: ["CANCELLED"],
};

export function MaintenanceDialog({
  open,
  onOpenChange,
  existingRecord,
  isPending,
  onCreate,
  onUpdate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingRecord?: MachineMaintenanceDto | null | undefined;
  isPending: boolean;
  onCreate: (body: CreateMaintenanceRequest) => Promise<void>;
  onUpdate: (maintenanceId: string, body: UpdateMaintenanceRequest) => Promise<void>;
}) {
  const isEdit = Boolean(existingRecord);
  const [maintenanceType, setMaintenanceType] = useState<MaintenanceType>("PREVENTIVE");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<MaintenanceStatus>("OPEN");
  const [startedAt, setStartedAt] = useState("");
  const [completedAt, setCompletedAt] = useState("");
  const [downtimeMinutes, setDowntimeMinutes] = useState("");
  const [cost, setCost] = useState("");
  const [currencyCode, setCurrencyCode] = useState("");
  const [nextMaintenanceDate, setNextMaintenanceDate] = useState("");
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (existingRecord) {
      setMaintenanceType(existingRecord.maintenanceType);
      setTitle(existingRecord.title);
      setDescription(existingRecord.description ?? "");
      setStatus(existingRecord.status);
      setStartedAt(toDatetimeLocalValue(existingRecord.startedAt));
      setCompletedAt(toDatetimeLocalValue(existingRecord.completedAt));
      setDowntimeMinutes(
        existingRecord.downtimeMinutes !== null ? String(existingRecord.downtimeMinutes) : "",
      );
      setCost(existingRecord.cost ?? "");
      setCurrencyCode(existingRecord.currencyCode ?? "");
      setNextMaintenanceDate(existingRecord.nextMaintenanceDate ?? "");
      setResolutionNotes(existingRecord.resolutionNotes ?? "");
      setNotes(existingRecord.notes ?? "");
    } else {
      setMaintenanceType("PREVENTIVE");
      setTitle("");
      setDescription("");
      setStatus("OPEN");
      setStartedAt("");
      setCompletedAt("");
      setDowntimeMinutes("");
      setCost("");
      setCurrencyCode("");
      setNextMaintenanceDate("");
      setResolutionNotes("");
      setNotes("");
    }
    setError(null);
  }, [open, existingRecord]);

  const statusChoices = existingRecord
    ? MAINTENANCE_TRANSITIONS[existingRecord.status]
    : (["OPEN", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as MaintenanceStatus[]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    if (status === "COMPLETED" && !resolutionNotes.trim()) {
      setError("Resolution notes are required when status is COMPLETED.");
      return;
    }
    if (cost.trim() && !/^\d{1,12}(\.\d{1,2})?$/.test(cost.trim())) {
      setError("Cost must be a non-negative decimal (e.g. 3500.00).");
      return;
    }
    if (currencyCode.trim() && !/^[A-Z]{3}$/.test(currencyCode.trim().toUpperCase())) {
      setError("Currency code must be a 3-letter ISO code (e.g. INR).");
      return;
    }
    if (downtimeMinutes.trim()) {
      const parsed = Number(downtimeMinutes.trim());
      if (!Number.isInteger(parsed) || parsed < 0) {
        setError("Downtime minutes must be a non-negative integer.");
        return;
      }
    }

    const startedIso = fromDatetimeLocalValue(startedAt);
    const completedIso = fromDatetimeLocalValue(completedAt);
    if (startedIso && completedIso && new Date(completedIso).getTime() < new Date(startedIso).getTime()) {
      setError("Completion timestamp cannot precede start timestamp.");
      return;
    }

    setError(null);
    try {
      if (isEdit && existingRecord) {
        const body: UpdateMaintenanceRequest = {
          maintenanceType,
          title: title.trim(),
          description: description.trim() || null,
          startedAt: startedIso,
          completedAt: completedIso,
          downtimeMinutes: downtimeMinutes.trim() ? Number(downtimeMinutes.trim()) : null,
          cost: cost.trim() || null,
          currencyCode: currencyCode.trim() ? currencyCode.trim().toUpperCase() : null,
          nextMaintenanceDate: nextMaintenanceDate || null,
          status,
          resolutionNotes: resolutionNotes.trim() || null,
          notes: notes.trim() || null,
        };
        await onUpdate(existingRecord.id, body);
      } else {
        const body: CreateMaintenanceRequest = {
          maintenanceType,
          title: title.trim(),
          status,
          ...(description.trim() ? { description: description.trim() } : {}),
          ...(startedIso ? { startedAt: startedIso } : {}),
          ...(completedIso ? { completedAt: completedIso } : {}),
          ...(downtimeMinutes.trim() ? { downtimeMinutes: Number(downtimeMinutes.trim()) } : {}),
          ...(cost.trim() ? { cost: cost.trim() } : {}),
          ...(currencyCode.trim() ? { currencyCode: currencyCode.trim().toUpperCase() } : {}),
          ...(nextMaintenanceDate ? { nextMaintenanceDate } : {}),
          ...(resolutionNotes.trim() ? { resolutionNotes: resolutionNotes.trim() } : {}),
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        };
        await onCreate(body);
      }
      onOpenChange(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save maintenance record";
      setError(msg);
      toast.error(msg);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Update maintenance record" : "Log maintenance record"}
          </DialogTitle>
          <DialogDescription>
            Record preventive maintenance, breakdowns, repairs, or inspections. Completed and
            cancelled entries become immutable.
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
              <Label htmlFor="maint-type">Type</Label>
              <Select
                value={maintenanceType}
                onValueChange={(value) => setMaintenanceType(value as MaintenanceType)}
              >
                <SelectTrigger id="maint-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PREVENTIVE">Preventive</SelectItem>
                  <SelectItem value="BREAKDOWN">Breakdown</SelectItem>
                  <SelectItem value="REPAIR">Repair</SelectItem>
                  <SelectItem value="INSPECTION">Inspection</SelectItem>
                  <SelectItem value="OTHER">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="maint-status">Status</Label>
              <Select
                value={status}
                onValueChange={(value) => setStatus(value as MaintenanceStatus)}
              >
                <SelectTrigger id="maint-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusChoices.map((opt) => (
                    <SelectItem key={opt} value={opt}>
                      {opt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="maint-title">Title *</Label>
            <Input
              id="maint-title"
              placeholder="e.g. Quarterly coolant flush and axis check"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="maint-description">Description</Label>
            <Textarea
              id="maint-description"
              rows={2}
              placeholder="Observed symptoms or maintenance checklist..."
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="maint-started">Started at</Label>
              <Input
                id="maint-started"
                type="datetime-local"
                value={startedAt}
                onChange={(event) => setStartedAt(event.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="maint-completed">Completed at</Label>
              <Input
                id="maint-completed"
                type="datetime-local"
                value={completedAt}
                onChange={(event) => setCompletedAt(event.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="maint-downtime">Downtime (minutes)</Label>
              <Input
                id="maint-downtime"
                type="number"
                min={0}
                placeholder="90"
                value={downtimeMinutes}
                onChange={(event) => setDowntimeMinutes(event.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="maint-next-date">Next maintenance date</Label>
              <Input
                id="maint-next-date"
                type="date"
                value={nextMaintenanceDate}
                onChange={(event) => setNextMaintenanceDate(event.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="maint-cost">Cost</Label>
              <Input
                id="maint-cost"
                placeholder="3500.00"
                value={cost}
                onChange={(event) => setCost(event.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="maint-currency">Currency code</Label>
              <Input
                id="maint-currency"
                maxLength={3}
                placeholder="INR"
                value={currencyCode}
                onChange={(event) => setCurrencyCode(event.target.value.toUpperCase())}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="maint-resolution">
              Resolution notes {status === "COMPLETED" ? "*" : ""}
            </Label>
            <Textarea
              id="maint-resolution"
              rows={2}
              placeholder="Root cause, replaced components, verification..."
              value={resolutionNotes}
              onChange={(event) => setResolutionNotes(event.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="maint-notes">Additional notes</Label>
            <Textarea
              id="maint-notes"
              rows={2}
              placeholder="Optional internal remarks..."
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : isEdit ? "Save updates" : "Log maintenance"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
