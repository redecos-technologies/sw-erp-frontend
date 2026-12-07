import type { WorkOrderUnitOfMeasure } from "@/types/api";

export const INTEGER_UOMS: readonly WorkOrderUnitOfMeasure[] = ["NOS", "PCS", "SET"];
export const DECIMAL_UOMS: readonly WorkOrderUnitOfMeasure[] = ["KG", "M"];

const SCALED_DECIMAL_REGEX = /^\d{1,12}(?:\.(\d{1,3}))?$/;
const SCALE_FACTOR = 1000n;

/**
 * Returns true when quantities for the unit of measure must be whole numbers.
 */
export function isIntegerUom(uom: WorkOrderUnitOfMeasure): boolean {
  return INTEGER_UOMS.includes(uom);
}

/**
 * Parses a decimal string with up to 3 fractional digits into an exact fixed-point
 * integer (thousandths) using BigInt, avoiding IEEE-754 floating-point drift.
 */
export function parseScaledQuantity(raw: string): bigint | null {
  const trimmed = raw.trim();
  const match = SCALED_DECIMAL_REGEX.exec(trimmed);
  if (!match) {
    return null;
  }

  const [wholePart = "0", fracRaw = ""] = trimmed.split(".");
  const fracPadded = fracRaw.padEnd(3, "0");
  return BigInt(wholePart) * SCALE_FACTOR + BigInt(fracPadded);
}

/**
 * Formats an exact fixed-point BigInt (thousandths) according to UOM precision:
 * - NOS / PCS / SET: whole number string when fractional part is zero (falls back to 3 decimals otherwise)
 * - KG / M: 3-decimal fixed string (e.g. "12.500")
 */
export function formatScaledQuantity(scaled: bigint, uom: WorkOrderUnitOfMeasure): string {
  const negative = scaled < 0n;
  const abs = negative ? -scaled : scaled;
  const whole = abs / SCALE_FACTOR;
  const frac = abs % SCALE_FACTOR;
  const sign = negative ? "-" : "";

  if (isIntegerUom(uom) && frac === 0n) {
    return `${sign}${whole.toString()}`;
  }

  return `${sign}${whole.toString()}.${frac.toString().padStart(3, "0")}`;
}

/**
 * Normalizes a quantity string cleanly for display or API submission without float conversion.
 */
export function formatUomQuantity(
  raw: string | null | undefined,
  uom: WorkOrderUnitOfMeasure,
): string | null {
  if (raw === null || raw === undefined) return null;
  const scaled = parseScaledQuantity(raw);
  if (scaled === null) return raw;
  return formatScaledQuantity(scaled, uom);
}

/**
 * Validates user-entered quantity against UOM precision rules (> 0; whole numbers for NOS/PCS/SET;
 * up to 3 fractional digits for KG/M; up to 9 integer digits matching backend schemas).
 */
export function isValidQuantityForUom(raw: string, uom: WorkOrderUnitOfMeasure): boolean {
  const trimmed = raw.trim();
  if (!/^\d{1,9}(\.\d{1,3})?$/.test(trimmed)) {
    return false;
  }
  const scaled = parseScaledQuantity(trimmed);
  if (scaled === null || scaled <= 0n) {
    return false;
  }
  if (isIntegerUom(uom) && scaled % SCALE_FACTOR !== 0n) {
    return false;
  }
  return true;
}

/**
 * Compares two decimal quantity strings without IEEE-754 float conversion.
 */
export function compareUomQuantities(a: string, b: string): -1 | 0 | 1 | null {
  const sa = parseScaledQuantity(a);
  const sb = parseScaledQuantity(b);
  if (sa === null || sb === null) return null;
  if (sa < sb) return -1;
  if (sa > sb) return 1;
  return 0;
}

/**
 * Adds two UOM quantity strings losslessly via BigInt fixed-point math.
 */
export function addUomQuantities(
  a: string,
  b: string,
  uom: WorkOrderUnitOfMeasure,
): string | null {
  const sa = parseScaledQuantity(a);
  const sb = parseScaledQuantity(b);
  if (sa === null || sb === null) return null;
  return formatScaledQuantity(sa + sb, uom);
}

/**
 * Subtracts b from a losslessly via BigInt fixed-point math (optionally clamped at zero).
 */
export function subtractUomQuantities(
  a: string,
  b: string,
  uom: WorkOrderUnitOfMeasure,
  options: { clampZero?: boolean | undefined } = {},
): string | null {
  const sa = parseScaledQuantity(a);
  const sb = parseScaledQuantity(b);
  if (sa === null || sb === null) return null;
  let diff = sa - sb;
  if (options.clampZero && diff < 0n) {
    diff = 0n;
  }
  return formatScaledQuantity(diff, uom);
}
