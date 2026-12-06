import type { MachineAxesConfiguration, MachineSubType } from "@/types/api";

/**
 * Centralized, typed, reusable reference for future Planner Job-to-Machine filtering.
 * Distinct from Machine Master properties — never stored in `Machine.customAttributes`.
 *
 * NOTE: Machine Finder UI and scoring engine are NOT activated in this phase.
 */

export const ISO_513_MATERIAL_GROUP_CODES = [
  "ISO_P",
  "ISO_M",
  "ISO_K",
  "ISO_N",
  "ISO_S",
  "ISO_H",
] as const;

export type Iso513MaterialGroup = (typeof ISO_513_MATERIAL_GROUP_CODES)[number];

export interface Iso513MaterialGroupRef {
  code: Iso513MaterialGroup;
  label: string;
  description: string;
  examples: readonly string[];
}

export const ISO_513_MATERIAL_GROUPS: readonly Iso513MaterialGroupRef[] = [
  {
    code: "ISO_P",
    label: "ISO P — Carbon & Alloy Steels",
    description: "Carbon & Alloy Steels",
    examples: ["EN8", "EN19", "EN24", "P20", "C45", "4140"],
  },
  {
    code: "ISO_M",
    label: "ISO M — Stainless Steels",
    description: "Stainless Steels",
    examples: ["SS304", "SS316", "SS316L", "17-4 PH", "Duplex 2205"],
  },
  {
    code: "ISO_K",
    label: "ISO K — Cast Iron",
    description: "Cast Iron",
    examples: ["Grey Cast Iron FG260", "SG Iron"],
  },
  {
    code: "ISO_N",
    label: "ISO N — Non-Ferrous Alloys",
    description: "Non-Ferrous Alloys",
    examples: ["Aluminium 6061/7075", "Brass", "Copper", "Engineering Plastics"],
  },
  {
    code: "ISO_S",
    label: "ISO S — Heat-Resistant & Titanium",
    description: "Heat-Resistant & Titanium",
    examples: ["Ti-6Al-4V", "Inconel 718", "Hastelloy", "Monel"],
  },
  {
    code: "ISO_H",
    label: "ISO H — Hardened Tool Steels (>45 HRC)",
    description: "Hardened Tool Steels (>45 HRC)",
    examples: ["H13", "D2", "Stavax", "M2", "hardened die blocks"],
  },
] as const;

export const SURFACE_FINISH_REQUIREMENT_CODES = [
  "ROUGHING",
  "STANDARD",
  "FINE_FINISH",
  "MIRROR_PRECISION",
] as const;

export type SurfaceFinishRequirement = (typeof SURFACE_FINISH_REQUIREMENT_CODES)[number];

export interface SurfaceFinishRequirementRef {
  code: SurfaceFinishRequirement;
  label: string;
  raRange: string;
}

export const SURFACE_FINISH_REQUIREMENTS: readonly SurfaceFinishRequirementRef[] = [
  {
    code: "ROUGHING",
    label: "Roughing",
    raRange: "Ra > 3.2 µm",
  },
  {
    code: "STANDARD",
    label: "Standard",
    raRange: "Ra 1.6–3.2 µm",
  },
  {
    code: "FINE_FINISH",
    label: "Fine Finish",
    raRange: "Ra 0.4–1.6 µm",
  },
  {
    code: "MIRROR_PRECISION",
    label: "Mirror / Precision",
    raRange: "Ra < 0.4 µm",
  },
] as const;

export const PLANNER_JOB_DEFAULT_CLEARANCES = {
  clearanceXMm: 50,
  clearanceYMm: 50,
  clearanceZMm: 80,
} as const;

export interface PlannerJobRequirementsInput {
  partLengthMm: number;
  partWidthMm: number;
  partHeightMm: number;
  clearanceXMm?: number;
  clearanceYMm?: number;
  clearanceZMm?: number;
  partWeightKg: number;
  requiredAxes: MachineAxesConfiguration;
  preferredSubtype?: MachineSubType | "ANY";
  materialGroup: Iso513MaterialGroup;
  surfaceFinishRequirement: SurfaceFinishRequirement;
  requiresTsc: boolean;
  minToolsRequired?: number;
  includeUnavailable?: boolean;
}

export const PLANNER_AXIS_SATISFACTION_MAP: Record<
  MachineAxesConfiguration,
  readonly MachineAxesConfiguration[]
> = {
  FIVE_AXIS_SIMULTANEOUS: ["FIVE_AXIS_SIMULTANEOUS", "THREE_PLUS_ONE", "THREE_AXIS"],
  THREE_PLUS_ONE: ["THREE_PLUS_ONE", "THREE_AXIS"],
  THREE_AXIS: ["THREE_AXIS"],
};

export const PLANNER_RANKING_WEIGHTS = {
  envelopeFit: 35,
  materialFit: 30,
  surfaceFinishFit: 20,
  costEfficiency: 15,
  total: 100,
} as const;

export const PLANNER_OPTIMAL_ENVELOPE_UTILIZATION_PCT = {
  min: 25,
  max: 85,
} as const;
