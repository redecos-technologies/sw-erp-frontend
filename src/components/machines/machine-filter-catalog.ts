import {
  MACHINE_AXES_OPTIONS,
  MACHINE_CONTROLLER_BRAND_OPTIONS,
  MACHINE_COOLANT_OPTIONS,
  MACHINE_OPERATIONAL_STATUS_OPTIONS,
  MACHINE_SPINDLE_TAPER_OPTIONS,
  MACHINE_SUBTYPE_OPTIONS,
} from "@/components/machines/machine-options";
import type {
  MachineAttributeDataType,
  MachineAttributeDefinitionDto,
  MachineFilterConditionDto,
  MachineFilterOperator,
} from "@/types/api";

export interface FilterFieldOption {
  value: string;
  label: string;
  isActive?: boolean;
}

export interface FilterFieldDefinition {
  source: "STANDARD" | "CUSTOM";
  field: string;
  label: string;
  dataType: MachineAttributeDataType;
  unit?: string | null;
  options?: readonly FilterFieldOption[];
  isActive: boolean;
  isFilterable: boolean;
  min?: number | null;
  max?: number | null;
  decimalPrecision?: number | null;
}

export const OPERATOR_LABELS: Record<MachineFilterOperator, string> = {
  EQUALS: "Equals",
  NOT_EQUALS: "Does not equal",
  CONTAINS: "Contains",
  NOT_CONTAINS: "Does not contain",
  STARTS_WITH: "Starts with",
  GT: "Greater than (>)",
  LT: "Less than (<)",
  GTE: "Greater than or equal (>=)",
  LTE: "Less than or equal (<=)",
  BETWEEN: "Between",
  IS_TRUE: "Is true",
  IS_FALSE: "Is false",
  BEFORE: "Before",
  AFTER: "After",
  IS: "Is",
  IS_NOT: "Is not",
  CONTAINS_ANY: "Contains any",
  CONTAINS_ALL: "Contains all",
};

export const OPERATORS_BY_DATA_TYPE: Record<
  MachineAttributeDataType,
  readonly MachineFilterOperator[]
> = {
  TEXT: ["EQUALS", "NOT_EQUALS", "CONTAINS", "NOT_CONTAINS", "STARTS_WITH"],
  NUMBER: ["EQUALS", "GT", "LT", "GTE", "LTE", "BETWEEN"],
  DECIMAL: ["EQUALS", "GT", "LT", "GTE", "LTE", "BETWEEN"],
  BOOLEAN: ["IS_TRUE", "IS_FALSE"],
  DATE: ["BEFORE", "AFTER", "BETWEEN"],
  SINGLE_SELECT: ["IS", "IS_NOT"],
  MULTI_SELECT: ["CONTAINS", "CONTAINS_ANY", "CONTAINS_ALL"],
};

export const STANDARD_FILTER_FIELDS: readonly FilterFieldDefinition[] = [
  {
    source: "STANDARD",
    field: "machineCode",
    label: "Machine Code",
    dataType: "TEXT",
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "machineName",
    label: "Machine Name",
    dataType: "TEXT",
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "machineSubtype",
    label: "Machine Subtype",
    dataType: "SINGLE_SELECT",
    options: MACHINE_SUBTYPE_OPTIONS,
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "manufacturer",
    label: "Manufacturer",
    dataType: "TEXT",
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "model",
    label: "Model",
    dataType: "TEXT",
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "operationalStatus",
    label: "Operational Status",
    dataType: "SINGLE_SELECT",
    options: MACHINE_OPERATIONAL_STATUS_OPTIONS,
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "axesConfiguration",
    label: "Axes Configuration",
    dataType: "SINGLE_SELECT",
    options: MACHINE_AXES_OPTIONS,
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "xTravelMm",
    label: "X Travel",
    dataType: "NUMBER",
    unit: "mm",
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "yTravelMm",
    label: "Y Travel",
    dataType: "NUMBER",
    unit: "mm",
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "zTravelMm",
    label: "Z Travel",
    dataType: "NUMBER",
    unit: "mm",
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "tableLengthMm",
    label: "Table Length",
    dataType: "NUMBER",
    unit: "mm",
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "tableWidthMm",
    label: "Table Width",
    dataType: "NUMBER",
    unit: "mm",
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "maxWorkpieceWeightKg",
    label: "Maximum Workpiece Weight",
    dataType: "NUMBER",
    unit: "kg",
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "maxSpindleRpm",
    label: "Maximum Spindle RPM",
    dataType: "NUMBER",
    unit: "RPM",
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "spindlePowerKw",
    label: "Spindle Power",
    dataType: "DECIMAL",
    unit: "kW",
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "spindleTaper",
    label: "Spindle Taper",
    dataType: "SINGLE_SELECT",
    options: MACHINE_SPINDLE_TAPER_OPTIONS,
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "atcCapacity",
    label: "ATC Capacity",
    dataType: "NUMBER",
    unit: "pockets",
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "coolantTypes",
    label: "Coolant Types",
    dataType: "MULTI_SELECT",
    options: MACHINE_COOLANT_OPTIONS,
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "controllerBrand",
    label: "Controller Brand",
    dataType: "SINGLE_SELECT",
    options: MACHINE_CONTROLLER_BRAND_OPTIONS,
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "controllerModel",
    label: "Controller Model",
    dataType: "TEXT",
    isActive: true,
    isFilterable: true,
  },
  {
    source: "STANDARD",
    field: "hourlyRate",
    label: "Hourly Rate",
    dataType: "DECIMAL",
    unit: "INR/hr",
    isActive: true,
    isFilterable: true,
  },
];

export const STANDARD_FILTER_FIELD_MAP = new Map(
  STANDARD_FILTER_FIELDS.map((f) => [f.field, f]),
);

export function customDefinitionToFilterField(
  def: MachineAttributeDefinitionDto,
): FilterFieldDefinition {
  return {
    source: "CUSTOM",
    field: def.key,
    label: def.label,
    dataType: def.dataType,
    unit: def.unit,
    ...(def.options ? { options: def.options } : {}),
    isActive: def.isActive,
    isFilterable: def.isFilterable,
    ...(def.validationRules?.min !== undefined ? { min: def.validationRules.min } : {}),
    ...(def.validationRules?.max !== undefined ? { max: def.validationRules.max } : {}),
    ...(def.validationRules?.decimalPrecision !== undefined
      ? { decimalPrecision: def.validationRules.decimalPrecision }
      : {}),
  };
}

export function buildAvailableFilterFields(
  customDefinitions: readonly MachineAttributeDefinitionDto[],
): FilterFieldDefinition[] {
  const activeFilterableCustom = [...customDefinitions]
    .filter((d) => d.isActive && d.isFilterable)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map(customDefinitionToFilterField);

  return [...STANDARD_FILTER_FIELDS, ...activeFilterableCustom];
}

export function resolveFilterField(
  condition: Pick<MachineFilterConditionDto, "source" | "field">,
  customDefinitions: readonly MachineAttributeDefinitionDto[],
): FilterFieldDefinition | undefined {
  if (condition.source === "STANDARD") {
    return STANDARD_FILTER_FIELD_MAP.get(condition.field);
  }
  const found = customDefinitions.find((d) => d.key === condition.field);
  return found ? customDefinitionToFilterField(found) : undefined;
}

export function defaultValueForCondition(
  dataType: MachineAttributeDataType,
  operator: MachineFilterOperator,
): unknown {
  if (dataType === "BOOLEAN") return undefined;
  if (dataType === "NUMBER" || dataType === "DECIMAL") {
    return operator === "BETWEEN" ? { min: "", max: "" } : "";
  }
  if (dataType === "DATE") {
    return operator === "BETWEEN" ? { from: "", to: "" } : "";
  }
  if (dataType === "MULTI_SELECT") {
    return operator === "CONTAINS" ? "" : [];
  }
  return "";
}

export function validateConditionInput(
  condition: MachineFilterConditionDto,
  fieldDef: FilterFieldDefinition | undefined,
): string | null {
  if (!fieldDef) return `Unknown field "${condition.field}"`;
  const allowedOps = OPERATORS_BY_DATA_TYPE[fieldDef.dataType];
  if (!allowedOps.includes(condition.operator)) {
    return `Invalid operator for ${fieldDef.label}`;
  }

  switch (fieldDef.dataType) {
    case "TEXT": {
      if (typeof condition.value !== "string" || condition.value.trim() === "") {
        return "Enter a text value";
      }
      return null;
    }
    case "NUMBER":
    case "DECIMAL": {
      const mustInt = fieldDef.dataType === "NUMBER";
      if (condition.operator === "BETWEEN") {
        const obj = (condition.value ?? {}) as Record<string, unknown>;
        const minStr = String(obj["min"] ?? "").trim();
        const maxStr = String(obj["max"] ?? "").trim();
        if (minStr === "" || maxStr === "") return "Enter min and max";
        const min = Number(minStr);
        const max = Number(maxStr);
        if (!Number.isFinite(min) || !Number.isFinite(max)) return "Enter valid numbers";
        if (mustInt && (!Number.isInteger(min) || !Number.isInteger(max))) {
          return "Must be whole numbers";
        }
        if (min > max) return "Min must be <= Max";
        return null;
      }
      const raw = String(condition.value ?? "").trim();
      if (raw === "") return "Enter a number";
      const num = Number(raw);
      if (!Number.isFinite(num)) return "Enter a valid number";
      if (mustInt && !Number.isInteger(num)) return "Must be a whole number";
      return null;
    }
    case "BOOLEAN":
      return null;
    case "DATE": {
      if (condition.operator === "BETWEEN") {
        const obj = (condition.value ?? {}) as Record<string, unknown>;
        const from = String(obj["from"] ?? "").trim();
        const to = String(obj["to"] ?? "").trim();
        if (!from || !to) return "Select start and end dates";
        if (from > to) return "Start date must be <= End date";
        return null;
      }
      if (!String(condition.value ?? "").trim()) return "Select a date";
      return null;
    }
    case "SINGLE_SELECT": {
      if (!String(condition.value ?? "").trim()) return "Select an option";
      return null;
    }
    case "MULTI_SELECT": {
      if (condition.operator === "CONTAINS") {
        if (!String(condition.value ?? "").trim()) return "Select an option";
        return null;
      }
      if (!Array.isArray(condition.value) || condition.value.length === 0) {
        return "Select at least one option";
      }
      return null;
    }
  }
}

export function normalizeConditionForApi(
  condition: MachineFilterConditionDto,
  fieldDef: FilterFieldDefinition,
): MachineFilterConditionDto {
  if (fieldDef.dataType === "BOOLEAN") {
    return {
      source: condition.source,
      field: condition.field,
      operator: condition.operator,
    };
  }
  if (fieldDef.dataType === "NUMBER" || fieldDef.dataType === "DECIMAL") {
    if (condition.operator === "BETWEEN") {
      const obj = (condition.value ?? {}) as Record<string, unknown>;
      return {
        source: condition.source,
        field: condition.field,
        operator: "BETWEEN",
        value: {
          min: Number(obj["min"]),
          max: Number(obj["max"]),
        },
      };
    }
    return {
      source: condition.source,
      field: condition.field,
      operator: condition.operator,
      value: Number(condition.value),
    };
  }
  if (fieldDef.dataType === "TEXT" || fieldDef.dataType === "DATE" || fieldDef.dataType === "SINGLE_SELECT") {
    if (fieldDef.dataType === "DATE" && condition.operator === "BETWEEN") {
      const obj = (condition.value ?? {}) as Record<string, unknown>;
      return {
        source: condition.source,
        field: condition.field,
        operator: "BETWEEN",
        value: {
          from: String(obj["from"]).trim(),
          to: String(obj["to"]).trim(),
        },
      };
    }
    return {
      source: condition.source,
      field: condition.field,
      operator: condition.operator,
      value: String(condition.value ?? "").trim(),
    };
  }
  // MULTI_SELECT
  if (condition.operator === "CONTAINS") {
    return {
      source: condition.source,
      field: condition.field,
      operator: "CONTAINS",
      value: String(condition.value ?? "").trim(),
    };
  }
  return {
    source: condition.source,
    field: condition.field,
    operator: condition.operator,
    value: Array.isArray(condition.value) ? condition.value.map(String) : [],
  };
}
