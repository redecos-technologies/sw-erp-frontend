import { isDecimalMatching } from "@/components/planning/operation-form-utils";
import type {
  IsoGroup,
  ToolCoating,
  ToolCoolant,
  ToolStatus,
  ToolSubstrate,
  ToolSubType,
} from "@/types/api";
import type {
  CreateToolRequirementRequest,
  ProductionOperationToolRequirementDto,
  UpdateToolRequirementRequest,
} from "@/types/production-plans";

export const FLUTED_TOOL_SUB_TYPES: ReadonlySet<ToolSubType> = new Set<ToolSubType>([
  "END_MILL",
  "BALL_NOSE",
  "CHAMFER_MILL",
  "FACE_MILL",
  "DRILL",
  "REAMER",
  "TAP",
]);

export function isFlutesAllowedForSubType(subType: ToolSubType): boolean {
  return FLUTED_TOOL_SUB_TYPES.has(subType) || subType === "OTHER";
}

export interface ToolRequirementFormValues {
  sequenceOrder: string;
  pocketNumber: string;
  isRequired: boolean;
  toolSubType: ToolSubType;
  d1Mm: string;
  rMm: string;
  flutes: string;
  minApMaxMm: string;
  minLReachMm: string;
  d2ShankMm: string;
  minOalMm: string;
  substrate: ToolSubstrate | "";
  coating: ToolCoating | "";
  coolant: ToolCoolant | "";
  isoGroups: IsoGroup[];
  estimatedCuttingMinutes: string;
  technicalNotes: string;
  preferredToolId: string;
}

export type ToolRequirementFieldErrors = Partial<Record<keyof ToolRequirementFormValues, string>>;

/**
 * Compares two non-negative decimal strings (up to 3 fractional digits) via BigInt
 * without IEEE-754 floating-point drift.
 */
function compareDecimal3dp(a: string, b: string): -1 | 0 | 1 | null {
  const parse = (raw: string): bigint | null => {
    const trimmed = raw.trim();
    if (!/^\d+(?:\.\d{1,3})?$/.test(trimmed)) return null;
    const [whole = "0", frac = ""] = trimmed.split(".");
    return BigInt(whole) * 1000n + BigInt(frac.padEnd(3, "0"));
  };
  const sa = parse(a);
  const sb = parse(b);
  if (sa === null || sb === null) return null;
  if (sa < sb) return -1;
  if (sa > sb) return 1;
  return 0;
}

function normalizeOptionalText(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed === "" ? null : trimmed;
}

export function buildEmptyToolRequirementForm(): ToolRequirementFormValues {
  return {
    sequenceOrder: "",
    pocketNumber: "",
    isRequired: true,
    toolSubType: "END_MILL",
    d1Mm: "",
    rMm: "",
    flutes: "",
    minApMaxMm: "",
    minLReachMm: "",
    d2ShankMm: "",
    minOalMm: "",
    substrate: "",
    coating: "",
    coolant: "",
    isoGroups: [],
    estimatedCuttingMinutes: "",
    technicalNotes: "",
    preferredToolId: "",
  };
}

export function buildToolRequirementFormFromDto(
  req: ProductionOperationToolRequirementDto,
): ToolRequirementFormValues {
  return {
    sequenceOrder: String(req.sequenceOrder),
    pocketNumber: req.pocketNumber ?? "",
    isRequired: req.isRequired,
    toolSubType: req.toolSubType,
    d1Mm: req.d1Mm ?? "",
    rMm: req.rMm ?? "",
    flutes: req.flutes !== null && req.flutes !== undefined ? String(req.flutes) : "",
    minApMaxMm: req.minApMaxMm ?? "",
    minLReachMm: req.minLReachMm ?? "",
    d2ShankMm: req.d2ShankMm ?? "",
    minOalMm: req.minOalMm ?? "",
    substrate: req.substrate ?? "",
    coating: req.coating ?? "",
    coolant: req.coolant ?? "",
    isoGroups: req.isoGroups ? [...req.isoGroups] : [],
    estimatedCuttingMinutes: req.estimatedCuttingMinutes ?? "",
    technicalNotes: req.technicalNotes ?? "",
    preferredToolId: req.preferredToolId ?? "",
  };
}

export function validateToolRequirementForm(params: {
  values: ToolRequirementFormValues;
  selectedPreferredTool?:
    | {
        toolCode: string;
        status: ToolStatus;
        archivedAt?: string | null | undefined;
      }
    | null
    | undefined;
}): ToolRequirementFieldErrors {
  const { values, selectedPreferredTool } = params;
  const errors: ToolRequirementFieldErrors = {};

  if (values.sequenceOrder.trim()) {
    if (!/^\d+$/.test(values.sequenceOrder.trim())) {
      errors.sequenceOrder = "Sequence order must be a positive whole number.";
    } else {
      const seq = Number(values.sequenceOrder.trim());
      if (seq < 1 || seq > 500) {
        errors.sequenceOrder = "Sequence order must be between 1 and 500.";
      }
    }
  }

  if (values.pocketNumber.trim().length > 30) {
    errors.pocketNumber = "Pocket number must be at most 30 characters.";
  }

  if (values.d1Mm.trim() && !isDecimalMatching(values.d1Mm, 7, 3, false)) {
    errors.d1Mm = "Cutting diameter (D1) must be greater than zero with up to 3 decimal places.";
  }
  if (values.rMm.trim() && !isDecimalMatching(values.rMm, 7, 3, true)) {
    errors.rMm = "Corner radius (R) must be zero or greater with up to 3 decimal places.";
  }
  if (values.minApMaxMm.trim() && !isDecimalMatching(values.minApMaxMm, 7, 3, false)) {
    errors.minApMaxMm = "Min ap_max must be greater than zero with up to 3 decimal places.";
  }
  if (values.minLReachMm.trim() && !isDecimalMatching(values.minLReachMm, 7, 3, false)) {
    errors.minLReachMm = "Min reach (L_reach) must be greater than zero with up to 3 decimal places.";
  }
  if (values.d2ShankMm.trim() && !isDecimalMatching(values.d2ShankMm, 7, 3, false)) {
    errors.d2ShankMm = "Shank diameter (D2) must be greater than zero with up to 3 decimal places.";
  }
  if (values.minOalMm.trim() && !isDecimalMatching(values.minOalMm, 7, 3, false)) {
    errors.minOalMm = "Min overall length (OAL) must be greater than zero with up to 3 decimal places.";
  }

  if (values.flutes.trim()) {
    if (!isFlutesAllowedForSubType(values.toolSubType)) {
      errors.flutes = `Flutes count is not applicable for tool type ${values.toolSubType}.`;
    } else if (!/^\d+$/.test(values.flutes.trim())) {
      errors.flutes = "Flutes must be a whole integer between 1 and 64.";
    } else {
      const f = Number(values.flutes.trim());
      if (f < 1 || f > 64) {
        errors.flutes = "Flutes must be between 1 and 64.";
      }
    }
  }

  // Cross-field geometric validations matching backend validateToolRequirementFields
  if (!errors.minApMaxMm && !errors.minOalMm && values.minApMaxMm.trim() && values.minOalMm.trim()) {
    if (compareDecimal3dp(values.minApMaxMm, values.minOalMm) === 1) {
      errors.minApMaxMm = "Min cutting depth (ap_max) cannot exceed min overall length (OAL).";
    }
  }
  if (!errors.minLReachMm && !errors.minOalMm && values.minLReachMm.trim() && values.minOalMm.trim()) {
    if (compareDecimal3dp(values.minLReachMm, values.minOalMm) === 1) {
      errors.minLReachMm = "Min reach (L_reach) cannot exceed min overall length (OAL).";
    }
  }
  if (!errors.minApMaxMm && !errors.minLReachMm && values.minApMaxMm.trim() && values.minLReachMm.trim()) {
    if (compareDecimal3dp(values.minApMaxMm, values.minLReachMm) === 1) {
      errors.minApMaxMm = "Min cutting depth (ap_max) cannot exceed min reach (L_reach).";
    }
  }

  if (
    values.estimatedCuttingMinutes.trim() &&
    !isDecimalMatching(values.estimatedCuttingMinutes, 8, 2, true)
  ) {
    errors.estimatedCuttingMinutes =
      "Cutting minutes must be zero or greater with up to 2 decimal places.";
  }

  if (values.technicalNotes.trim().length > 2000) {
    errors.technicalNotes = "Technical notes must be at most 2000 characters.";
  }

  if (values.preferredToolId && selectedPreferredTool) {
    if (Boolean(selectedPreferredTool.archivedAt) || selectedPreferredTool.status === "RETIRED") {
      errors.preferredToolId = `Preferred tool "${selectedPreferredTool.toolCode}" is archived or retired and cannot be referenced.`;
    }
  }

  return errors;
}

function buildToolRequirementPayloadBase(values: ToolRequirementFormValues) {
  const flutesTrimmed = values.flutes.trim();
  const seqTrimmed = values.sequenceOrder.trim();

  return {
    ...(seqTrimmed ? { sequenceOrder: Number(seqTrimmed) } : {}),
    pocketNumber: normalizeOptionalText(values.pocketNumber),
    isRequired: values.isRequired,
    toolSubType: values.toolSubType,
    d1Mm: normalizeOptionalText(values.d1Mm),
    rMm: normalizeOptionalText(values.rMm),
    flutes:
      isFlutesAllowedForSubType(values.toolSubType) && flutesTrimmed
        ? Number(flutesTrimmed)
        : null,
    minApMaxMm: normalizeOptionalText(values.minApMaxMm),
    minLReachMm: normalizeOptionalText(values.minLReachMm),
    d2ShankMm: normalizeOptionalText(values.d2ShankMm),
    minOalMm: normalizeOptionalText(values.minOalMm),
    substrate: values.substrate === "" ? null : values.substrate,
    coating: values.coating === "" ? null : values.coating,
    coolant: values.coolant === "" ? null : values.coolant,
    isoGroups: values.isoGroups.length > 0 ? Array.from(new Set(values.isoGroups)) : null,
    estimatedCuttingMinutes: normalizeOptionalText(values.estimatedCuttingMinutes),
    technicalNotes: normalizeOptionalText(values.technicalNotes),
    preferredToolId: values.preferredToolId || null,
  };
}

export function buildCreateToolRequirementPayload(
  values: ToolRequirementFormValues,
): CreateToolRequirementRequest {
  return buildToolRequirementPayloadBase(values);
}

export function buildUpdateToolRequirementPayload(
  values: ToolRequirementFormValues,
): UpdateToolRequirementRequest {
  return buildToolRequirementPayloadBase(values);
}
