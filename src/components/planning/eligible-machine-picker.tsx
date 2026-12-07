import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Filter,
  Info,
  RefreshCw,
  RotateCw,
  Search,
  Wrench,
  X,
} from "lucide-react";

import {
  MACHINE_AXES_OPTIONS,
  MACHINE_SUBTYPE_OPTIONS,
} from "@/components/machines/machine-options";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import { isDecimalMatching } from "@/components/planning/operation-form-utils";
import { useErp } from "@/context/erp-context";
import { useMachineFilterSetsQuery } from "@/hooks/use-erp-queries";
import {
  canSearchEligibleMachines,
  normalizeProductionPlanApiError,
  useEligibleMachinesQuery,
} from "@/hooks/use-production-plan-queries";
import { cn } from "@/lib/utils";
import type { MachineAxesConfiguration, MachineSubType } from "@/types/api";
import type {
  AssignedMachineSummaryDto,
  EligibleMachineEvaluationDto,
  EligibleMachinesRequest,
} from "@/types/production-plans";

const NONE_OPTION = "__NONE__";
const PICKER_PAGE_SIZE = 10;

const SUBTYPE_LABELS: Record<string, string> = Object.fromEntries(
  MACHINE_SUBTYPE_OPTIONS.map((o) => [o.value, o.label]),
);
const AXES_LABELS: Record<string, string> = Object.fromEntries(
  MACHINE_AXES_OPTIONS.map((o) => [o.value, o.label]),
);

export interface MachineEligibilityCriteriaState {
  search: string;
  filterSetId: string;
  preferredSubtype: MachineSubType | "ANY";
  requiredAxes: MachineAxesConfiguration | "ANY";
  clearanceXMm: string;
  clearanceYMm: string;
  clearanceZMm: string;
  minToolsRequired: string;
  requiresTsc: boolean;
  allow90DegXyRotation: boolean;
  includeMaintenance: boolean;
  page: number;
}

const DEFAULT_CRITERIA: MachineEligibilityCriteriaState = {
  search: "",
  filterSetId: "",
  preferredSubtype: "ANY",
  requiredAxes: "ANY",
  clearanceXMm: "50",
  clearanceYMm: "50",
  clearanceZMm: "100",
  minToolsRequired: "",
  requiresTsc: false,
  allow90DegXyRotation: true,
  includeMaintenance: true,
  page: 1,
};

function parseBoundedNumber(raw: string, min: number, max: number, integerOnly = false): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (integerOnly && !/^\d+$/.test(trimmed)) return null;
  if (!integerOnly && !/^\d+(?:\.\d{1,2})?$/.test(trimmed)) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}

export function EligibleMachinePicker({
  planId,
  revId,
  operationId,
  workpieceLengthMm,
  workpieceWidthMm,
  workpieceHeightMm,
  workpieceWeightKg,
  selectedMachineId,
  initialAssignedMachine,
  enabled,
  onSelectMachine,
  onEvaluatedSelectionChange,
}: {
  planId: string;
  revId: string;
  operationId?: string | undefined;
  workpieceLengthMm: string;
  workpieceWidthMm: string;
  workpieceHeightMm: string;
  workpieceWeightKg: string;
  selectedMachineId: string;
  initialAssignedMachine?: AssignedMachineSummaryDto | null | undefined;
  enabled: boolean;
  onSelectMachine: (machine: EligibleMachineEvaluationDto | null) => void;
  onEvaluatedSelectionChange?: (evaluated: EligibleMachineEvaluationDto | null) => void;
}) {
  const { role, authUser } = useErp();
  const canSearch = canSearchEligibleMachines(role, authUser?.permissions);

  const [criteria, setCriteria] = useState<MachineEligibilityCriteriaState>(DEFAULT_CRITERIA);
  const filterSetsQuery = useMachineFilterSetsQuery();

  // Reset transient search/page criteria when switching revisions or operations
  useEffect(() => {
    setCriteria(DEFAULT_CRITERIA);
  }, [planId, revId, operationId]);

  const requestBody = useMemo<EligibleMachinesRequest>(() => {
    const clearanceX = parseBoundedNumber(criteria.clearanceXMm, 0, 1000) ?? 50;
    const clearanceY = parseBoundedNumber(criteria.clearanceYMm, 0, 1000) ?? 50;
    const clearanceZ = parseBoundedNumber(criteria.clearanceZMm, 0, 1000) ?? 100;
    const minTools = parseBoundedNumber(criteria.minToolsRequired, 1, 500, true);

    return {
      ...(operationId ? { operationId } : {}),
      page: criteria.page,
      limit: PICKER_PAGE_SIZE,
      ...(criteria.search.trim() ? { search: criteria.search.trim() } : {}),
      ...(criteria.filterSetId ? { filterSetId: criteria.filterSetId } : {}),
      ...(workpieceLengthMm.trim() && isDecimalMatching(workpieceLengthMm, 8, 2, false)
        ? { workpieceLengthMm: workpieceLengthMm.trim() }
        : {}),
      ...(workpieceWidthMm.trim() && isDecimalMatching(workpieceWidthMm, 8, 2, false)
        ? { workpieceWidthMm: workpieceWidthMm.trim() }
        : {}),
      ...(workpieceHeightMm.trim() && isDecimalMatching(workpieceHeightMm, 8, 2, false)
        ? { workpieceHeightMm: workpieceHeightMm.trim() }
        : {}),
      ...(workpieceWeightKg.trim() && isDecimalMatching(workpieceWeightKg, 7, 3, false)
        ? { workpieceWeightKg: workpieceWeightKg.trim() }
        : {}),
      clearanceXMm: clearanceX,
      clearanceYMm: clearanceY,
      clearanceZMm: clearanceZ,
      allow90DegXyRotation: criteria.allow90DegXyRotation,
      ...(criteria.requiredAxes !== "ANY" ? { requiredAxes: criteria.requiredAxes } : {}),
      preferredSubtype: criteria.preferredSubtype,
      requiresTsc: criteria.requiresTsc,
      ...(minTools !== null ? { minToolsRequired: minTools } : {}),
      includeMaintenance: criteria.includeMaintenance,
    };
  }, [
    operationId,
    criteria,
    workpieceLengthMm,
    workpieceWidthMm,
    workpieceHeightMm,
    workpieceWeightKg,
  ]);

  const eligibleQuery = useEligibleMachinesQuery(planId, revId, requestBody, {
    enabled: enabled && canSearch,
  });

  const data = eligibleQuery.data;
  const items = data?.items ?? [];
  const pagination = data?.pagination;
  const envelope = data?.workpieceEnvelopeMm;

  const evaluatedSelectedMachine = useMemo(
    () =>
      selectedMachineId
        ? items.find((m) => m.machineId === selectedMachineId) ?? null
        : null,
    [items, selectedMachineId],
  );

  useEffect(() => {
    onEvaluatedSelectionChange?.(evaluatedSelectedMachine);
  }, [evaluatedSelectedMachine, onEvaluatedSelectionChange]);

  const displayedSelectedSummary =
    evaluatedSelectedMachine ??
    (selectedMachineId && initialAssignedMachine?.id === selectedMachineId
      ? initialAssignedMachine
      : null);

  const normalizedError = eligibleQuery.error
    ? normalizeProductionPlanApiError(eligibleQuery.error)
    : null;

  const hasCustomFilters =
    criteria.search.trim() !== "" ||
    criteria.filterSetId !== "" ||
    criteria.preferredSubtype !== "ANY" ||
    criteria.requiredAxes !== "ANY" ||
    criteria.clearanceXMm !== "50" ||
    criteria.clearanceYMm !== "50" ||
    criteria.clearanceZMm !== "100" ||
    criteria.minToolsRequired !== "" ||
    criteria.requiresTsc ||
    !criteria.allow90DegXyRotation ||
    !criteria.includeMaintenance;

  if (!canSearch) {
    return (
      <Alert className="bg-muted/40">
        <Info className="size-4" />
        <AlertDescription className="text-xs">
          You do not have permission to evaluate eligible machines.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-3 rounded-md border bg-muted/15 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-semibold">
            Eligible Machine Picker (Backend Deterministic Evaluation)
          </h4>
          <p className="text-[11px] text-muted-foreground">
            Evaluates workpiece envelope, clearances, axes, coolant, ATC capacity, and operational
            status directly against the active revision.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {hasCustomFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs"
              onClick={() => setCriteria(DEFAULT_CRITERIA)}
            >
              Reset filters
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            disabled={eligibleQuery.isFetching}
            onClick={() => void eligibleQuery.refetch()}
          >
            <RefreshCw className={cn("mr-1 size-3", eligibleQuery.isFetching && "animate-spin")} />
            {eligibleQuery.isFetching ? "Evaluating…" : "Refresh"}
          </Button>
        </div>
      </div>

      {/* Currently Assigned Summary */}
      <div className="rounded-md border bg-background px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs">
            <span className="font-medium text-muted-foreground">Assigned Machine: </span>
            {displayedSelectedSummary ? (
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span className="font-mono font-semibold">
                  {displayedSelectedSummary.machineCode}
                </span>
                <span>· {displayedSelectedSummary.machineName}</span>
                <StatusBadge status={displayedSelectedSummary.operationalStatus} />
                {evaluatedSelectedMachine && (
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[10px]",
                      evaluatedSelectedMachine.eligible
                        ? "border-success/40 text-success"
                        : "border-destructive/40 text-destructive",
                    )}
                  >
                    {evaluatedSelectedMachine.eligible ? "Eligible" : "Ineligible"}
                  </Badge>
                )}
              </span>
            ) : (
              <span className="text-muted-foreground">Unassigned (assign before release)</span>
            )}
          </div>

          {selectedMachineId && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-[11px]"
              onClick={() => onSelectMachine(null)}
            >
              <X className="mr-1 size-3" />
              Unassign
            </Button>
          )}
        </div>

        {evaluatedSelectedMachine && !evaluatedSelectedMachine.eligible && (
          <p className="mt-1.5 text-xs font-medium text-destructive">
            {evaluatedSelectedMachine.failedReasons[0] ??
              "Currently assigned machine does not satisfy the active eligibility requirements."}
          </p>
        )}
      </div>

      {/* Filter Criteria Toolbar — Strictly backend-supported eligibleMachinesBodySchema fields */}
      <div className="space-y-2 rounded-md border bg-background p-2.5">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
            <Input
              aria-label="Search eligible machines"
              className="h-8 pl-8 text-xs"
              placeholder="Search machine code, name, or model…"
              value={criteria.search}
              onChange={(e) =>
                setCriteria((prev) => ({ ...prev, search: e.target.value, page: 1 }))
              }
            />
          </div>

          <div>
            <Select
              value={criteria.filterSetId || NONE_OPTION}
              onValueChange={(value) =>
                setCriteria((prev) => ({
                  ...prev,
                  filterSetId: value === NONE_OPTION ? "" : value,
                  page: 1,
                }))
              }
            >
              <SelectTrigger aria-label="Saved Machine Filter Set" className="h-8 text-xs">
                <Filter className="mr-1.5 size-3 text-muted-foreground" />
                <SelectValue placeholder="Saved filter set" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE_OPTION}>No saved filter set</SelectItem>
                {(filterSetsQuery.data ?? []).map((fs) => (
                  <SelectItem key={fs.id} value={fs.id}>
                    {fs.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Select
              value={criteria.preferredSubtype}
              onValueChange={(value) =>
                setCriteria((prev) => ({
                  ...prev,
                  preferredSubtype: value as MachineSubType | "ANY",
                  page: 1,
                }))
              }
            >
              <SelectTrigger aria-label="Preferred Machine Subtype" className="h-8 text-xs">
                <SelectValue placeholder="Machine subtype" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ANY">Any subtype</SelectItem>
                {MACHINE_SUBTYPE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <Label htmlFor="elig-axes" className="text-[11px] text-muted-foreground">
              Required Axes
            </Label>
            <Select
              value={criteria.requiredAxes}
              onValueChange={(value) =>
                setCriteria((prev) => ({
                  ...prev,
                  requiredAxes: value as MachineAxesConfiguration | "ANY",
                  page: 1,
                }))
              }
            >
              <SelectTrigger id="elig-axes" aria-label="Required Axes" className="mt-1 h-8 text-xs">
                <SelectValue placeholder="Any axes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ANY">Any axes</SelectItem>
                {MACHINE_AXES_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="elig-clear-x" className="text-[11px] text-muted-foreground">
              X Clearance (mm)
            </Label>
            <Input
              id="elig-clear-x"
              inputMode="decimal"
              className="mt-1 h-8 text-xs"
              value={criteria.clearanceXMm}
              onChange={(e) =>
                setCriteria((prev) => ({ ...prev, clearanceXMm: e.target.value, page: 1 }))
              }
            />
          </div>

          <div>
            <Label htmlFor="elig-clear-y" className="text-[11px] text-muted-foreground">
              Y Clearance (mm)
            </Label>
            <Input
              id="elig-clear-y"
              inputMode="decimal"
              className="mt-1 h-8 text-xs"
              value={criteria.clearanceYMm}
              onChange={(e) =>
                setCriteria((prev) => ({ ...prev, clearanceYMm: e.target.value, page: 1 }))
              }
            />
          </div>

          <div>
            <Label htmlFor="elig-clear-z" className="text-[11px] text-muted-foreground">
              Z Clearance (mm)
            </Label>
            <Input
              id="elig-clear-z"
              inputMode="decimal"
              className="mt-1 h-8 text-xs"
              value={criteria.clearanceZMm}
              onChange={(e) =>
                setCriteria((prev) => ({ ...prev, clearanceZMm: e.target.value, page: 1 }))
              }
            />
          </div>

          <div>
            <Label htmlFor="elig-min-tools" className="text-[11px] text-muted-foreground">
              Min ATC Tools
            </Label>
            <Input
              id="elig-min-tools"
              inputMode="numeric"
              placeholder="Any"
              className="mt-1 h-8 text-xs"
              value={criteria.minToolsRequired}
              onChange={(e) =>
                setCriteria((prev) => ({ ...prev, minToolsRequired: e.target.value, page: 1 }))
              }
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
          <label className="flex cursor-pointer items-center gap-1.5">
            <Checkbox
              id="elig-tsc"
              checked={criteria.requiresTsc}
              onCheckedChange={(checked) =>
                setCriteria((prev) => ({ ...prev, requiresTsc: checked === true, page: 1 }))
              }
            />
            <span>Requires TSC Coolant</span>
          </label>

          <label className="flex cursor-pointer items-center gap-1.5">
            <Checkbox
              id="elig-rotate"
              checked={criteria.allow90DegXyRotation}
              onCheckedChange={(checked) =>
                setCriteria((prev) => ({
                  ...prev,
                  allow90DegXyRotation: checked === true,
                  page: 1,
                }))
              }
            />
            <span>Allow 90° XY rotation</span>
          </label>

          <label className="flex cursor-pointer items-center gap-1.5">
            <Checkbox
              id="elig-maint"
              checked={criteria.includeMaintenance}
              onCheckedChange={(checked) =>
                setCriteria((prev) => ({
                  ...prev,
                  includeMaintenance: checked === true,
                  page: 1,
                }))
              }
            />
            <span>Include MAINTENANCE machines</span>
          </label>
        </div>
      </div>

      {/* Evaluated Envelope Summary & Saved Filter Warnings */}
      {envelope && (
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <span className="font-medium text-foreground">Evaluated Workpiece Envelope:</span>
          <span className="tabular font-mono">
            {envelope.lengthMm ?? "—"} × {envelope.widthMm ?? "—"} × {envelope.heightMm ?? "—"} mm
            {" "}· Wt: {envelope.weightKg ?? "—"} kg
          </span>
          <span className="tabular">
            (Clearance +{envelope.clearanceXMm}/+{envelope.clearanceYMm}/+{envelope.clearanceZMm} mm)
          </span>
        </div>
      )}

      {data && data.filterWarnings.length > 0 && (
        <Alert className="border-warning/40 bg-warning/5">
          <AlertTriangle className="size-4 text-warning" />
          <AlertTitle className="text-xs font-semibold">Saved Filter Set Warnings</AlertTitle>
          <AlertDescription className="text-xs">
            <ul className="list-disc space-y-0.5 pl-4">
              {data.filterWarnings.map((w, idx) => (
                <li key={`${w.field}-${idx}`}>{w.message}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Eligibility Results List */}
      {eligibleQuery.isLoading ? (
        <LoadingState rows={3} />
      ) : normalizedError ? (
        <ErrorState
          title="Could not evaluate eligible machines"
          description={normalizedError.message}
          onRetry={() => void eligibleQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No machines returned"
          description="No active machines matched your eligibility filters or saved filter set."
          action={
            hasCustomFilters ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setCriteria(DEFAULT_CRITERIA)}
              >
                Reset eligibility filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2">
          {items.map((machine) => {
            const isSelected = machine.machineId === selectedMachineId;
            const isSelectable =
              machine.eligible && machine.operationalStatus !== "BREAKDOWN";
            const hasWarnings =
              machine.warnings.length > 0 || machine.requiresMaintenanceAcknowledgement;

            return (
              <div
                key={machine.machineId}
                data-testid={`eligible-machine-card-${machine.machineCode}`}
                className={cn(
                  "rounded-md border bg-background p-3 transition-colors",
                  isSelected && "border-primary ring-1 ring-primary/40",
                  !machine.eligible && "bg-muted/30 opacity-85",
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-semibold">
                        {machine.machineCode}
                      </span>
                      <span className="text-xs font-medium">{machine.machineName}</span>
                      {machine.machineSubtype && (
                        <Badge variant="outline" className="text-[10px]">
                          {SUBTYPE_LABELS[machine.machineSubtype] ?? machine.machineSubtype}
                        </Badge>
                      )}
                      <StatusBadge status={machine.operationalStatus} />

                      {machine.eligible ? (
                        hasWarnings ? (
                          <Badge
                            variant="outline"
                            className="gap-1 border-warning/50 bg-warning/10 text-[10px] text-warning"
                          >
                            <AlertTriangle className="size-2.5" />
                            Eligible · Warnings
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="gap-1 border-success/50 bg-success/10 text-[10px] text-success"
                          >
                            <CheckCircle2 className="size-2.5" />
                            Eligible
                          </Badge>
                        )
                      ) : (
                        <Badge
                          variant="outline"
                          className="gap-1 border-destructive/50 bg-destructive/10 text-[10px] text-destructive"
                        >
                          <AlertTriangle className="size-2.5" />
                          Ineligible
                        </Badge>
                      )}

                      {machine.rotatedOrientationMatched && (
                        <Badge variant="outline" className="gap-1 text-[10px]">
                          <RotateCw className="size-2.5" />
                          90° XY Rotation Fit
                        </Badge>
                      )}
                    </div>

                    {/* Machine Technical Specifications */}
                    <div className="tabular flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                      <span>
                        Axes:{" "}
                        {machine.axesConfiguration
                          ? AXES_LABELS[machine.axesConfiguration] ?? machine.axesConfiguration
                          : "—"}
                      </span>
                      <span>
                        Travel: {machine.xTravelMm ?? "—"} × {machine.yTravelMm ?? "—"} ×{" "}
                        {machine.zTravelMm ?? "—"} mm
                      </span>
                      <span>Max Wt: {machine.maxWorkpieceWeightKg ?? "—"} kg</span>
                      <span>
                        Spindle: {machine.maxSpindleRpm ?? "—"} RPM
                        {machine.spindlePowerKw ? ` · ${machine.spindlePowerKw} kW` : ""}
                        {machine.spindleTaper ? ` · ${machine.spindleTaper}` : ""}
                      </span>
                      <span>ATC: {machine.atcCapacity ?? "—"} tools</span>
                      {machine.coolantTypes.length > 0 && (
                        <span>
                          Coolant: {machine.coolantTypes.join(", ")}
                        </span>
                      )}
                      {(machine.controllerBrand || machine.controllerModel) && (
                        <span className="inline-flex items-center gap-1">
                          <Cpu className="size-2.5" />
                          {[machine.controllerBrand, machine.controllerModel]
                            .filter(Boolean)
                            .join(" ")}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant={isSelected ? "secondary" : isSelectable ? "default" : "outline"}
                      className="h-7 text-xs"
                      disabled={!isSelectable}
                      aria-label={
                        isSelected
                          ? `Selected ${machine.machineCode}`
                          : `Select ${machine.machineCode}`
                      }
                      onClick={() => onSelectMachine(machine)}
                    >
                      {isSelected
                        ? "Selected"
                        : isSelectable
                          ? "Select"
                          : "Ineligible"}
                    </Button>
                  </div>
                </div>

                {/* Explicit Backend Eligibility Warnings & Failed Reasons */}
                {(machine.warnings.length > 0 || machine.requiresMaintenanceAcknowledgement) && (
                  <ul className="mt-2 space-y-0.5 rounded bg-warning/10 px-2.5 py-1.5 text-[11px] text-warning">
                    {machine.requiresMaintenanceAcknowledgement && (
                      <li className="flex items-center gap-1 font-medium">
                        <Wrench className="size-3 shrink-0" />
                        Requires explicit maintenance warning acknowledgement &amp; notes.
                      </li>
                    )}
                    {machine.warnings.map((w, idx) => (
                      <li key={idx}>• {w}</li>
                    ))}
                  </ul>
                )}

                {machine.failedReasons.length > 0 && (
                  <ul className="mt-2 space-y-0.5 rounded bg-destructive/10 px-2.5 py-1.5 text-[11px] text-destructive">
                    {machine.failedReasons.map((reason, idx) => (
                      <li key={idx}>• {reason}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
              <span className="tabular">
                Page {pagination.page} of {pagination.totalPages} ({pagination.totalItems}{" "}
                {pagination.totalItems === 1 ? "machine" : "machines"})
              </span>
              <div className="flex gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  disabled={pagination.page <= 1 || eligibleQuery.isFetching}
                  onClick={() =>
                    setCriteria((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))
                  }
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  disabled={pagination.page >= pagination.totalPages || eligibleQuery.isFetching}
                  onClick={() => setCriteria((prev) => ({ ...prev, page: prev.page + 1 }))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
