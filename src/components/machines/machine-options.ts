import type {
  MachineAxesConfiguration,
  MachineControllerBrand,
  MachineCoolantType,
  MachineOperationalStatus,
  MachineSpindleTaper,
  MachineSubType,
} from "@/types/api";

export const MACHINE_SUBTYPE_OPTIONS: Array<{ value: MachineSubType; label: string }> = [
  { value: "VMC", label: "VMC" },
  { value: "HMC", label: "HMC" },
  { value: "FIVE_AXIS_MACHINING_CENTER", label: "5-Axis Machining Center" },
  { value: "GANTRY_DOUBLE_COLUMN", label: "Gantry / Double-Column" },
];

export const MACHINE_OPERATIONAL_STATUS_OPTIONS: Array<{
  value: MachineOperationalStatus;
  label: string;
}> = [
  { value: "ACTIVE", label: "Active" },
  { value: "MAINTENANCE", label: "Maintenance" },
  { value: "BREAKDOWN", label: "Breakdown" },
];

export const MACHINE_AXES_OPTIONS: Array<{ value: MachineAxesConfiguration; label: string }> = [
  { value: "THREE_AXIS", label: "3-Axis" },
  { value: "THREE_PLUS_ONE", label: "3+1 (4th Rotary)" },
  { value: "FIVE_AXIS_SIMULTANEOUS", label: "5-Axis Simultaneous" },
];

export const MACHINE_SPINDLE_TAPER_OPTIONS: Array<{
  value: MachineSpindleTaper;
  label: string;
}> = [
  { value: "BT30", label: "BT30" },
  { value: "BT40", label: "BT40" },
  { value: "BT50", label: "BT50" },
  { value: "HSK_A63", label: "HSK-A63" },
  { value: "HSK_A100", label: "HSK-A100" },
  { value: "HSK_E40", label: "HSK-E40" },
  { value: "CAT40", label: "CAT40" },
  { value: "ISO30", label: "ISO30" },
];

export const MACHINE_COOLANT_OPTIONS: Array<{
  value: MachineCoolantType;
  label: string;
}> = [
  { value: "FLOOD", label: "Flood Coolant" },
  { value: "THROUGH_SPINDLE_TSC", label: "Through-Spindle Coolant (TSC)" },
  { value: "AIR_BLAST", label: "Air Blast" },
  { value: "MQL_MIST", label: "MQL / Mist" },
];

export const MACHINE_CONTROLLER_BRAND_OPTIONS: Array<{
  value: MachineControllerBrand;
  label: string;
}> = [
  { value: "FANUC", label: "Fanuc" },
  { value: "SIEMENS", label: "Siemens" },
  { value: "MITSUBISHI", label: "Mitsubishi" },
  { value: "HAAS", label: "Haas" },
  { value: "HEIDENHAIN", label: "Heidenhain" },
  { value: "BROTHER", label: "Brother" },
  { value: "OTHER", label: "Other" },
];

export const SUGGESTED_MANUFACTURERS = [
  "Haas",
  "Makino",
  "DMG MORI",
  "Mazak",
  "Jyoti",
  "BFW",
  "LMW",
  "Doosan",
  "Brother",
] as const;

export const MACHINE_SUBTYPE_LABELS: Record<MachineSubType, string> = Object.fromEntries(
  MACHINE_SUBTYPE_OPTIONS.map((o) => [o.value, o.label]),
) as Record<MachineSubType, string>;

export const MACHINE_OPERATIONAL_STATUS_LABELS: Record<MachineOperationalStatus, string> =
  Object.fromEntries(
    MACHINE_OPERATIONAL_STATUS_OPTIONS.map((o) => [o.value, o.label]),
  ) as Record<MachineOperationalStatus, string>;

export const MACHINE_AXES_LABELS: Record<MachineAxesConfiguration, string> = Object.fromEntries(
  MACHINE_AXES_OPTIONS.map((o) => [o.value, o.label]),
) as Record<MachineAxesConfiguration, string>;

export const MACHINE_SPINDLE_TAPER_LABELS: Record<MachineSpindleTaper, string> = Object.fromEntries(
  MACHINE_SPINDLE_TAPER_OPTIONS.map((o) => [o.value, o.label]),
) as Record<MachineSpindleTaper, string>;

export const MACHINE_COOLANT_LABELS: Record<MachineCoolantType, string> = Object.fromEntries(
  MACHINE_COOLANT_OPTIONS.map((o) => [o.value, o.label]),
) as Record<MachineCoolantType, string>;

export const MACHINE_CONTROLLER_BRAND_LABELS: Record<MachineControllerBrand, string> =
  Object.fromEntries(
    MACHINE_CONTROLLER_BRAND_OPTIONS.map((o) => [o.value, o.label]),
  ) as Record<MachineControllerBrand, string>;

export function formatHourlyRate(rate: string | number | null | undefined): string {
  if (rate === null || rate === undefined || rate === "") return "—";
  const num = typeof rate === "number" ? rate : Number(rate);
  if (!Number.isFinite(num)) return `₹${rate}/hour`;
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num);
  return `₹${formatted}/hour`;
}
