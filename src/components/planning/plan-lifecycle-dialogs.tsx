import { useEffect, useState } from "react";
import { AlertTriangle, Info } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Textarea } from "@/components/ui/textarea";
import {
  buildCreateRevisionPayload,
  buildFormValuesFromRevision,
  validateRevisionForm,
  type RevisionFormValues,
} from "@/components/planning/revision-form-utils";
import { normalizeProductionPlanApiError } from "@/hooks/use-production-plan-queries";
import { formatUomQuantity, isIntegerUom } from "@/lib/quantity-precision";
import type { WorkOrderUnitOfMeasure } from "@/types/api";
import type {
  CancelProductionPlanRequest,
  CreatePlanRevisionRequest,
  PlanRevisionDetailDto,
} from "@/types/production-plans";

export function CreatePlanRevisionDialog({
  open,
  onOpenChange,
  planNumber,
  activeReleasedRevision,
  nextRevisionNumber,
  requiredQuantity,
  committedBatchQuantity,
  unitOfMeasure,
  isPending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  planNumber: string;
  activeReleasedRevision: PlanRevisionDetailDto;
  nextRevisionNumber: number;
  requiredQuantity: string;
  committedBatchQuantity: string;
  unitOfMeasure: WorkOrderUnitOfMeasure;
  isPending: boolean;
  onConfirm: (body: CreatePlanRevisionRequest) => Promise<void>;
}) {
  const [values, setValues] = useState<RevisionFormValues>(() =>
    buildFormValuesFromRevision(activeReleasedRevision, unitOfMeasure),
  );
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const base = buildFormValuesFromRevision(activeReleasedRevision, unitOfMeasure);
    setValues({ ...base, changeReason: "" });
    setFormError(null);
  }, [open, activeReleasedRevision, unitOfMeasure]);

  const activeQtyFormatted =
    formatUomQuantity(activeReleasedRevision.plannedQuantity, unitOfMeasure) ??
    activeReleasedRevision.plannedQuantity;
  const committedFormatted =
    formatUomQuantity(committedBatchQuantity, unitOfMeasure) ?? committedBatchQuantity;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const fieldErrors = validateRevisionForm({
      values,
      requiredQuantity,
      committedBatchQuantity,
      unitOfMeasure,
      requireChangeReason: true,
    });
    const firstErr = Object.values(fieldErrors).find(Boolean);
    if (firstErr) {
      setFormError(firstErr);
      return;
    }

    setFormError(null);
    try {
      await onConfirm(buildCreateRevisionPayload(values, unitOfMeasure));
      onOpenChange(false);
    } catch (err) {
      const normalized = normalizeProductionPlanApiError(err);
      setFormError(normalized.message);
      toast.error(normalized.message);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Create Revision v{nextRevisionNumber} for {planNumber}
          </DialogTitle>
          <DialogDescription>
            Clones Rev v{activeReleasedRevision.revisionNumber} (planned qty {activeQtyFormatted}{" "}
            {unitOfMeasure}) into a new editable DRAFT revision.
          </DialogDescription>
        </DialogHeader>

        <Alert className="bg-muted/40">
          <Info className="size-4" />
          <AlertTitle className="text-xs font-semibold">
            Existing batches stay pinned to Rev v{activeReleasedRevision.revisionNumber}
          </AlertTitle>
          <AlertDescription className="text-xs text-muted-foreground">
            Creating a DRAFT revision does not interrupt active execution. Existing committed
            batches ({committedFormatted} {unitOfMeasure}) remain associated with their original
            released revision until the new revision is validated and released.
          </AlertDescription>
        </Alert>

        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {formError}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="new-rev-change-reason">Change Reason *</Label>
            <Textarea
              id="new-rev-change-reason"
              rows={3}
              placeholder="Explain why a new revision is being opened (min 3 characters)…"
              value={values.changeReason}
              onChange={(e) => setValues({ ...values, changeReason: e.target.value })}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="new-rev-planned-qty">Planned Quantity ({unitOfMeasure})</Label>
              <Input
                id="new-rev-planned-qty"
                type="text"
                inputMode={isIntegerUom(unitOfMeasure) ? "numeric" : "decimal"}
                value={values.plannedQuantity}
                onChange={(e) => setValues({ ...values, plannedQuantity: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-rev-qty-reason">Quantity Increase Reason</Label>
              <Input
                id="new-rev-qty-reason"
                placeholder="Required if qty > required"
                value={values.quantityIncreaseReason}
                onChange={(e) =>
                  setValues({ ...values, quantityIncreaseReason: e.target.value })
                }
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Creating Revision…" : `Create Draft v${nextRevisionNumber}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AbandonDraftRevisionDialog({
  open,
  onOpenChange,
  planNumber,
  draftRevisionNumber,
  activeReleasedRevisionNumber,
  isPending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  planNumber: string;
  draftRevisionNumber: number;
  activeReleasedRevisionNumber: number;
  isPending: boolean;
  onConfirm: (body: CancelProductionPlanRequest) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setReason("");
    setError(null);
  }, [open]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (reason.trim().length < 3) {
      setError("Abandonment reason must be at least 3 characters.");
      return;
    }
    setError(null);
    try {
      await onConfirm({ cancellationReason: reason.trim() });
      onOpenChange(false);
    } catch (err) {
      const normalized = normalizeProductionPlanApiError(err);
      setError(normalized.message);
      toast.error(normalized.message);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Abandon Draft Rev v{draftRevisionNumber} ({planNumber})
          </DialogTitle>
          <DialogDescription>
            This marks Draft Rev v{draftRevisionNumber} as CANCELLED and restores {planNumber} to
            RELEASED on Rev v{activeReleasedRevisionNumber}.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="abandon-draft-reason">Reason for abandoning draft *</Label>
            <Textarea
              id="abandon-draft-reason"
              rows={3}
              placeholder="Superseded engineering change no longer needed…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Keep Draft
            </Button>
            <Button type="submit" variant="destructive" disabled={isPending}>
              {isPending ? "Abandoning…" : "Abandon Draft"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CancelProductionPlanDialog({
  open,
  onOpenChange,
  planNumber,
  hasActiveReleasedRevision,
  isPending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  planNumber: string;
  hasActiveReleasedRevision: boolean;
  isPending: boolean;
  onConfirm: (body: CancelProductionPlanRequest) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setReason("");
    setError(null);
  }, [open]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (reason.trim().length < 3) {
      setError("Cancellation reason must be at least 3 characters.");
      return;
    }
    setError(null);
    try {
      await onConfirm({ cancellationReason: reason.trim() });
      onOpenChange(false);
    } catch (err) {
      const normalized = normalizeProductionPlanApiError(err);
      setError(normalized.message);
      toast.error(normalized.message);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cancel Production Plan {planNumber}</DialogTitle>
          <DialogDescription>
            Cancelling transitions this plan to CANCELLED. Open DRAFT revisions and PLANNED batches
            will be cancelled.
          </DialogDescription>
        </DialogHeader>

        {hasActiveReleasedRevision && (
          <Alert className="bg-muted/40">
            <AlertTriangle className="size-4" />
            <AlertDescription className="text-xs text-muted-foreground">
              Historical released/superseded revisions remain preserved for auditability. Plans with
              batches already released to the floor or completed cannot be cancelled.
            </AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="cancel-plan-reason">Cancellation Reason *</Label>
            <Textarea
              id="cancel-plan-reason"
              rows={3}
              placeholder="Explain why this production plan is being cancelled (min 3 characters)…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Keep Plan
            </Button>
            <Button type="submit" variant="destructive" disabled={isPending}>
              {isPending ? "Cancelling Plan…" : "Confirm Cancel Plan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
