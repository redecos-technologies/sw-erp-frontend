import {
  MACHINE_AXES_LABELS,
  MACHINE_CONTROLLER_BRAND_LABELS,
  MACHINE_COOLANT_LABELS,
  MACHINE_OPERATIONAL_STATUS_LABELS,
  MACHINE_SPINDLE_TAPER_LABELS,
  MACHINE_SUBTYPE_LABELS,
} from "@/components/machines/machine-options";
import { isDecimalMatching } from "@/components/planning/operation-form-utils";
import { ISO_513_MATERIAL_GROUPS, type Iso513MaterialGroup } from "@/config/planner-reference";
import type {
  MachineAxesConfiguration,
  MachineControllerBrand,
  MachineCoolantType,
  MachineOperationalStatus,
  MachineSpindleTaper,
  MachineSubType,
} from "@/types/api";
import type { EligibleMachinesRequest } from "@/types/production-plans";

export const PICKER_PAGE_SIZE = 10;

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

export interface AdvancedMachineFiltersState {
  manufacturer: string;
  model: string;
  shopFloorBay: string;
  minXTravelMm: string;
  minYTravelMm: string;
  minZTravelMm: string;
  minTableLengthMm: string;
  minTableWidthMm: string;
  minMaxWorkpieceWeightKg: string;
  minSpindleRpm: string;
  minSpindlePowerKw: string;
  spindleTaper: MachineSpindleTaper | "ANY";
  controllerBrand: MachineControllerBrand | "ANY";
  requiredCoolantTypes: MachineCoolantType[];
  operationalStatuses: MachineOperationalStatus[];
  preferenceMatchMode: "FILTER" | "ANNOTATE";
  materialGroup: Iso513MaterialGroup | "ANY";
  materialMatchMode: "FILTER" | "ANNOTATE";
}

export const DEFAULT_QUICK_CRITERIA: MachineEligibilityCriteriaState = {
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

export const DEFAULT_ADVANCED_FILTERS: AdvancedMachineFiltersState = {
  manufacturer: "",
  model: "",
  shopFloorBay: "",
  minXTravelMm: "",
  minYTravelMm: "",
  minZTravelMm: "",
  minTableLengthMm: "",
  minTableWidthMm: "",
  minMaxWorkpieceWeightKg: "",
  minSpindleRpm: "",
  minSpindlePowerKw: "",
  spindleTaper: "ANY",
  controllerBrand: "ANY",
  requiredCoolantTypes: [],
  operationalStatuses: ["ACTIVE", "MAINTENANCE"],
  preferenceMatchMode: "FILTER",
  materialGroup: "ANY",
  materialMatchMode: "FILTER",
};

export function parseBoundedNumber(
  raw: string,
  min: number,
  max: number,
  integerOnly = false,
): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (integerOnly && !/^\d+$/.test(trimmed)) return null;
  if (!integerOnly && !/^\d+(?:\.\d{1,2})?$/.test(trimmed)) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}

function statusesEqual(
  a: readonly MachineOperationalStatus[],
  b: readonly MachineOperationalStatus[],
): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  return b.every((item) => setA.has(item));
}

export function buildActiveFilterChips(params: {
  quick: MachineEligibilityCriteriaState;
  advanced: AdvancedMachineFiltersState;
  savedFilterSetName?: string | undefined;
}): Array<{ key: string; label: string; isAdvanced: boolean }> {
  const { quick, advanced, savedFilterSetName } = params;
  const chips: Array<{ key: string; label: string; isAdvanced: boolean }> = [];

  if (quick.search.trim()) {
    chips.push({ key: "search", label: `Search: ${quick.search.trim()}`, isAdvanced: false });
  }
  if (quick.filterSetId) {
    chips.push({
      key: "filterSetId",
      label: `Filter Set: ${savedFilterSetName ?? "Active"}`,
      isAdvanced: false,
    });
  }
  if (quick.preferredSubtype !== "ANY") {
    chips.push({
      key: "preferredSubtype",
      label: MACHINE_SUBTYPE_LABELS[quick.preferredSubtype] ?? quick.preferredSubtype,
      isAdvanced: false,
    });
  }
  if (quick.requiredAxes !== "ANY") {
    chips.push({
      key: "requiredAxes",
      label: MACHINE_AXES_LABELS[quick.requiredAxes] ?? quick.requiredAxes,
      isAdvanced: false,
    });
  }
  if (quick.requiresTsc) {
    chips.push({ key: "requiresTsc", label: "TSC Required", isAdvanced: false });
  }
  if (quick.minToolsRequired.trim()) {
    chips.push({
      key: "minToolsRequired",
      label: `Min ${quick.minToolsRequired.trim()} ATC Tools`,
      isAdvanced: false,
    });
  }
  if (!quick.allow90DegXyRotation) {
    chips.push({ key: "allow90DegXyRotation", label: "No 90° XY Rotation", isAdvanced: false });
  }
  if (!quick.includeMaintenance) {
    chips.push({ key: "includeMaintenance", label: "Exclude Maintenance", isAdvanced: false });
  }

  // Advanced specification chips
  if (advanced.manufacturer.trim()) {
    chips.push({
      key: "manufacturer",
      label: `Mfr: ${advanced.manufacturer.trim()}`,
      isAdvanced: true,
    });
  }
  if (advanced.model.trim()) {
    chips.push({ key: "model", label: `Model: ${advanced.model.trim()}`, isAdvanced: true });
  }
  if (advanced.shopFloorBay.trim()) {
    chips.push({
      key: "shopFloorBay",
      label: `Bay: ${advanced.shopFloorBay.trim()}`,
      isAdvanced: true,
    });
  }
  if (advanced.minXTravelMm.trim()) {
    chips.push({
      key: "minXTravelMm",
      label: `Min X ${advanced.minXTravelMm.trim()} mm`,
      isAdvanced: true,
    });
  }
  if (advanced.minYTravelMm.trim()) {
    chips.push({
      key: "minYTravelMm",
      label: `Min Y ${advanced.minYTravelMm.trim()} mm`,
      isAdvanced: true,
    });
  }
  if (advanced.minZTravelMm.trim()) {
    chips.push({
      key: "minZTravelMm",
      label: `Min Z ${advanced.minZTravelMm.trim()} mm`,
      isAdvanced: true,
    });
  }
  if (advanced.minTableLengthMm.trim()) {
    chips.push({
      key: "minTableLengthMm",
      label: `Table L ≥ ${advanced.minTableLengthMm.trim()} mm`,
      isAdvanced: true,
    });
  }
  if (advanced.minTableWidthMm.trim()) {
    chips.push({
      key: "minTableWidthMm",
      label: `Table W ≥ ${advanced.minTableWidthMm.trim()} mm`,
      isAdvanced: true,
    });
  }
  if (advanced.minMaxWorkpieceWeightKg.trim()) {
    chips.push({
      key: "minMaxWorkpieceWeightKg",
      label: `Max Wt ≥ ${advanced.minMaxWorkpieceWeightKg.trim()} kg`,
      isAdvanced: true,
    });
  }
  if (advanced.minSpindleRpm.trim()) {
    const num = Number(advanced.minSpindleRpm.trim());
    const formatted = Number.isFinite(num) ? num.toLocaleString("en-US") : advanced.minSpindleRpm;
    chips.push({
      key: "minSpindleRpm",
      label: `Min ${formatted} RPM`,
      isAdvanced: true,
    });
  }
  if (advanced.minSpindlePowerKw.trim()) {
    chips.push({
      key: "minSpindlePowerKw",
      label: `Min ${advanced.minSpindlePowerKw.trim()} kW`,
      isAdvanced: true,
    });
  }
  if (advanced.spindleTaper !== "ANY") {
    chips.push({
      key: "spindleTaper",
      label: MACHINE_SPINDLE_TAPER_LABELS[advanced.spindleTaper] ?? advanced.spindleTaper,
      isAdvanced: true,
    });
  }
  if (advanced.controllerBrand !== "ANY") {
    chips.push({
      key: "controllerBrand",
      label: MACHINE_CONTROLLER_BRAND_LABELS[advanced.controllerBrand] ?? advanced.controllerBrand,
      isAdvanced: true,
    });
  }
  for (const coolant of advanced.requiredCoolantTypes) {
    if (coolant === "THROUGH_SPINDLE_TSC" && quick.requiresTsc) continue;
    chips.push({
      key: `coolant:${coolant}`,
      label: MACHINE_COOLANT_LABELS[coolant] ?? coolant,
      isAdvanced: true,
    });
  }
  if (!statusesEqual(advanced.operationalStatuses, DEFAULT_ADVANCED_FILTERS.operationalStatuses)) {
    const names = advanced.operationalStatuses
      .map((s) => MACHINE_OPERATIONAL_STATUS_LABELS[s] ?? s)
      .join(" + ");
    chips.push({
      key: "operationalStatuses",
      label: `Status: ${names || "None"}`,
      isAdvanced: true,
    });
  }
  if (advanced.preferenceMatchMode === "ANNOTATE") {
    chips.push({
      key: "preferenceMatchMode",
      label: "Highlight Pref. Mismatches",
      isAdvanced: true,
    });
  }
  if (advanced.materialGroup !== "ANY") {
    const matInfo = ISO_513_MATERIAL_GROUPS.find((g) => g.code === advanced.materialGroup);
    chips.push({
      key: "materialGroup",
      label: `Material: ${matInfo ? matInfo.label : advanced.materialGroup}`,
      isAdvanced: true,
    });
    if (advanced.materialMatchMode === "ANNOTATE") {
      chips.push({
        key: "materialMatchMode",
        label: "Material Mode: Annotate All Eligible",
        isAdvanced: true,
      });
    }
  }

  return chips;
}

export function countActiveAdvancedFilters(advanced: AdvancedMachineFiltersState): number {
  let count = 0;
  if (advanced.manufacturer.trim()) count += 1;
  if (advanced.model.trim()) count += 1;
  if (advanced.shopFloorBay.trim()) count += 1;
  if (advanced.minXTravelMm.trim()) count += 1;
  if (advanced.minYTravelMm.trim()) count += 1;
  if (advanced.minZTravelMm.trim()) count += 1;
  if (advanced.minTableLengthMm.trim()) count += 1;
  if (advanced.minTableWidthMm.trim()) count += 1;
  if (advanced.minMaxWorkpieceWeightKg.trim()) count += 1;
  if (advanced.minSpindleRpm.trim()) count += 1;
  if (advanced.minSpindlePowerKw.trim()) count += 1;
  if (advanced.spindleTaper !== "ANY") count += 1;
  if (advanced.controllerBrand !== "ANY") count += 1;
  if (advanced.requiredCoolantTypes.length > 0) count += advanced.requiredCoolantTypes.length;
  if (!statusesEqual(advanced.operationalStatuses, DEFAULT_ADVANCED_FILTERS.operationalStatuses)) {
    count += 1;
  }
  if (advanced.preferenceMatchMode !== "FILTER") count += 1;
  if (advanced.materialGroup !== "ANY") count += 1;
  if (advanced.materialGroup !== "ANY" && advanced.materialMatchMode !== "FILTER") count += 1;
  return count;
}

export function buildEligibleMachinesRequest(params: {
  operationId?: string | undefined;
  quick: MachineEligibilityCriteriaState;
  debouncedSearch: string;
  advanced: AdvancedMachineFiltersState;
  workpieceLengthMm: string;
  workpieceWidthMm: string;
  workpieceHeightMm: string;
  workpieceWeightKg: string;
}): EligibleMachinesRequest {
  const {
    operationId,
    quick,
    debouncedSearch,
    advanced,
    workpieceLengthMm,
    workpieceWidthMm,
    workpieceHeightMm,
    workpieceWeightKg,
  } = params;

  const clearanceX = parseBoundedNumber(quick.clearanceXMm, 0, 1000) ?? 50;
  const clearanceY = parseBoundedNumber(quick.clearanceYMm, 0, 1000) ?? 50;
  const clearanceZ = parseBoundedNumber(quick.clearanceZMm, 0, 1000) ?? 100;
  const minTools = parseBoundedNumber(quick.minToolsRequired, 1, 500, true);

  const minXTravel = parseBoundedNumber(advanced.minXTravelMm, 1, 50000, true);
  const minYTravel = parseBoundedNumber(advanced.minYTravelMm, 1, 50000, true);
  const minZTravel = parseBoundedNumber(advanced.minZTravelMm, 1, 50000, true);
  const minTableL = parseBoundedNumber(advanced.minTableLengthMm, 1, 50000, true);
  const minTableW = parseBoundedNumber(advanced.minTableWidthMm, 1, 50000, true);
  const minWeight = parseBoundedNumber(advanced.minMaxWorkpieceWeightKg, 1, 500000, true);
  const minRpm = parseBoundedNumber(advanced.minSpindleRpm, 1, 200000, true);
  const minPower = parseBoundedNumber(advanced.minSpindlePowerKw, 0.01, 1000, false);

  const mergedCoolants = Array.from(
    new Set<MachineCoolantType>([
      ...advanced.requiredCoolantTypes,
      ...(quick.requiresTsc ? (["THROUGH_SPINDLE_TSC"] as const) : []),
    ]),
  );

  const hasCustomStatuses = !statusesEqual(
    advanced.operationalStatuses,
    DEFAULT_ADVANCED_FILTERS.operationalStatuses,
  );

  return {
    ...(operationId ? { operationId } : {}),
    page: quick.page,
    limit: PICKER_PAGE_SIZE,
    ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
    ...(quick.filterSetId ? { filterSetId: quick.filterSetId } : {}),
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
    allow90DegXyRotation: quick.allow90DegXyRotation,
    ...(quick.requiredAxes !== "ANY" ? { requiredAxes: quick.requiredAxes } : {}),
    preferredSubtype: quick.preferredSubtype,
    requiresTsc: quick.requiresTsc,
    ...(minTools !== null ? { minToolsRequired: minTools } : {}),
    includeMaintenance: quick.includeMaintenance,
    ...(advanced.manufacturer.trim() ? { manufacturer: advanced.manufacturer.trim() } : {}),
    ...(advanced.model.trim() ? { model: advanced.model.trim() } : {}),
    ...(advanced.shopFloorBay.trim() ? { shopFloorBay: advanced.shopFloorBay.trim() } : {}),
    ...(minXTravel !== null ? { minXTravelMm: minXTravel } : {}),
    ...(minYTravel !== null ? { minYTravelMm: minYTravel } : {}),
    ...(minZTravel !== null ? { minZTravelMm: minZTravel } : {}),
    ...(minTableL !== null ? { minTableLengthMm: minTableL } : {}),
    ...(minTableW !== null ? { minTableWidthMm: minTableW } : {}),
    ...(minWeight !== null ? { minMaxWorkpieceWeightKg: minWeight } : {}),
    ...(minRpm !== null ? { minSpindleRpm: minRpm } : {}),
    ...(minPower !== null ? { minSpindlePowerKw: minPower } : {}),
    ...(advanced.spindleTaper !== "ANY" ? { spindleTaper: advanced.spindleTaper } : {}),
    ...(advanced.controllerBrand !== "ANY" ? { controllerBrand: advanced.controllerBrand } : {}),
    ...(mergedCoolants.length > 0 ? { requiredCoolantTypes: mergedCoolants } : {}),
    ...(hasCustomStatuses && advanced.operationalStatuses.length > 0
      ? { operationalStatuses: advanced.operationalStatuses }
      : {}),
    ...(advanced.preferenceMatchMode !== "FILTER"
      ? { preferenceMatchMode: advanced.preferenceMatchMode }
      : {}),
    ...(advanced.materialGroup !== "ANY"
      ? {
          materialGroup: advanced.materialGroup,
          materialMatchMode: advanced.materialMatchMode,
        }
      : {}),
  };
}
