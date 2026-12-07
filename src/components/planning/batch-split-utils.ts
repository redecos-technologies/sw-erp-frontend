import {
  formatScaledQuantity,
  formatUomQuantity,
  isIntegerUom,
  isValidQuantityForUom,
  parseScaledQuantity,
} from "@/lib/quantity-precision";
import type { WorkOrderUnitOfMeasure } from "@/types/api";

export interface BatchSplitRowDraft {
  key: string;
  batchQuantity: string;
  notes: string;
}

export interface BatchSplitEvaluation {
  rowErrors: Record<string, string>;
  totalFormatted: string;
  totalScaled: bigint;
  remainingAfterFormatted: string | null;
  exceedsRemaining: boolean;
  canSubmit: boolean;
}

export function evaluateBatchSplitRows(params: {
  rows: BatchSplitRowDraft[];
  remainingUncommittedQuantity: string | null;
  unitOfMeasure: WorkOrderUnitOfMeasure;
}): BatchSplitEvaluation {
  const { rows, remainingUncommittedQuantity, unitOfMeasure } = params;
  const rowErrors: Record<string, string> = {};
  let totalScaled = 0n;

  for (const row of rows) {
    const trimmed = row.batchQuantity.trim();
    if (!trimmed) {
      rowErrors[row.key] = "Batch quantity is required.";
      continue;
    }
    if (!isValidQuantityForUom(trimmed, unitOfMeasure)) {
      rowErrors[row.key] = isIntegerUom(unitOfMeasure)
        ? `${unitOfMeasure} requires a positive whole integer greater than zero.`
        : `${unitOfMeasure} must be greater than zero with at most 3 decimal places.`;
      continue;
    }
    const parsed = parseScaledQuantity(trimmed);
    if (parsed === null || parsed <= 0n) {
      rowErrors[row.key] = "Batch quantity must be greater than zero.";
      continue;
    }
    totalScaled += parsed;
  }

  if (rows.length > 0 && rows.every((r) => !rowErrors[r.key]) && totalScaled <= 0n) {
    rowErrors[rows[0]!.key] = "Total split quantity must be greater than zero.";
  }

  const remainingScaled =
    remainingUncommittedQuantity !== null
      ? parseScaledQuantity(remainingUncommittedQuantity)
      : null;

  const exceedsRemaining = remainingScaled !== null && totalScaled > remainingScaled;
  const remainingAfterScaled = remainingScaled !== null ? remainingScaled - totalScaled : null;

  return {
    rowErrors,
    totalFormatted: formatScaledQuantity(totalScaled, unitOfMeasure),
    totalScaled,
    remainingAfterFormatted:
      remainingAfterScaled !== null ? formatScaledQuantity(remainingAfterScaled, unitOfMeasure) : null,
    exceedsRemaining,
    canSubmit:
      rows.length > 0 &&
      Object.keys(rowErrors).length === 0 &&
      totalScaled > 0n &&
      remainingScaled !== null &&
      remainingScaled > 0n &&
      !exceedsRemaining,
  };
}

export function normalizeBatchQuantityForSubmit(
  raw: string,
  unitOfMeasure: WorkOrderUnitOfMeasure,
): string {
  return formatUomQuantity(raw.trim(), unitOfMeasure) ?? raw.trim();
}
