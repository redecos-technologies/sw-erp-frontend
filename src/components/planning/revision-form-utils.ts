import {
  compareUomQuantities,
  formatUomQuantity,
  isIntegerUom,
  isValidQuantityForUom,
  parseScaledQuantity,
} from "@/lib/quantity-precision";
import type { WorkOrderUnitOfMeasure } from "@/types/api";
import type {
  CreatePlanRevisionRequest,
  CreateProductionPlanRequest,
  PlanRevisionDetailDto,
  StockForm,
  UpdatePlanRevisionRequest,
} from "@/types/production-plans";

export const STOCK_FORM_OPTIONS: ReadonlyArray<{ value: StockForm; label: string }> = [
  { value: "BAR", label: "Bar" },
  { value: "PLATE", label: "Plate" },
  { value: "BLOCK", label: "Block" },
  { value: "BILLET", label: "Billet" },
  { value: "FORGING", label: "Forging" },
  { value: "CASTING", label: "Casting" },
  { value: "OTHER", label: "Other" },
];

export const UNSPECIFIED_STOCK_FORM = "__UNSPECIFIED__";

export interface RevisionFormValues {
  plannedQuantity: string;
  quantityIncreaseReason: string;
  stockForm: StockForm | "";
  stockLengthMm: string;
  stockWidthMm: string;
  stockHeightMm: string;
  stockWeightKg: string;
  stockNotes: string;
  changeReason: string;
  notes: string;
}

export type RevisionFormFieldErrors = Partial<Record<keyof RevisionFormValues, string>>;

function isPositiveFixedDecimal(raw: string, maxIntDigits: number, maxFracDigits: number): boolean {
  const trimmed = raw.trim();
  const pattern = new RegExp(`^\\d{1,${maxIntDigits}}(?:\\.\\d{1,${maxFracDigits}})?$`);
  if (!pattern.test(trimmed)) return false;
  return !/^0+(?:\.0+)?$/.test(trimmed);
}

function normalizeOptionalStringInput(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed === "" ? null : trimmed;
}

export function buildInitialRevisionFormForPart(
  requiredQuantity: string,
  unitOfMeasure: WorkOrderUnitOfMeasure,
): RevisionFormValues {
  return {
    plannedQuantity: formatUomQuantity(requiredQuantity, unitOfMeasure) ?? requiredQuantity,
    quantityIncreaseReason: "",
    stockForm: "",
    stockLengthMm: "",
    stockWidthMm: "",
    stockHeightMm: "",
    stockWeightKg: "",
    stockNotes: "",
    changeReason: "",
    notes: "",
  };
}

export function buildFormValuesFromRevision(
  revision: PlanRevisionDetailDto,
  unitOfMeasure: WorkOrderUnitOfMeasure,
): RevisionFormValues {
  return {
    plannedQuantity:
      formatUomQuantity(revision.plannedQuantity, unitOfMeasure) ?? revision.plannedQuantity,
    quantityIncreaseReason: revision.quantityIncreaseReason ?? "",
    stockForm: revision.stockForm ?? "",
    stockLengthMm: revision.stockLengthMm ?? "",
    stockWidthMm: revision.stockWidthMm ?? "",
    stockHeightMm: revision.stockHeightMm ?? "",
    stockWeightKg: revision.stockWeightKg ?? "",
    stockNotes: revision.stockNotes ?? "",
    changeReason: revision.changeReason ?? "",
    notes: revision.notes ?? "",
  };
}

export function isQuantityAboveRequired(plannedQuantity: string, requiredQuantity: string): boolean {
  const cmp = compareUomQuantities(plannedQuantity, requiredQuantity);
  return cmp === 1;
}

export function validateRevisionForm(params: {
  values: RevisionFormValues;
  requiredQuantity: string;
  committedBatchQuantity?: string | null | undefined;
  unitOfMeasure: WorkOrderUnitOfMeasure;
  requireChangeReason?: boolean | undefined;
}): RevisionFormFieldErrors {
  const { values, requiredQuantity, committedBatchQuantity, unitOfMeasure, requireChangeReason } =
    params;
  const errors: RevisionFormFieldErrors = {};

  const qtyTrimmed = values.plannedQuantity.trim();
  if (!qtyTrimmed) {
    errors.plannedQuantity = "Planned quantity is required.";
  } else if (!isValidQuantityForUom(qtyTrimmed, unitOfMeasure)) {
    errors.plannedQuantity = isIntegerUom(unitOfMeasure)
      ? `${unitOfMeasure} requires a positive whole number without decimals.`
      : `${unitOfMeasure} must be greater than zero with at most 3 decimal places.`;
  } else {
    const cmpRequired = compareUomQuantities(qtyTrimmed, requiredQuantity);
    const reqDisplay = formatUomQuantity(requiredQuantity, unitOfMeasure) ?? requiredQuantity;
    if (cmpRequired === -1) {
      errors.plannedQuantity = `Planned quantity cannot be lower than required quantity (${reqDisplay} ${unitOfMeasure}).`;
    } else if (committedBatchQuantity) {
      const committedScaled = parseScaledQuantity(committedBatchQuantity);
      if (committedScaled !== null && committedScaled > 0n) {
        const cmpCommitted = compareUomQuantities(qtyTrimmed, committedBatchQuantity);
        if (cmpCommitted === -1) {
          const committedDisplay =
            formatUomQuantity(committedBatchQuantity, unitOfMeasure) ?? committedBatchQuantity;
          errors.plannedQuantity = `Planned quantity cannot be lower than committed batch quantity (${committedDisplay} ${unitOfMeasure}).`;
        }
      }
    }

    if (cmpRequired === 1 && values.quantityIncreaseReason.trim().length < 3) {
      errors.quantityIncreaseReason =
        "Provide a reason (minimum 3 characters) when planned quantity exceeds required quantity.";
    }
  }

  if (values.quantityIncreaseReason.trim().length > 1000) {
    errors.quantityIncreaseReason = "Quantity increase reason must be at most 1000 characters.";
  }

  if (values.stockLengthMm.trim() && !isPositiveFixedDecimal(values.stockLengthMm, 8, 2)) {
    errors.stockLengthMm = "Length must be greater than zero with up to 2 decimal places.";
  }
  if (values.stockWidthMm.trim() && !isPositiveFixedDecimal(values.stockWidthMm, 8, 2)) {
    errors.stockWidthMm = "Width must be greater than zero with up to 2 decimal places.";
  }
  if (values.stockHeightMm.trim() && !isPositiveFixedDecimal(values.stockHeightMm, 8, 2)) {
    errors.stockHeightMm = "Height must be greater than zero with up to 2 decimal places.";
  }
  if (values.stockWeightKg.trim() && !isPositiveFixedDecimal(values.stockWeightKg, 7, 3)) {
    errors.stockWeightKg = "Weight must be greater than zero with up to 3 decimal places.";
  }

  if (values.stockNotes.trim().length > 2000) {
    errors.stockNotes = "Stock notes must be at most 2000 characters.";
  }

  if (requireChangeReason && values.changeReason.trim().length < 3) {
    errors.changeReason = "Change reason must be at least 3 characters.";
  } else if (values.changeReason.trim().length > 1000) {
    errors.changeReason = "Change reason must be at most 1000 characters.";
  }

  if (values.notes.trim().length > 2000) {
    errors.notes = "Revision notes must be at most 2000 characters.";
  }

  return errors;
}

export function buildCreatePlanPayload(
  workOrderPartId: string,
  values: RevisionFormValues,
  requiredQuantity: string,
  unitOfMeasure: WorkOrderUnitOfMeasure,
): CreateProductionPlanRequest {
  const normalizedQty =
    formatUomQuantity(values.plannedQuantity.trim(), unitOfMeasure) ?? values.plannedQuantity.trim();
  const isIncrease = isQuantityAboveRequired(normalizedQty, requiredQuantity);

  return {
    workOrderPartId,
    plannedQuantity: normalizedQty,
    quantityIncreaseReason: isIncrease
      ? normalizeOptionalStringInput(values.quantityIncreaseReason)
      : normalizeOptionalStringInput(values.quantityIncreaseReason),
    stockForm: values.stockForm === "" ? null : values.stockForm,
    stockLengthMm: normalizeOptionalStringInput(values.stockLengthMm),
    stockWidthMm: normalizeOptionalStringInput(values.stockWidthMm),
    stockHeightMm: normalizeOptionalStringInput(values.stockHeightMm),
    stockWeightKg: normalizeOptionalStringInput(values.stockWeightKg),
    stockNotes: normalizeOptionalStringInput(values.stockNotes),
    notes: normalizeOptionalStringInput(values.notes),
  };
}

export function buildUpdateRevisionPayload(
  values: RevisionFormValues,
  unitOfMeasure: WorkOrderUnitOfMeasure,
  includeChangeReason: boolean,
): UpdatePlanRevisionRequest {
  const normalizedQty =
    formatUomQuantity(values.plannedQuantity.trim(), unitOfMeasure) ?? values.plannedQuantity.trim();

  return {
    plannedQuantity: normalizedQty,
    quantityIncreaseReason: normalizeOptionalStringInput(values.quantityIncreaseReason),
    stockForm: values.stockForm === "" ? null : values.stockForm,
    stockLengthMm: normalizeOptionalStringInput(values.stockLengthMm),
    stockWidthMm: normalizeOptionalStringInput(values.stockWidthMm),
    stockHeightMm: normalizeOptionalStringInput(values.stockHeightMm),
    stockWeightKg: normalizeOptionalStringInput(values.stockWeightKg),
    stockNotes: normalizeOptionalStringInput(values.stockNotes),
    ...(includeChangeReason
      ? { changeReason: normalizeOptionalStringInput(values.changeReason) }
      : {}),
    notes: normalizeOptionalStringInput(values.notes),
  };
}

export function buildCreateRevisionPayload(
  values: RevisionFormValues,
  unitOfMeasure: WorkOrderUnitOfMeasure,
): CreatePlanRevisionRequest {
  const normalizedQty =
    formatUomQuantity(values.plannedQuantity.trim(), unitOfMeasure) ?? values.plannedQuantity.trim();

  return {
    changeReason: values.changeReason.trim(),
    plannedQuantity: normalizedQty,
    quantityIncreaseReason: normalizeOptionalStringInput(values.quantityIncreaseReason),
    stockForm: values.stockForm === "" ? null : values.stockForm,
    stockLengthMm: normalizeOptionalStringInput(values.stockLengthMm),
    stockWidthMm: normalizeOptionalStringInput(values.stockWidthMm),
    stockHeightMm: normalizeOptionalStringInput(values.stockHeightMm),
    stockWeightKg: normalizeOptionalStringInput(values.stockWeightKg),
    stockNotes: normalizeOptionalStringInput(values.stockNotes),
    notes: normalizeOptionalStringInput(values.notes),
  };
}
