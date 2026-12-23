import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  Filter,
  Info,
  RefreshCw,
  RotateCw,
  Search,
  SlidersHorizontal,
  Wrench,
  X,
} from "lucide-react";

import {
  MACHINE_AXES_OPTIONS,
  MACHINE_CONTROLLER_BRAND_OPTIONS,
  MACHINE_COOLANT_OPTIONS,
  MACHINE_OPERATIONAL_STATUS_OPTIONS,
  MACHINE_SPINDLE_TAPER_OPTIONS,
  MACHINE_SUBTYPE_OPTIONS,
} from "@/components/machines/machine-options";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import {
  type AdvancedMachineFiltersState,
  type MachineEligibilityCriteriaState,
  buildActiveFilterChips,
  buildEligibleMachinesRequest,
  countActiveAdvancedFilters,
  DEFAULT_ADVANCED_FILTERS,
  DEFAULT_QUICK_CRITERIA,
  PICKER_PAGE_SIZE,
} from "@/components/planning/eligible-machine-filters.utils";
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
import { ISO_513_MATERIAL_GROUPS, type Iso513MaterialGroup } from "@/config/planner-reference";
import { useErp } from "@/context/erp-context";
import { useMachineFilterSetsQuery } from "@/hooks/use-erp-queries";
import {
  canSearchEligibleMachines,
  normalizeProductionPlanApiError,
  useEligibleMachinesQuery,
} from "@/hooks/use-production-plan-queries";
import { cn } from "@/lib/utils";
import type {
  MachineAxesConfiguration,
  MachineControllerBrand,
  MachineCoolantType,
  MachineOperationalStatus,
  MachineSpindleTaper,
  MachineSubType,
} from "@/types/api";
import type {
  AssignedMachineSummaryDto,
  EligibleMachineEvaluationDto,
  EligibleMachinesRequest,
  MaterialMatchStatus,
} from "@/types/production-plans";

const NONE_OPTION = "__NONE__";

const MATERIAL_STATUS_META: Record<
  MaterialMatchStatus,
  { label: string; badgeClass: string }
> = {
  MATCH: {
    label: "Material Match",
    badgeClass: "border-success/50 bg-success/10 text-success",
  },
  PARTIAL_MATCH: {
    label: "Partial Match",
    badgeClass: "border-warning/50 bg-warning/10 text-warning",
  },
  MISMATCH: {
    label: "Material Preference Mismatch",
    badgeClass: "border-destructive/40 bg-destructive/5 text-destructive",
  },
  INSUFFICIENT_SPECS: {
    label: "Insufficient Machine Specifications",
    badgeClass: "border-muted-foreground/40 bg-muted text-muted-foreground",
  },
};

const SUBTYPE_LABELS: Record<string, string> = Object.fromEntries(
  MACHINE_SUBTYPE_OPTIONS.map((o) => [o.value, o.label]),
);
const AXES_LABELS: Record<string, string> = Object.fromEntries(
  MACHINE_AXES_OPTIONS.map((o) => [o.value, o.label]),
);
const TAPER_LABELS: Record<string, string> = Object.fromEntries(
  MACHINE_SPINDLE_TAPER_OPTIONS.map((o) => [o.value, o.label]),
);

type AdvancedGroupKey =
  | "identity"
  | "capabilities"
  | "spindle"
  | "coolant"
  | "material"
  | "availability";

const DEFAULT_EXPANDED_GROUPS: Record<AdvancedGroupKey, boolean> = {
  identity: false,
  capabilities: false,
  spindle: false,
  coolant: false,
  material: false,
  availability: false,
};

export type { MachineEligibilityCriteriaState };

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
  layout = "compact",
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
  layout?: "compact" | "workspace" | undefined;
  onSelectMachine: (machine: EligibleMachineEvaluationDto | null) => void;
  onEvaluatedSelectionChange?: (evaluated: EligibleMachineEvaluationDto | null) => void;
}) {
  const { role, authUser } = useErp();
  const canSearch = canSearchEligibleMachines(role, authUser?.permissions);

  const [quick, setQuick] = useState<MachineEligibilityCriteriaState>(DEFAULT_QUICK_CRITERIA);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [advancedDraft, setAdvancedDraft] =
    useState<AdvancedMachineFiltersState>(DEFAULT_ADVANCED_FILTERS);
  const [advancedApplied, setAdvancedApplied] =
    useState<AdvancedMachineFiltersState>(DEFAULT_ADVANCED_FILTERS);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] =
    useState<Record<AdvancedGroupKey, boolean>>(DEFAULT_EXPANDED_GROUPS);

  const filterSetsQuery = useMachineFilterSetsQuery();

  // Reset transient criteria when switching revisions or operations
  useEffect(() => {
    setQuick(DEFAULT_QUICK_CRITERIA);
    setDebouncedSearch("");
    setAdvancedDraft(DEFAULT_ADVANCED_FILTERS);
    setAdvancedApplied(DEFAULT_ADVANCED_FILTERS);
    setAdvancedOpen(false);
    setExpandedGroups(DEFAULT_EXPANDED_GROUPS);
  }, [planId, revId, operationId]);

  // Debounce free-text machine search to avoid excessive API requests while typing
  useEffect(() => {
    const trimmed = quick.search;
    if (trimmed === "") {
      setDebouncedSearch("");
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
    }, 250);
    return () => clearTimeout(timer);
  }, [quick.search]);

  const requestBody = useMemo<EligibleMachinesRequest>(
    () =>
      buildEligibleMachinesRequest({
        operationId,
        quick,
        debouncedSearch,
        advanced: advancedApplied,
        workpieceLengthMm,
        workpieceWidthMm,
        workpieceHeightMm,
        workpieceWeightKg,
      }),
    [
      operationId,
      quick,
      debouncedSearch,
      advancedApplied,
      workpieceLengthMm,
      workpieceWidthMm,
      workpieceHeightMm,
      workpieceWeightKg,
    ],
  );

  const eligibleQuery = useEligibleMachinesQuery(planId, revId, requestBody, {
    enabled: enabled && canSearch,
  });

  const data = eligibleQuery.data;
  const items = data?.items ?? [];
  const counts = data?.counts;
  const materialCounts = data?.materialCounts;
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

  const savedFilterSetName = useMemo(
    () => (filterSetsQuery.data ?? []).find((f) => f.id === quick.filterSetId)?.name,
    [filterSetsQuery.data, quick.filterSetId],
  );

  const activeAdvancedCount = useMemo(
    () => countActiveAdvancedFilters(advancedApplied),
    [advancedApplied],
  );

  const activeChips = useMemo(
    () =>
      buildActiveFilterChips({
        quick,
        advanced: advancedApplied,
        savedFilterSetName,
      }),
    [quick, advancedApplied, savedFilterSetName],
  );

  const hasCustomQuickFilters =
    quick.search.trim() !== "" ||
    quick.filterSetId !== "" ||
    quick.preferredSubtype !== "ANY" ||
    quick.requiredAxes !== "ANY" ||
    quick.clearanceXMm !== "50" ||
    quick.clearanceYMm !== "50" ||
    quick.clearanceZMm !== "100" ||
    quick.minToolsRequired !== "" ||
    quick.requiresTsc ||
    !quick.allow90DegXyRotation ||
    !quick.includeMaintenance;

  const hasAnyActiveFilters = hasCustomQuickFilters || activeAdvancedCount > 0;
  const hasPendingAdvancedEdits =
    JSON.stringify(advancedDraft) !== JSON.stringify(advancedApplied);

  const activeSummaryText = activeChips.map((c) => c.label).join(" · ");

  const toggleGroup = (key: AdvancedGroupKey) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleApplyAdvancedFilters = () => {
    const nextApplied = { ...advancedDraft };
    setAdvancedApplied(nextApplied);
    setQuick((prev) => ({
      ...prev,
      includeMaintenance: nextApplied.operationalStatuses.includes("MAINTENANCE"),
      page: 1,
    }));
  };

  const handleClearAdvancedFilters = () => {
    setAdvancedDraft(DEFAULT_ADVANCED_FILTERS);
    setAdvancedApplied(DEFAULT_ADVANCED_FILTERS);
    setQuick((prev) => ({
      ...prev,
      includeMaintenance: true,
      page: 1,
    }));
  };

  const handleClearAllFilters = () => {
    setQuick(DEFAULT_QUICK_CRITERIA);
    setDebouncedSearch("");
    setAdvancedDraft(DEFAULT_ADVANCED_FILTERS);
    setAdvancedApplied(DEFAULT_ADVANCED_FILTERS);
  };

  const handleRemoveChip = (chipKey: string) => {
    if (chipKey === "search") {
      setQuick((prev) => ({ ...prev, search: "", page: 1 }));
      setDebouncedSearch("");
      return;
    }
    if (chipKey === "filterSetId") {
      setQuick((prev) => ({ ...prev, filterSetId: "", page: 1 }));
      return;
    }
    if (chipKey === "preferredSubtype") {
      setQuick((prev) => ({ ...prev, preferredSubtype: "ANY", page: 1 }));
      return;
    }
    if (chipKey === "requiredAxes") {
      setQuick((prev) => ({ ...prev, requiredAxes: "ANY", page: 1 }));
      return;
    }
    if (chipKey === "requiresTsc") {
      setQuick((prev) => ({ ...prev, requiresTsc: false, page: 1 }));
      const nextCoolants = advancedApplied.requiredCoolantTypes.filter(
        (c) => c !== "THROUGH_SPINDLE_TSC",
      );
      setAdvancedDraft((prev) => ({ ...prev, requiredCoolantTypes: nextCoolants }));
      setAdvancedApplied((prev) => ({ ...prev, requiredCoolantTypes: nextCoolants }));
      return;
    }
    if (chipKey === "minToolsRequired") {
      setQuick((prev) => ({ ...prev, minToolsRequired: "", page: 1 }));
      return;
    }
    if (chipKey === "allow90DegXyRotation") {
      setQuick((prev) => ({ ...prev, allow90DegXyRotation: true, page: 1 }));
      return;
    }
    if (chipKey === "includeMaintenance") {
      setQuick((prev) => ({ ...prev, includeMaintenance: true, page: 1 }));
      const nextStatuses = Array.from(
        new Set<MachineOperationalStatus>([...advancedApplied.operationalStatuses, "MAINTENANCE"]),
      );
      setAdvancedDraft((prev) => ({ ...prev, operationalStatuses: nextStatuses }));
      setAdvancedApplied((prev) => ({ ...prev, operationalStatuses: nextStatuses }));
      return;
    }

    if (chipKey.startsWith("coolant:")) {
      const target = chipKey.replace("coolant:", "") as MachineCoolantType;
      const updateCoolant = (prev: AdvancedMachineFiltersState): AdvancedMachineFiltersState => ({
        ...prev,
        requiredCoolantTypes: prev.requiredCoolantTypes.filter((c) => c !== target),
      });
      setAdvancedDraft(updateCoolant);
      setAdvancedApplied(updateCoolant);
      setQuick((prev) => ({ ...prev, page: 1 }));
      return;
    }

    const resetField = (prev: AdvancedMachineFiltersState): AdvancedMachineFiltersState => {
      switch (chipKey) {
        case "manufacturer":
          return { ...prev, manufacturer: "" };
        case "model":
          return { ...prev, model: "" };
        case "shopFloorBay":
          return { ...prev, shopFloorBay: "" };
        case "minXTravelMm":
          return { ...prev, minXTravelMm: "" };
        case "minYTravelMm":
          return { ...prev, minYTravelMm: "" };
        case "minZTravelMm":
          return { ...prev, minZTravelMm: "" };
        case "minTableLengthMm":
          return { ...prev, minTableLengthMm: "" };
        case "minTableWidthMm":
          return { ...prev, minTableWidthMm: "" };
        case "minMaxWorkpieceWeightKg":
          return { ...prev, minMaxWorkpieceWeightKg: "" };
        case "minSpindleRpm":
          return { ...prev, minSpindleRpm: "" };
        case "minSpindlePowerKw":
          return { ...prev, minSpindlePowerKw: "" };
        case "spindleTaper":
          return { ...prev, spindleTaper: "ANY" };
        case "controllerBrand":
          return { ...prev, controllerBrand: "ANY" };
        case "operationalStatuses":
          return {
            ...prev,
            operationalStatuses: DEFAULT_ADVANCED_FILTERS.operationalStatuses,
          };
        case "preferenceMatchMode":
          return { ...prev, preferenceMatchMode: "FILTER" };
        case "materialGroup":
          return { ...prev, materialGroup: "ANY", materialMatchMode: "FILTER" };
        case "materialMatchMode":
          return { ...prev, materialMatchMode: "FILTER" };
        default:
          return prev;
      }
    };
    setAdvancedDraft(resetField);
    setAdvancedApplied(resetField);
    setQuick((prev) => ({
      ...prev,
      ...(chipKey === "operationalStatuses" ? { includeMaintenance: true } : {}),
      page: 1,
    }));
  };

  const toggleDraftCoolant = (coolant: MachineCoolantType, checked: boolean) => {
    setAdvancedDraft((prev) => {
      const set = new Set(prev.requiredCoolantTypes);
      if (checked) set.add(coolant);
      else set.delete(coolant);
      return { ...prev, requiredCoolantTypes: Array.from(set) };
    });
  };

  const toggleDraftStatus = (status: MachineOperationalStatus, checked: boolean) => {
    setAdvancedDraft((prev) => {
      const set = new Set(prev.operationalStatuses);
      if (checked) set.add(status);
      else set.delete(status);
      return { ...prev, operationalStatuses: Array.from(set) };
    });
  };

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
          {hasAnyActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs"
              onClick={handleClearAllFilters}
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

      {/* A. Search and Quick Filters */}
      <div className="space-y-2 rounded-md border bg-background p-2.5">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
            <Input
              aria-label="Search eligible machines"
              className="h-8 pl-8 text-xs"
              placeholder="Search machine code, name, or model…"
              value={quick.search}
              onChange={(e) =>
                setQuick((prev) => ({ ...prev, search: e.target.value, page: 1 }))
              }
            />
          </div>

          <div>
            <Select
              value={quick.filterSetId || NONE_OPTION}
              onValueChange={(value) =>
                setQuick((prev) => ({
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
              value={quick.preferredSubtype}
              onValueChange={(value) =>
                setQuick((prev) => ({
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
              value={quick.requiredAxes}
              onValueChange={(value) =>
                setQuick((prev) => ({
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
              value={quick.clearanceXMm}
              onChange={(e) =>
                setQuick((prev) => ({ ...prev, clearanceXMm: e.target.value, page: 1 }))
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
              value={quick.clearanceYMm}
              onChange={(e) =>
                setQuick((prev) => ({ ...prev, clearanceYMm: e.target.value, page: 1 }))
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
              value={quick.clearanceZMm}
              onChange={(e) =>
                setQuick((prev) => ({ ...prev, clearanceZMm: e.target.value, page: 1 }))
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
              value={quick.minToolsRequired}
              onChange={(e) =>
                setQuick((prev) => ({ ...prev, minToolsRequired: e.target.value, page: 1 }))
              }
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
          <label className="flex cursor-pointer items-center gap-1.5">
            <Checkbox
              id="elig-tsc"
              checked={quick.requiresTsc}
              onCheckedChange={(checked) =>
                setQuick((prev) => ({ ...prev, requiresTsc: checked === true, page: 1 }))
              }
            />
            <span>Requires TSC Coolant</span>
          </label>

          <label className="flex cursor-pointer items-center gap-1.5">
            <Checkbox
              id="elig-rotate"
              checked={quick.allow90DegXyRotation}
              onCheckedChange={(checked) =>
                setQuick((prev) => ({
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
              checked={quick.includeMaintenance}
              onCheckedChange={(checked) => {
                const include = checked === true;
                setQuick((prev) => ({ ...prev, includeMaintenance: include, page: 1 }));
                const syncMaint = (
                  prev: AdvancedMachineFiltersState,
                ): AdvancedMachineFiltersState => {
                  const set = new Set(prev.operationalStatuses);
                  if (include) set.add("MAINTENANCE");
                  else set.delete("MAINTENANCE");
                  return { ...prev, operationalStatuses: Array.from(set) };
                };
                setAdvancedDraft(syncMaint);
                setAdvancedApplied(syncMaint);
              }}
            />
            <span>Include MAINTENANCE machines</span>
          </label>
        </div>

        {/* B. Expandable Advanced Machine Specifications Panel (Collapsed by Default) */}
        <div className="border-t pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              aria-expanded={advancedOpen}
              onClick={() => setAdvancedOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground hover:text-primary"
            >
              {advancedOpen ? (
                <ChevronDown className="size-3.5" />
              ) : (
                <ChevronRight className="size-3.5" />
              )}
              <SlidersHorizontal className="size-3.5 text-muted-foreground" />
              <span>
                Advanced Machine Specifications
                {activeAdvancedCount > 0 ? ` (${activeAdvancedCount} active)` : ""}
              </span>
            </button>

            {hasPendingAdvancedEdits && advancedOpen && (
              <Badge variant="outline" className="border-warning/50 text-[10px] text-warning">
                Pending changes — click Apply Filters
              </Badge>
            )}
          </div>

          {activeSummaryText && (
            <p className="mt-1 truncate text-[11px] text-muted-foreground">{activeSummaryText}</p>
          )}

          {advancedOpen && (
            <div className="mt-2.5 space-y-2 rounded-md border bg-muted/20 p-2.5">
              {/* Group 1 — Machine Identity */}
              <div className="rounded border bg-background">
                <button
                  type="button"
                  aria-expanded={expandedGroups.identity}
                  onClick={() => toggleGroup("identity")}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-medium hover:bg-muted/40"
                >
                  <span>Machine Identity</span>
                  {expandedGroups.identity ? (
                    <ChevronDown className="size-3.5 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="size-3.5 text-muted-foreground" />
                  )}
                </button>
                {expandedGroups.identity && (
                  <div className="grid gap-3 border-t p-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="adv-manufacturer" className="text-[11px] text-muted-foreground">
                        Manufacturer
                      </Label>
                      <Input
                        id="adv-manufacturer"
                        className="h-8 text-xs"
                        placeholder="e.g. Haas, Makino, DMG MORI"
                        value={advancedDraft.manufacturer}
                        onChange={(e) =>
                          setAdvancedDraft((prev) => ({ ...prev, manufacturer: e.target.value }))
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="adv-model" className="text-[11px] text-muted-foreground">
                        Model
                      </Label>
                      <Input
                        id="adv-model"
                        className="h-8 text-xs"
                        placeholder="e.g. VF-2SS, CMX 1100V"
                        value={advancedDraft.model}
                        onChange={(e) =>
                          setAdvancedDraft((prev) => ({ ...prev, model: e.target.value }))
                        }
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label htmlFor="adv-bay" className="text-[11px] text-muted-foreground">
                        Shop-Floor Bay
                      </Label>
                      <Input
                        id="adv-bay"
                        className="h-8 text-xs"
                        placeholder="e.g. Bay A, Heavy Machining Cell"
                        value={advancedDraft.shopFloorBay}
                        onChange={(e) =>
                          setAdvancedDraft((prev) => ({ ...prev, shopFloorBay: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Group 2 — Machining Capabilities */}
              <div className="rounded border bg-background">
                <button
                  type="button"
                  aria-expanded={expandedGroups.capabilities}
                  onClick={() => toggleGroup("capabilities")}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-medium hover:bg-muted/40"
                >
                  <span>Machining Capabilities</span>
                  {expandedGroups.capabilities ? (
                    <ChevronDown className="size-3.5 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="size-3.5 text-muted-foreground" />
                  )}
                </button>
                {expandedGroups.capabilities && (
                  <div className="grid gap-3 border-t p-3 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="space-y-1">
                      <Label htmlFor="adv-min-x" className="text-[11px] text-muted-foreground">
                        Minimum X Travel (mm)
                      </Label>
                      <Input
                        id="adv-min-x"
                        inputMode="numeric"
                        className="h-8 text-xs"
                        placeholder="Any"
                        value={advancedDraft.minXTravelMm}
                        onChange={(e) =>
                          setAdvancedDraft((prev) => ({ ...prev, minXTravelMm: e.target.value }))
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="adv-min-y" className="text-[11px] text-muted-foreground">
                        Minimum Y Travel (mm)
                      </Label>
                      <Input
                        id="adv-min-y"
                        inputMode="numeric"
                        className="h-8 text-xs"
                        placeholder="Any"
                        value={advancedDraft.minYTravelMm}
                        onChange={(e) =>
                          setAdvancedDraft((prev) => ({ ...prev, minYTravelMm: e.target.value }))
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="adv-min-z" className="text-[11px] text-muted-foreground">
                        Minimum Z Travel (mm)
                      </Label>
                      <Input
                        id="adv-min-z"
                        inputMode="numeric"
                        className="h-8 text-xs"
                        placeholder="Any"
                        value={advancedDraft.minZTravelMm}
                        onChange={(e) =>
                          setAdvancedDraft((prev) => ({ ...prev, minZTravelMm: e.target.value }))
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="adv-min-table-l" className="text-[11px] text-muted-foreground">
                        Minimum Table Length (mm)
                      </Label>
                      <Input
                        id="adv-min-table-l"
                        inputMode="numeric"
                        className="h-8 text-xs"
                        placeholder="Any"
                        value={advancedDraft.minTableLengthMm}
                        onChange={(e) =>
                          setAdvancedDraft((prev) => ({
                            ...prev,
                            minTableLengthMm: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="adv-min-table-w" className="text-[11px] text-muted-foreground">
                        Minimum Table Width (mm)
                      </Label>
                      <Input
                        id="adv-min-table-w"
                        inputMode="numeric"
                        className="h-8 text-xs"
                        placeholder="Any"
                        value={advancedDraft.minTableWidthMm}
                        onChange={(e) =>
                          setAdvancedDraft((prev) => ({
                            ...prev,
                            minTableWidthMm: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="adv-min-weight" className="text-[11px] text-muted-foreground">
                        Minimum Max Workpiece Weight (kg)
                      </Label>
                      <Input
                        id="adv-min-weight"
                        inputMode="numeric"
                        className="h-8 text-xs"
                        placeholder="Any"
                        value={advancedDraft.minMaxWorkpieceWeightKg}
                        onChange={(e) =>
                          setAdvancedDraft((prev) => ({
                            ...prev,
                            minMaxWorkpieceWeightKg: e.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Group 3 — Spindle and Tooling */}
              <div className="rounded border bg-background">
                <button
                  type="button"
                  aria-expanded={expandedGroups.spindle}
                  onClick={() => toggleGroup("spindle")}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-medium hover:bg-muted/40"
                >
                  <span>Spindle and Tooling</span>
                  {expandedGroups.spindle ? (
                    <ChevronDown className="size-3.5 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="size-3.5 text-muted-foreground" />
                  )}
                </button>
                {expandedGroups.spindle && (
                  <div className="grid gap-3 border-t p-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="adv-min-rpm" className="text-[11px] text-muted-foreground">
                        Minimum Spindle RPM
                      </Label>
                      <Input
                        id="adv-min-rpm"
                        inputMode="numeric"
                        className="h-8 text-xs"
                        placeholder="e.g. 12000"
                        value={advancedDraft.minSpindleRpm}
                        onChange={(e) =>
                          setAdvancedDraft((prev) => ({ ...prev, minSpindleRpm: e.target.value }))
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="adv-min-power" className="text-[11px] text-muted-foreground">
                        Minimum Spindle Power (kW)
                      </Label>
                      <Input
                        id="adv-min-power"
                        inputMode="decimal"
                        className="h-8 text-xs"
                        placeholder="e.g. 15"
                        value={advancedDraft.minSpindlePowerKw}
                        onChange={(e) =>
                          setAdvancedDraft((prev) => ({
                            ...prev,
                            minSpindlePowerKw: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="adv-spindle-taper" className="text-[11px] text-muted-foreground">
                        Spindle Taper
                      </Label>
                      <Select
                        value={advancedDraft.spindleTaper}
                        onValueChange={(value) =>
                          setAdvancedDraft((prev) => ({
                            ...prev,
                            spindleTaper: value as MachineSpindleTaper | "ANY",
                          }))
                        }
                      >
                        <SelectTrigger
                          id="adv-spindle-taper"
                          aria-label="Spindle Taper"
                          className="h-8 text-xs"
                        >
                          <SelectValue placeholder="Any taper" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ANY">Any spindle taper</SelectItem>
                          {MACHINE_SPINDLE_TAPER_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="adv-controller-brand" className="text-[11px] text-muted-foreground">
                        Controller Brand
                      </Label>
                      <Select
                        value={advancedDraft.controllerBrand}
                        onValueChange={(value) =>
                          setAdvancedDraft((prev) => ({
                            ...prev,
                            controllerBrand: value as MachineControllerBrand | "ANY",
                          }))
                        }
                      >
                        <SelectTrigger
                          id="adv-controller-brand"
                          aria-label="Controller Brand"
                          className="h-8 text-xs"
                        >
                          <SelectValue placeholder="Any controller" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ANY">Any controller brand</SelectItem>
                          {MACHINE_CONTROLLER_BRAND_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}
              </div>

              {/* Group 4 — Coolant and Technology */}
              <div className="rounded border bg-background">
                <button
                  type="button"
                  aria-expanded={expandedGroups.coolant}
                  onClick={() => toggleGroup("coolant")}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-medium hover:bg-muted/40"
                >
                  <span>Coolant and Technology</span>
                  {expandedGroups.coolant ? (
                    <ChevronDown className="size-3.5 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="size-3.5 text-muted-foreground" />
                  )}
                </button>
                {expandedGroups.coolant && (
                  <div className="grid gap-2.5 border-t p-3 text-xs sm:grid-cols-2">
                    {MACHINE_COOLANT_OPTIONS.map((opt) => {
                      const checked = advancedDraft.requiredCoolantTypes.includes(opt.value);
                      return (
                        <label key={opt.value} className="flex cursor-pointer items-center gap-2">
                          <Checkbox
                            id={`adv-coolant-${opt.value}`}
                            checked={checked}
                            onCheckedChange={(val) => toggleDraftCoolant(opt.value, val === true)}
                          />
                          <span>{opt.label}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Group 5 — Material Compatibility (ISO 513 Workpiece Material) */}
              <div className="rounded border bg-background">
                <button
                  type="button"
                  aria-expanded={expandedGroups.material}
                  onClick={() => toggleGroup("material")}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-medium hover:bg-muted/40"
                >
                  <span>Material Compatibility</span>
                  {expandedGroups.material ? (
                    <ChevronDown className="size-3.5 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="size-3.5 text-muted-foreground" />
                  )}
                </button>
                {expandedGroups.material && (
                  <div className="space-y-3 border-t p-3 text-xs">
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor="adv-material-group" className="text-[11px] text-muted-foreground">
                          Workpiece Material (ISO 513)
                        </Label>
                        <Select
                          value={advancedDraft.materialGroup}
                          onValueChange={(value) =>
                            setAdvancedDraft((prev) => ({
                              ...prev,
                              materialGroup: value as Iso513MaterialGroup | "ANY",
                            }))
                          }
                        >
                          <SelectTrigger
                            id="adv-material-group"
                            aria-label="Workpiece Material (ISO 513)"
                            className="h-8 text-xs"
                          >
                            <SelectValue placeholder="Any material" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ANY">Any material (no ISO 513 filter)</SelectItem>
                            {ISO_513_MATERIAL_GROUPS.map((group) => (
                              <SelectItem key={group.code} value={group.code}>
                                {group.code} — {group.description} ({group.examples.slice(0, 4).join(", ")})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor="adv-material-mode" className="text-[11px] text-muted-foreground">
                          Material Compatibility Mode
                        </Label>
                        <Select
                          value={advancedDraft.materialMatchMode}
                          onValueChange={(value) =>
                            setAdvancedDraft((prev) => ({
                              ...prev,
                              materialMatchMode: value as "FILTER" | "ANNOTATE",
                            }))
                          }
                        >
                          <SelectTrigger
                            id="adv-material-mode"
                            aria-label="Material Compatibility Mode"
                            className="h-8 text-xs"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="FILTER">
                              FILTER — Show machines matching material preferences
                            </SelectItem>
                            <SelectItem value="ANNOTATE">
                              ANNOTATE — Show all hard-eligible machines with compatibility status
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {advancedDraft.materialGroup !== "ANY" && (
                      <div className="rounded bg-muted/40 px-2.5 py-2 text-[11px] text-muted-foreground">
                        {(() => {
                          const selectedMat = ISO_513_MATERIAL_GROUPS.find(
                            (g) => g.code === advancedDraft.materialGroup,
                          );
                          return selectedMat ? (
                            <p className="font-medium text-foreground">
                              {selectedMat.label} · Typical alloys: {selectedMat.examples.join(", ")}
                            </p>
                          ) : null;
                        })()}
                        <p className="mt-0.5">
                          Preference-based filtering only — not guaranteed machining capability. Missing machine specifications are flagged separately as unknown and never assumed compatible. Hard safety, travel, weight, axis, coolant, and BREAKDOWN restrictions always apply.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Group 6 — Availability & Preference Behavior */}
              <div className="rounded border bg-background">
                <button
                  type="button"
                  aria-expanded={expandedGroups.availability}
                  onClick={() => toggleGroup("availability")}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-medium hover:bg-muted/40"
                >
                  <span>Availability</span>
                  {expandedGroups.availability ? (
                    <ChevronDown className="size-3.5 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="size-3.5 text-muted-foreground" />
                  )}
                </button>
                {expandedGroups.availability && (
                  <div className="space-y-3 border-t p-3 text-xs">
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {MACHINE_OPERATIONAL_STATUS_OPTIONS.map((opt) => (
                        <label key={opt.value} className="flex cursor-pointer items-center gap-2">
                          <Checkbox
                            id={`adv-status-${opt.value}`}
                            checked={advancedDraft.operationalStatuses.includes(opt.value)}
                            onCheckedChange={(val) => toggleDraftStatus(opt.value, val === true)}
                          />
                          <span>
                            {opt.label} machines
                            {opt.value === "BREAKDOWN" ? " (visibility only — blocked)" : ""}
                          </span>
                        </label>
                      ))}

                      <label className="flex cursor-not-allowed items-center gap-2 text-muted-foreground opacity-70">
                        <Checkbox id="adv-status-ARCHIVED" checked={false} disabled />
                        <span>Archived machines (blocked)</span>
                      </label>
                    </div>

                    <div className="space-y-1 border-t pt-2.5">
                      <Label htmlFor="adv-pref-mode" className="text-[11px] text-muted-foreground">
                        Preference Filter Behavior
                      </Label>
                      <Select
                        value={advancedDraft.preferenceMatchMode}
                        onValueChange={(value) =>
                          setAdvancedDraft((prev) => ({
                            ...prev,
                            preferenceMatchMode: value as "FILTER" | "ANNOTATE",
                          }))
                        }
                      >
                        <SelectTrigger
                          id="adv-pref-mode"
                          aria-label="Preference Filter Behavior"
                          className="h-8 text-xs"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="FILTER">
                            Narrow results to matching preferences (Backend SQL)
                          </SelectItem>
                          <SelectItem value="ANNOTATE">
                            Keep all eligible machines &amp; flag preference mismatches
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs"
                  onClick={handleClearAllFilters}
                >
                  Clear All Filters
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={handleClearAdvancedFilters}
                >
                  Clear Advanced Filters
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={handleApplyAdvancedFilters}
                >
                  Apply Filters
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Active Removable Filter Chips */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Active machine filters">
          {activeChips.map((chip) => (
            <Badge
              key={chip.key}
              variant="secondary"
              className="gap-1 pr-1 text-[11px] font-normal"
            >
              <span>{chip.label}</span>
              <button
                type="button"
                aria-label={`Remove filter ${chip.label}`}
                onClick={() => handleRemoveChip(chip.key)}
                className="rounded-sm p-0.5 hover:bg-muted-foreground/20"
              >
                <X className="size-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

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
          {envelope.materialGroup && (
            <span className="text-foreground">
              · Material Filter:{" "}
              <strong>{envelope.materialGroup}</strong> ({envelope.materialMatchMode ?? "FILTER"} —
              preference only, not guaranteed machining capability)
            </span>
          )}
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

      {/* Backend-Computed Result Counts Bar */}
      {pagination && (
        <div
          className="tabular flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background px-3 py-1.5 text-[11px] text-muted-foreground"
          data-testid="machine-eligibility-counts"
        >
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Total Matching:{" "}
              <strong className="text-foreground">
                {counts?.totalMatching ?? pagination.totalItems}
              </strong>
            </span>
            {counts && (
              <>
                <span>
                  Eligible: <strong className="text-success">{counts.eligibleCount}</strong>
                </span>
                <span>
                  Ineligible:{" "}
                  <strong className="text-destructive">{counts.ineligibleCount}</strong>
                </span>
                <span>
                  Maintenance:{" "}
                  <strong className="text-warning">{counts.maintenanceCount}</strong>
                </span>
              </>
            )}
            {materialCounts && (
              <>
                <span>
                  Material Match:{" "}
                  <strong className="text-success">{materialCounts.matchCount}</strong>
                </span>
                <span>
                  Partial:{" "}
                  <strong className="text-warning">{materialCounts.partialMatchCount}</strong>
                </span>
                <span>
                  Mismatch:{" "}
                  <strong className="text-destructive">{materialCounts.mismatchCount}</strong>
                </span>
                <span>
                  Insufficient Specs:{" "}
                  <strong className="text-foreground">
                    {materialCounts.insufficientSpecsCount}
                  </strong>
                </span>
              </>
            )}
          </div>
          <span>
            Showing {items.length === 0 ? 0 : (pagination.page - 1) * PICKER_PAGE_SIZE + 1}–
            {(pagination.page - 1) * PICKER_PAGE_SIZE + items.length} of {pagination.totalItems} ·
            Page {pagination.page} of {pagination.totalPages}
          </span>
        </div>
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
            hasAnyActiveFilters ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleClearAllFilters}
              >
                Reset eligibility filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          <div
            className={cn(
              layout === "workspace" ? "grid gap-3 2xl:grid-cols-2" : "space-y-2",
            )}
          >
            {items.map((machine) => {
              const isSelected = machine.machineId === selectedMachineId;
              const isSelectable =
                machine.eligible && machine.operationalStatus !== "BREAKDOWN";
              const isPrefMismatch =
                machine.eligible && machine.matchesPreferences === false;
              const hasWarnings =
                machine.warnings.length > 0 || machine.requiresMaintenanceAcknowledgement;
              const identityMeta = [
                [machine.manufacturer, machine.model].filter(Boolean).join(" "),
                machine.shopFloorBay,
              ]
                .filter(Boolean)
                .join(" · ");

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

                        {!machine.eligible ? (
                          <Badge
                            variant="outline"
                            className="gap-1 border-destructive/50 bg-destructive/10 text-[10px] text-destructive"
                          >
                            <AlertTriangle className="size-2.5" />
                            Ineligible
                          </Badge>
                        ) : isPrefMismatch ? (
                          <Badge
                            variant="outline"
                            className="gap-1 border-warning/50 bg-warning/10 text-[10px] text-warning"
                          >
                            <Info className="size-2.5" />
                            Eligible · Pref Mismatch
                          </Badge>
                        ) : hasWarnings ? (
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
                        )}

                        {machine.rotatedOrientationMatched && (
                          <Badge variant="outline" className="gap-1 text-[10px]">
                            <RotateCw className="size-2.5" />
                            90° XY Rotation Fit
                          </Badge>
                        )}

                        {machine.materialMatchStatus && (
                          <Badge
                            variant="outline"
                            className={cn(
                              "gap-1 text-[10px]",
                              MATERIAL_STATUS_META[machine.materialMatchStatus].badgeClass,
                            )}
                          >
                            {MATERIAL_STATUS_META[machine.materialMatchStatus].label}
                          </Badge>
                        )}
                      </div>

                      {identityMeta && (
                        <p className="text-[11px] text-muted-foreground">{identityMeta}</p>
                      )}

                      {/* Machine Technical Specifications */}
                      <div
                        className={cn(
                          "tabular text-[11px] text-muted-foreground",
                          layout === "workspace"
                            ? "grid gap-x-4 gap-y-1 pt-1 sm:grid-cols-2 lg:grid-cols-3"
                            : "flex flex-wrap gap-x-3 gap-y-0.5",
                        )}
                      >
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
                          {machine.spindleTaper
                            ? ` · ${TAPER_LABELS[machine.spindleTaper] ?? machine.spindleTaper}`
                            : ""}
                        </span>
                        <span>ATC: {machine.atcCapacity ?? "—"} tools</span>
                        {machine.coolantTypes.length > 0 && (
                          <span>Coolant: {machine.coolantTypes.join(", ")}</span>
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
                        {isSelected ? "Selected" : isSelectable ? "Select" : "Ineligible"}
                      </Button>
                    </div>
                  </div>

                  {/* Hard Eligibility Failure Reasons */}
                  {machine.failedReasons.length > 0 && (
                    <ul className="mt-2 space-y-0.5 rounded bg-destructive/10 px-2.5 py-1.5 text-[11px] text-destructive">
                      {machine.failedReasons.map((reason, idx) => (
                        <li key={idx}>• {reason}</li>
                      ))}
                    </ul>
                  )}

                  {/* Preference Mismatch Notice (technically eligible) */}
                  {machine.preferenceMismatches && machine.preferenceMismatches.length > 0 && (
                    <ul className="mt-2 space-y-0.5 rounded border border-warning/30 bg-muted/40 px-2.5 py-1.5 text-[11px] text-muted-foreground">
                      <li className="font-medium text-warning">
                        Preference mismatch (still satisfies hard eligibility checks):
                      </li>
                      {machine.preferenceMismatches.map((mismatch, idx) => (
                        <li key={idx}>• {mismatch}</li>
                      ))}
                    </ul>
                  )}

                  {/* ISO 513 Material Compatibility Reasons */}
                  {machine.materialMatchStatus &&
                    ((machine.materialMatchedReasons?.length ?? 0) > 0 ||
                      (machine.materialMismatchedReasons?.length ?? 0) > 0 ||
                      (machine.materialMissingSpecs?.length ?? 0) > 0) && (
                      <div className="mt-2 space-y-1 rounded border bg-muted/30 px-2.5 py-1.5 text-[11px]">
                        {(machine.materialMatchedReasons?.length ?? 0) > 0 && (
                          <ul className="space-y-0.5 text-success">
                            {machine.materialMatchedReasons!.map((reason, idx) => (
                              <li key={`mat-ok-${idx}`}>• {reason}</li>
                            ))}
                          </ul>
                        )}
                        {(machine.materialMismatchedReasons?.length ?? 0) > 0 && (
                          <ul className="space-y-0.5 text-destructive">
                            {machine.materialMismatchedReasons!.map((reason, idx) => (
                              <li key={`mat-mis-${idx}`}>• {reason}</li>
                            ))}
                          </ul>
                        )}
                        {(machine.materialMissingSpecs?.length ?? 0) > 0 && (
                          <ul className="space-y-0.5 text-muted-foreground">
                            {machine.materialMissingSpecs!.map((spec, idx) => (
                              <li key={`mat-unk-${idx}`}>• {spec}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}

                  {/* Explicit Backend Warnings */}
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
                </div>
              );
            })}
          </div>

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
                    setQuick((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))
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
                  onClick={() => setQuick((prev) => ({ ...prev, page: prev.page + 1 }))}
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
