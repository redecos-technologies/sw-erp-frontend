import type { MachineListItemDto } from "@/types/api";
import type {
  CreateOperationRequest,
  OperationCategory,
  ProductionOperationDto,
  UpdateOperationRequest,
} from "@/types/production-plans";

export const OPERATION_CATEGORY_OPTIONS: ReadonlyArray<{
  value: OperationCategory;
  label: string;
  hint: string;
}> = [
  {
    value: "CNC_MACHINING",
    label: "CNC Machining",
    hint: "Requires machine assignment and CNC program number before release.",
  },
  {
    value: "NON_CNC_MANUAL",
    label: "Manual / Non-CNC",
    hint: "Bench, deburring, heat-treat, or manual station operation (no CNC program required).",
  },
];

export const UNASSIGNED_MACHINE_VALUE = "__UNASSIGNED__";

export interface OperationFormValues {
  operationNumber: string;
  operationName: string;
  operationCategory: OperationCategory;
  description: string;
  technicalInstructions: string;
  assignedMachineId: string;
  maintenanceWarningAcknowledged: boolean;
  maintenanceAckNotes: string;
  workpieceLengthMm: string;
  workpieceWidthMm: string;
  workpieceHeightMm: string;
  workpieceWeightKg: string;
  estimatedSetupMinutes: string;
  estimatedCycleMinutesPerPiece: string;
  cncProgramNumber: string;
  cncProgramRevision: string;
  cncProgramReference: string;
}

export type OperationFormFieldErrors = Partial<Record<keyof OperationFormValues, string>>;

export function isDecimalMatching(
  raw: string,
  maxIntDigits: number,
  maxFracDigits: number,
  allowZero: boolean,
): boolean {
  const trimmed = raw.trim();
  const pattern = new RegExp(`^\\d{1,${maxIntDigits}}(?:\\.\\d{1,${maxFracDigits}})?$`);
  if (!pattern.test(trimmed)) return false;
  if (!allowZero && /^0+(?:\.0+)?$/.test(trimmed)) return false;
  return true;
}

function normalizeOptionalText(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed === "" ? null : trimmed;
}

export function buildEmptyOperationForm(): OperationFormValues {
  return {
    operationNumber: "",
    operationName: "",
    operationCategory: "CNC_MACHINING",
    description: "",
    technicalInstructions: "",
    assignedMachineId: "",
    maintenanceWarningAcknowledged: false,
    maintenanceAckNotes: "",
    workpieceLengthMm: "",
    workpieceWidthMm: "",
    workpieceHeightMm: "",
    workpieceWeightKg: "",
    estimatedSetupMinutes: "0",
    estimatedCycleMinutesPerPiece: "",
    cncProgramNumber: "",
    cncProgramRevision: "",
    cncProgramReference: "",
  };
}

export function buildOperationFormFromDto(op: ProductionOperationDto): OperationFormValues {
  return {
    operationNumber: op.operationNumber,
    operationName: op.operationName,
    operationCategory: op.operationCategory,
    description: op.description ?? "",
    technicalInstructions: op.technicalInstructions ?? "",
    assignedMachineId: op.assignedMachineId ?? "",
    maintenanceWarningAcknowledged: op.maintenanceWarningAcknowledged,
    maintenanceAckNotes: op.maintenanceAckNotes ?? "",
    workpieceLengthMm: op.workpieceLengthMm ?? "",
    workpieceWidthMm: op.workpieceWidthMm ?? "",
    workpieceHeightMm: op.workpieceHeightMm ?? "",
    workpieceWeightKg: op.workpieceWeightKg ?? "",
    estimatedSetupMinutes: op.estimatedSetupMinutes,
    estimatedCycleMinutesPerPiece: op.estimatedCycleMinutesPerPiece,
    cncProgramNumber: op.cncProgramNumber ?? "",
    cncProgramRevision: op.cncProgramRevision ?? "",
    cncProgramReference: op.cncProgramReference ?? "",
  };
}

export type SelectedMachineValidationInput = Pick<
  MachineListItemDto,
  "machineCode" | "operationalStatus" | "archivedAt"
> & {
  eligible?: boolean | undefined;
  failedReasons?: readonly string[] | undefined;
};

export function validateOperationForm(params: {
  values: OperationFormValues;
  selectedMachine: SelectedMachineValidationInput | null;
}): OperationFormFieldErrors {
  const { values, selectedMachine } = params;
  const errors: OperationFormFieldErrors = {};

  const opNum = values.operationNumber.trim();
  if (opNum.length > 30) {
    errors.operationNumber = "Operation number must be at most 30 characters.";
  }

  const name = values.operationName.trim();
  if (!name) {
    errors.operationName = "Operation name is required.";
  } else if (name.length > 150) {
    errors.operationName = "Operation name must be at most 150 characters.";
  }

  if (values.description.trim().length > 2000) {
    errors.description = "Description must be at most 2000 characters.";
  }
  if (values.technicalInstructions.trim().length > 4000) {
    errors.technicalInstructions = "Technical instructions must be at most 4000 characters.";
  }

  const setupStr = values.estimatedSetupMinutes.trim();
  if (!setupStr) {
    errors.estimatedSetupMinutes = "Estimated setup minutes is required (0 or greater).";
  } else if (!isDecimalMatching(setupStr, 8, 2, true)) {
    errors.estimatedSetupMinutes =
      "Setup minutes must be zero or greater with up to 2 decimal places.";
  }

  const cycleStr = values.estimatedCycleMinutesPerPiece.trim();
  if (!cycleStr) {
    errors.estimatedCycleMinutesPerPiece = "Cycle time per piece is required.";
  } else if (!isDecimalMatching(cycleStr, 8, 2, false)) {
    errors.estimatedCycleMinutesPerPiece =
      "Cycle time per piece must be greater than zero with up to 2 decimal places.";
  }

  if (values.workpieceLengthMm.trim() && !isDecimalMatching(values.workpieceLengthMm, 8, 2, false)) {
    errors.workpieceLengthMm = "Length must be greater than zero with up to 2 decimal places.";
  }
  if (values.workpieceWidthMm.trim() && !isDecimalMatching(values.workpieceWidthMm, 8, 2, false)) {
    errors.workpieceWidthMm = "Width must be greater than zero with up to 2 decimal places.";
  }
  if (values.workpieceHeightMm.trim() && !isDecimalMatching(values.workpieceHeightMm, 8, 2, false)) {
    errors.workpieceHeightMm = "Height must be greater than zero with up to 2 decimal places.";
  }
  if (values.workpieceWeightKg.trim() && !isDecimalMatching(values.workpieceWeightKg, 7, 3, false)) {
    errors.workpieceWeightKg = "Weight must be greater than zero with up to 3 decimal places.";
  }

  if (values.cncProgramNumber.trim().length > 100) {
    errors.cncProgramNumber = "CNC program number must be at most 100 characters.";
  }
  if (values.cncProgramRevision.trim().length > 40) {
    errors.cncProgramRevision = "CNC program revision must be at most 40 characters.";
  }
  if (values.cncProgramReference.trim().length > 500) {
    errors.cncProgramReference = "CNC program reference must be at most 500 characters.";
  }

  if (selectedMachine) {
    if (selectedMachine.archivedAt !== null) {
      errors.assignedMachineId = `Machine "${selectedMachine.machineCode}" is archived and cannot be assigned.`;
    } else if (selectedMachine.operationalStatus === "BREAKDOWN") {
      errors.assignedMachineId = `Machine "${selectedMachine.machineCode}" is in BREAKDOWN status and cannot be assigned.`;
    } else if (selectedMachine.eligible === false) {
      errors.assignedMachineId =
        selectedMachine.failedReasons?.[0] ??
        `Machine "${selectedMachine.machineCode}" is marked ineligible by the backend eligibility check.`;
    } else if (selectedMachine.operationalStatus === "MAINTENANCE") {
      if (!values.maintenanceWarningAcknowledged) {
        errors.maintenanceWarningAcknowledged =
          "Explicit acknowledgement is required before assigning a machine in MAINTENANCE status.";
      }
      if (values.maintenanceAckNotes.trim().length === 0) {
        errors.maintenanceAckNotes =
          "Provide non-empty acknowledgement notes when assigning a machine in MAINTENANCE status.";
      }
    }
  }

  if (values.maintenanceAckNotes.trim().length > 1000) {
    errors.maintenanceAckNotes = "Acknowledgement notes must be at most 1000 characters.";
  }

  return errors;
}

function buildOperationPayloadBase(values: OperationFormValues) {
  const opNum = values.operationNumber.trim();
  const hasMachine = Boolean(values.assignedMachineId);

  return {
    ...(opNum ? { operationNumber: opNum } : {}),
    operationName: values.operationName.trim(),
    operationCategory: values.operationCategory,
    description: normalizeOptionalText(values.description),
    technicalInstructions: normalizeOptionalText(values.technicalInstructions),
    assignedMachineId: hasMachine ? values.assignedMachineId : null,
    maintenanceWarningAcknowledged: hasMachine ? values.maintenanceWarningAcknowledged : false,
    maintenanceAckNotes:
      hasMachine && values.maintenanceWarningAcknowledged
        ? normalizeOptionalText(values.maintenanceAckNotes)
        : null,
    workpieceLengthMm: normalizeOptionalText(values.workpieceLengthMm),
    workpieceWidthMm: normalizeOptionalText(values.workpieceWidthMm),
    workpieceHeightMm: normalizeOptionalText(values.workpieceHeightMm),
    workpieceWeightKg: normalizeOptionalText(values.workpieceWeightKg),
    estimatedSetupMinutes: values.estimatedSetupMinutes.trim(),
    estimatedCycleMinutesPerPiece: values.estimatedCycleMinutesPerPiece.trim(),
    cncProgramNumber: normalizeOptionalText(values.cncProgramNumber),
    cncProgramRevision: normalizeOptionalText(values.cncProgramRevision),
    cncProgramReference: normalizeOptionalText(values.cncProgramReference),
  };
}

export function buildCreateOperationPayload(values: OperationFormValues): CreateOperationRequest {
  return buildOperationPayloadBase(values);
}

export function buildUpdateOperationPayload(values: OperationFormValues): UpdateOperationRequest {
  return buildOperationPayloadBase(values);
}
