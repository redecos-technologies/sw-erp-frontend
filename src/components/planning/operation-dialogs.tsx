import { useEffect, useState } from "react";
import { toast } from "sonner";

import { DetailRow } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { normalizeProductionPlanApiError } from "@/hooks/use-production-plan-queries";
import type { ProductionOperationDto } from "@/types/production-plans";

export function OperationDetailDialog({
  operation,
  onOpenChange,
}: {
  operation: ProductionOperationDto | null;
  onOpenChange: (open: boolean) => void;
}) {
  if (!operation) return null;

  const hasOverrides =
    Boolean(operation.workpieceLengthMm) ||
    Boolean(operation.workpieceWidthMm) ||
    Boolean(operation.workpieceHeightMm) ||
    Boolean(operation.workpieceWeightKg);

  return (
    <Dialog open={Boolean(operation)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{operation.operationNumber}</span>
            <span>{operation.operationName}</span>
            <StatusBadge status={operation.status} />
          </DialogTitle>
          <DialogDescription>
            Sequence #{operation.sequenceOrder} ·{" "}
            {operation.operationCategory === "CNC_MACHINING"
              ? "CNC Machining"
              : "Manual / Non-CNC"}
          </DialogDescription>
        </DialogHeader>

        <dl className="divide-y text-sm">
          <DetailRow label="Description">{operation.description ?? "—"}</DetailRow>
          <DetailRow label="Instructions">
            <span className="whitespace-pre-wrap font-normal">
              {operation.technicalInstructions ?? "—"}
            </span>
          </DetailRow>
          <DetailRow label="Assigned Machine">
            {operation.assignedMachine ? (
              <span>
                <span className="font-mono">{operation.assignedMachine.machineCode}</span> ·{" "}
                {operation.assignedMachine.machineName}{" "}
                <StatusBadge status={operation.assignedMachine.operationalStatus} className="ml-1" />
              </span>
            ) : (
              "Unassigned"
            )}
          </DetailRow>
          {operation.maintenanceWarningAcknowledged && (
            <DetailRow label="Maintenance Ack">
              <span>{operation.maintenanceAckNotes ?? "Acknowledged"}</span>
            </DetailRow>
          )}
          <DetailRow label="Timing">
            <span className="tabular">
              Setup {operation.estimatedSetupMinutes} min · Cycle{" "}
              {operation.estimatedCycleMinutesPerPiece} min/pc
            </span>
          </DetailRow>
          <DetailRow label="CNC Program">
            {operation.cncProgramNumber ? (
              <span className="font-mono">
                {operation.cncProgramNumber}
                {operation.cncProgramRevision ? ` Rev ${operation.cncProgramRevision}` : ""}
                {operation.cncProgramReference ? ` · ${operation.cncProgramReference}` : ""}
              </span>
            ) : (
              "—"
            )}
          </DetailRow>
          <DetailRow label="Workpiece Overrides">
            {hasOverrides ? (
              <span className="tabular font-mono text-xs">
                {[
                  operation.workpieceLengthMm ? `L:${operation.workpieceLengthMm}mm` : null,
                  operation.workpieceWidthMm ? `W:${operation.workpieceWidthMm}mm` : null,
                  operation.workpieceHeightMm ? `H:${operation.workpieceHeightMm}mm` : null,
                  operation.workpieceWeightKg ? `Wt:${operation.workpieceWeightKg}kg` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            ) : (
              "Inherits revision raw stock envelope"
            )}
          </DetailRow>
          <DetailRow label="Tool Requirements">
            {operation.toolRequirements && operation.toolRequirements.length > 0 ? (
              <div className="space-y-1 text-xs font-normal">
                {operation.toolRequirements.map((req) => (
                  <div key={req.id} className="rounded border bg-muted/20 px-2 py-1">
                    <span className="font-mono font-semibold">#{req.sequenceOrder}</span>{" "}
                    <span>{req.toolSubType}</span>
                    {req.d1Mm ? ` · D1 ${req.d1Mm}mm` : ""}
                    {req.pocketNumber ? ` · Pocket ${req.pocketNumber}` : ""}
                    {req.isRequired ? " (Mandatory)" : " (Optional)"}
                  </div>
                ))}
              </div>
            ) : (
              "None recorded"
            )}
          </DetailRow>
        </dl>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteOperationDialog({
  operation,
  onOpenChange,
  isPending,
  onConfirm,
}: {
  operation: ProductionOperationDto | null;
  onOpenChange: (open: boolean) => void;
  isPending: boolean;
  onConfirm: (opId: string) => Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
  }, [operation]);

  if (!operation) return null;

  return (
    <Dialog open={Boolean(operation)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Delete {operation.operationNumber} ({operation.operationName})?
          </DialogTitle>
          <DialogDescription>
            This archives the operation from the draft revision and re-sequences the remaining
            operations automatically.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={async () => {
              setError(null);
              try {
                await onConfirm(operation.id);
                onOpenChange(false);
              } catch (err) {
                const msg = normalizeProductionPlanApiError(err).message;
                setError(msg);
                toast.error(msg);
              }
            }}
          >
            {isPending ? "Deleting…" : "Confirm Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
