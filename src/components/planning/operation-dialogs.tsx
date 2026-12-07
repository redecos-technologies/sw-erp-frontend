import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Cpu, Info, Wrench } from "lucide-react";
import { toast } from "sonner";

import { DetailRow } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { EligibleMachinePicker } from "@/components/planning/eligible-machine-picker";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
  buildCreateOperationPayload,
  buildEmptyOperationForm,
  buildOperationFormFromDto,
  buildUpdateOperationPayload,
  OPERATION_CATEGORY_OPTIONS,
  validateOperationForm,
  type OperationFormFieldErrors,
  type OperationFormValues,
  type SelectedMachineValidationInput,
} from "@/components/planning/operation-form-utils";
import {
  normalizeProductionPlanApiError,
  productionPlanKeys,
} from "@/hooks/use-production-plan-queries";
import type {
  CreateOperationRequest,
  EligibleMachineEvaluationDto,
  OperationCategory,
  ProductionOperationDto,
  UpdateOperationRequest,
} from "@/types/production-plans";

export function OperationFormDialog({
  open,
  onOpenChange,
  mode,
  planId,
  revId,
  revisionNumber,
  initialOperation,
  isPending,
  onCreate,
  onUpdate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  planId: string;
  revId: string;
  revisionNumber: number;
  initialOperation?: ProductionOperationDto | null | undefined;
  isPending: boolean;
  onCreate?: (body: CreateOperationRequest) => Promise<void>;
  onUpdate?: (opId: string, body: UpdateOperationRequest) => Promise<void>;
}) {
  const queryClient = useQueryClient();

  const [values, setValues] = useState<OperationFormValues>(() => buildEmptyOperationForm());
  const [selectedSnapshot, setSelectedSnapshot] =
    useState<SelectedMachineValidationInput | null>(null);
  const [evaluatedSelection, setEvaluatedSelection] =
    useState<EligibleMachineEvaluationDto | null>(null);
  const [fieldErrors, setFieldErrors] = useState<OperationFormFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && initialOperation) {
      setValues(buildOperationFormFromDto(initialOperation));
      setSelectedSnapshot(
        initialOperation.assignedMachine
          ? {
              machineCode: initialOperation.assignedMachine.machineCode,
              operationalStatus: initialOperation.assignedMachine.operationalStatus,
              archivedAt: initialOperation.assignedMachine.archivedAt,
            }
          : null,
      );
    } else {
      setValues(buildEmptyOperationForm());
      setSelectedSnapshot(null);
    }
    setEvaluatedSelection(null);
    setFieldErrors({});
    setSubmitError(null);
  }, [open, mode, initialOperation]);

  const effectiveSelectedMachine: SelectedMachineValidationInput | null =
    values.assignedMachineId === ""
      ? null
      : evaluatedSelection && evaluatedSelection.machineId === values.assignedMachineId
        ? {
            machineCode: evaluatedSelection.machineCode,
            operationalStatus: evaluatedSelection.operationalStatus,
            archivedAt: null,
            eligible: evaluatedSelection.eligible,
            failedReasons: evaluatedSelection.failedReasons,
          }
        : selectedSnapshot;

  const isMaintenanceMachine =
    effectiveSelectedMachine?.operationalStatus === "MAINTENANCE";
  const isBlockedMachine =
    effectiveSelectedMachine !== null &&
    (effectiveSelectedMachine.archivedAt !== null ||
      effectiveSelectedMachine.operationalStatus === "BREAKDOWN" ||
      effectiveSelectedMachine.eligible === false);
  const isCnc = values.operationCategory === "CNC_MACHINING";

  const setField = <K extends keyof OperationFormValues>(field: K, value: OperationFormValues[K]) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
    setSubmitError(null);
  };

  const handleSelectEligibleMachine = useCallback(
    (machine: EligibleMachineEvaluationDto | null) => {
      if (!machine) {
        setValues((prev) => ({
          ...prev,
          assignedMachineId: "",
          maintenanceWarningAcknowledged: false,
          maintenanceAckNotes: "",
        }));
        setSelectedSnapshot(null);
      } else {
        if (!machine.eligible || machine.operationalStatus === "BREAKDOWN") {
          return;
        }
        setValues((prev) => {
          const machineChanged = prev.assignedMachineId !== machine.machineId;
          return {
            ...prev,
            assignedMachineId: machine.machineId,
            ...(machineChanged
              ? {
                  maintenanceWarningAcknowledged: false,
                  maintenanceAckNotes: "",
                }
              : {}),
          };
        });
        setSelectedSnapshot({
          machineCode: machine.machineCode,
          operationalStatus: machine.operationalStatus,
          archivedAt: null,
          eligible: machine.eligible,
          failedReasons: machine.failedReasons,
        });
      }
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.assignedMachineId;
        delete next.maintenanceWarningAcknowledged;
        delete next.maintenanceAckNotes;
        return next;
      });
      setSubmitError(null);
    },
    [],
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    const errors = validateOperationForm({
      values,
      selectedMachine: effectiveSelectedMachine,
    });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSubmitError("Resolve the highlighted fields before saving this operation.");
      return;
    }

    setFieldErrors({});
    setSubmitError(null);

    try {
      if (mode === "create" && onCreate) {
        await onCreate(buildCreateOperationPayload(values));
      } else if (mode === "edit" && initialOperation && onUpdate) {
        await onUpdate(initialOperation.id, buildUpdateOperationPayload(values));
      }
      onOpenChange(false);
    } catch (err) {
      const normalized = normalizeProductionPlanApiError(err);
      const mapped: OperationFormFieldErrors = {};
      for (const [key, messages] of Object.entries(normalized.fieldErrors)) {
        if (messages[0]) {
          mapped[key as keyof OperationFormValues] = messages[0];
        }
      }
      setFieldErrors(mapped);
      setSubmitError(normalized.message);
      toast.error(normalized.message);
      if (normalized.category === "conflict") {
        void queryClient.invalidateQueries({
          queryKey: productionPlanKeys.eligibleMachinesRoot(planId, revId),
        });
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {mode === "create"
              ? `Add Operation to Draft Rev v${revisionNumber}`
              : `Edit ${initialOperation?.operationNumber ?? "Operation"} (Draft Rev v${revisionNumber})`}
          </DialogTitle>
          <DialogDescription>
            Define sequence metadata, category, setup/cycle times, machine assignment, and optional
            CNC or workpiece overrides.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {submitError && (
            <Alert variant="destructive">
              <AlertTriangle className="size-4" />
              <AlertTitle className="text-xs font-semibold">Cannot save operation</AlertTitle>
              <AlertDescription className="text-xs">{submitError}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="op-number">Operation Number (optional)</Label>
              <Input
                id="op-number"
                name="operationNumber"
                placeholder="Auto (e.g. OP-010)"
                value={values.operationNumber}
                onChange={(e) => setField("operationNumber", e.target.value)}
                aria-invalid={Boolean(fieldErrors.operationNumber)}
              />
              {fieldErrors.operationNumber && (
                <p className="text-xs font-medium text-destructive">{fieldErrors.operationNumber}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="op-category">Operation Category *</Label>
              <Select
                value={values.operationCategory}
                onValueChange={(value) => setField("operationCategory", value as OperationCategory)}
              >
                <SelectTrigger id="op-category" aria-label="Operation Category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OPERATION_CATEGORY_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                {
                  OPERATION_CATEGORY_OPTIONS.find((o) => o.value === values.operationCategory)
                    ?.hint
                }
              </p>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="op-name">Operation Name *</Label>
              <Input
                id="op-name"
                name="operationName"
                placeholder="e.g. OP-010 CNC Rough Milling & Bore"
                value={values.operationName}
                onChange={(e) => setField("operationName", e.target.value)}
                aria-invalid={Boolean(fieldErrors.operationName)}
              />
              {fieldErrors.operationName && (
                <p className="text-xs font-medium text-destructive">{fieldErrors.operationName}</p>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="op-setup-mins">Estimated Setup Minutes *</Label>
              <Input
                id="op-setup-mins"
                name="estimatedSetupMinutes"
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={values.estimatedSetupMinutes}
                onChange={(e) => setField("estimatedSetupMinutes", e.target.value)}
                aria-invalid={Boolean(fieldErrors.estimatedSetupMinutes)}
              />
              {fieldErrors.estimatedSetupMinutes && (
                <p className="text-xs font-medium text-destructive">
                  {fieldErrors.estimatedSetupMinutes}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="op-cycle-mins">Cycle Minutes per Piece *</Label>
              <Input
                id="op-cycle-mins"
                name="estimatedCycleMinutesPerPiece"
                type="text"
                inputMode="decimal"
                placeholder="e.g. 6.50"
                value={values.estimatedCycleMinutesPerPiece}
                onChange={(e) => setField("estimatedCycleMinutesPerPiece", e.target.value)}
                aria-invalid={Boolean(fieldErrors.estimatedCycleMinutesPerPiece)}
              />
              {fieldErrors.estimatedCycleMinutesPerPiece && (
                <p className="text-xs font-medium text-destructive">
                  {fieldErrors.estimatedCycleMinutesPerPiece}
                </p>
              )}
            </div>
          </div>

          {/* Workpiece Dimension Overrides placed before Eligible Machine Picker so edits update criteria directly */}
          <div className="space-y-2 rounded-md border p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <Info className="size-3.5 text-muted-foreground" />
              Operation Workpiece Dimension Overrides (optional — inherits revision stock if blank)
            </div>

            <div className="grid gap-2.5 sm:grid-cols-4">
              <div className="space-y-1">
                <Label htmlFor="op-wp-length" className="text-xs">
                  Length (mm)
                </Label>
                <Input
                  id="op-wp-length"
                  inputMode="decimal"
                  placeholder="Inherit"
                  value={values.workpieceLengthMm}
                  onChange={(e) => setField("workpieceLengthMm", e.target.value)}
                  aria-invalid={Boolean(fieldErrors.workpieceLengthMm)}
                />
                {fieldErrors.workpieceLengthMm && (
                  <p className="text-[11px] font-medium text-destructive">
                    {fieldErrors.workpieceLengthMm}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="op-wp-width" className="text-xs">
                  Width (mm)
                </Label>
                <Input
                  id="op-wp-width"
                  inputMode="decimal"
                  placeholder="Inherit"
                  value={values.workpieceWidthMm}
                  onChange={(e) => setField("workpieceWidthMm", e.target.value)}
                  aria-invalid={Boolean(fieldErrors.workpieceWidthMm)}
                />
                {fieldErrors.workpieceWidthMm && (
                  <p className="text-[11px] font-medium text-destructive">
                    {fieldErrors.workpieceWidthMm}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="op-wp-height" className="text-xs">
                  Height (mm)
                </Label>
                <Input
                  id="op-wp-height"
                  inputMode="decimal"
                  placeholder="Inherit"
                  value={values.workpieceHeightMm}
                  onChange={(e) => setField("workpieceHeightMm", e.target.value)}
                  aria-invalid={Boolean(fieldErrors.workpieceHeightMm)}
                />
                {fieldErrors.workpieceHeightMm && (
                  <p className="text-[11px] font-medium text-destructive">
                    {fieldErrors.workpieceHeightMm}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="op-wp-weight" className="text-xs">
                  Weight (kg)
                </Label>
                <Input
                  id="op-wp-weight"
                  inputMode="decimal"
                  placeholder="Inherit"
                  value={values.workpieceWeightKg}
                  onChange={(e) => setField("workpieceWeightKg", e.target.value)}
                  aria-invalid={Boolean(fieldErrors.workpieceWeightKg)}
                />
                {fieldErrors.workpieceWeightKg && (
                  <p className="text-[11px] font-medium text-destructive">
                    {fieldErrors.workpieceWeightKg}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Dedicated Eligible Machine Picker */}
          <div className="space-y-2">
            <EligibleMachinePicker
              planId={planId}
              revId={revId}
              operationId={mode === "edit" ? initialOperation?.id : undefined}
              workpieceLengthMm={values.workpieceLengthMm}
              workpieceWidthMm={values.workpieceWidthMm}
              workpieceHeightMm={values.workpieceHeightMm}
              workpieceWeightKg={values.workpieceWeightKg}
              selectedMachineId={values.assignedMachineId}
              initialAssignedMachine={initialOperation?.assignedMachine}
              enabled={open}
              onSelectMachine={handleSelectEligibleMachine}
              onEvaluatedSelectionChange={setEvaluatedSelection}
            />

            {fieldErrors.assignedMachineId && (
              <p className="text-xs font-medium text-destructive">
                {fieldErrors.assignedMachineId}
              </p>
            )}

            {isBlockedMachine && (
              <Alert variant="destructive">
                <AlertTriangle className="size-4" />
                <AlertDescription className="text-xs">
                  Selected machine cannot be saved (ineligible, in BREAKDOWN status, or archived).
                </AlertDescription>
              </Alert>
            )}

            {isMaintenanceMachine && effectiveSelectedMachine && (
              <div className="space-y-2.5 rounded-md border border-warning/40 bg-warning/5 p-3">
                <div className="flex items-start gap-2 text-xs text-warning">
                  <Wrench className="mt-0.5 size-4 shrink-0" />
                  <span>
                    <strong>{effectiveSelectedMachine.machineCode}</strong> is currently in{" "}
                    <strong>MAINTENANCE</strong> status. Explicit acknowledgement and
                    non-empty notes are required before saving.
                  </span>
                </div>

                <div className="flex items-start gap-2">
                  <Checkbox
                    id="op-maint-ack"
                    checked={values.maintenanceWarningAcknowledged}
                    onCheckedChange={(checked) =>
                      setField("maintenanceWarningAcknowledged", checked === true)
                    }
                  />
                  <Label htmlFor="op-maint-ack" className="cursor-pointer text-xs font-medium">
                    Acknowledge maintenance warning and confirm scheduling suitability
                  </Label>
                </div>
                {fieldErrors.maintenanceWarningAcknowledged && (
                  <p className="text-xs font-medium text-destructive">
                    {fieldErrors.maintenanceWarningAcknowledged}
                  </p>
                )}

                <div className="space-y-1">
                  <Label htmlFor="op-maint-notes" className="text-xs">
                    Maintenance Acknowledgement Notes *
                  </Label>
                  <Textarea
                    id="op-maint-notes"
                    rows={2}
                    placeholder="e.g. Scheduled spindle calibration finishes before batch start"
                    value={values.maintenanceAckNotes}
                    onChange={(e) => setField("maintenanceAckNotes", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.maintenanceAckNotes)}
                  />
                  {fieldErrors.maintenanceAckNotes && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.maintenanceAckNotes}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* CNC Program Details */}
          <div className="space-y-2.5 rounded-md border p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Cpu className="size-3.5 text-primary" />
                CNC Program Reference
              </div>
              <span className="text-[11px] text-muted-foreground">
                {isCnc
                  ? "Required before revision release (status READY when set with machine)"
                  : "Optional for NON_CNC_MANUAL operations"}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="op-prog-num" className="text-xs">
                  Program Number {isCnc ? "(release req.)" : "(optional)"}
                </Label>
                <Input
                  id="op-prog-num"
                  placeholder="e.g. O4102"
                  value={values.cncProgramNumber}
                  onChange={(e) => setField("cncProgramNumber", e.target.value)}
                  aria-invalid={Boolean(fieldErrors.cncProgramNumber)}
                />
                {fieldErrors.cncProgramNumber && (
                  <p className="text-xs font-medium text-destructive">
                    {fieldErrors.cncProgramNumber}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="op-prog-rev" className="text-xs">
                  Program Revision
                </Label>
                <Input
                  id="op-prog-rev"
                  placeholder="e.g. R1"
                  value={values.cncProgramRevision}
                  onChange={(e) => setField("cncProgramRevision", e.target.value)}
                  aria-invalid={Boolean(fieldErrors.cncProgramRevision)}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="op-prog-ref" className="text-xs">
                  CAM / File Reference
                </Label>
                <Input
                  id="op-prog-ref"
                  placeholder="e.g. CAM/HYD-500/OP10.nc"
                  value={values.cncProgramReference}
                  onChange={(e) => setField("cncProgramReference", e.target.value)}
                  aria-invalid={Boolean(fieldErrors.cncProgramReference)}
                />
              </div>
            </div>
          </div>

          {/* Description & Instructions */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="op-description">Description</Label>
              <Textarea
                id="op-description"
                rows={2}
                placeholder="Summary of operation scope…"
                value={values.description}
                onChange={(e) => setField("description", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="op-instructions">Operator / Technical Instructions</Label>
              <Textarea
                id="op-instructions"
                rows={2}
                placeholder="Datum probing, torque specs, inspection checkpoints…"
                value={values.technicalInstructions}
                onChange={(e) => setField("technicalInstructions", e.target.value)}
              />
            </div>
          </div>

          {/* Workpiece Dimension Overrides */}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || isBlockedMachine}>
              {isPending
                ? mode === "create"
                  ? "Adding Operation…"
                  : "Saving Operation…"
                : mode === "create"
                  ? "Add Operation"
                  : "Save Operation"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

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
