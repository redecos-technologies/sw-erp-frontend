export const DEFAULT_COMPANY_TIMEZONE = "Asia/Kolkata" as const;

export type TimeFormatPreference = "24h" | "12h";

export const COMMON_IANA_TIMEZONES = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "UTC",
] as const;

const IANA_TIMEZONE_PATTERN = /^(?:UTC|[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)+)$/;
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;
const EXPLICIT_TZ_TIMESTAMP_REGEX =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i;

const MONTH_ABBR = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export interface FormatTimestampOptions {
  timeZone?: string | null | undefined;
  timeFormat?: TimeFormatPreference | undefined;
  includeSeconds?: boolean | undefined;
  fallback?: string | undefined;
}

export function isValidIanaTimeZone(value: string): boolean {
  const trimmed = value.trim();
  if (!IANA_TIMEZONE_PATTERN.test(trimmed)) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

export function resolveEffectiveTimeZone(
  userTimezone?: string | null,
  companyTimezone?: string | null,
): string {
  if (userTimezone && isValidIanaTimeZone(userTimezone)) {
    return userTimezone;
  }
  if (companyTimezone && isValidIanaTimeZone(companyTimezone)) {
    return companyTimezone;
  }
  return DEFAULT_COMPANY_TIMEZONE;
}

export const resolveDisplayTimezone = resolveEffectiveTimeZone;

export function getTodayDateKeyInTimeZone(
  timeZone?: string | null,
  now: Date = new Date(),
): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: getSafeZone(timeZone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function isDateOnlyValue(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!DATE_ONLY_REGEX.test(trimmed)) return false;
  const [y, m, d] = trimmed.split("-").map(Number);
  if (!y || !m || !d) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

/**
 * Parses an explicit timezone-aware event instant (Date or ISO-8601 string with Z / ±HH:MM).
 * Rejects timezone-free datetime strings (e.g. "2026-12-09T10:30:00") so ambiguous
 * local timestamps are never silently coerced using the browser timezone.
 */
export function parseUtcTimestamp(value: string | Date | null | undefined): Date | null {
  if (value == null) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || !EXPLICIT_TZ_TIMESTAMP_REGEX.test(trimmed)) {
    return null;
  }
  const normalized = trimmed.includes(" ") ? trimmed.replace(" ", "T") : trimmed;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Formats a YYYY-MM-DD calendar date purely without applying timezone shifts.
 */
export function formatDateOnly(
  value: string | null | undefined,
  fallback = "—",
): string {
  if (!isDateOnlyValue(value)) return fallback;
  const [yStr, mStr, dStr] = value.trim().split("-");
  const monthIdx = Number(mStr) - 1;
  const dayNum = Number(dStr);
  const monthLabel = MONTH_ABBR[monthIdx] ?? mStr;
  return `${String(dayNum).padStart(2, "0")} ${monthLabel} ${yStr}`;
}

function getSafeZone(timeZone?: string | null): string {
  return timeZone && isValidIanaTimeZone(timeZone) ? timeZone : DEFAULT_COMPANY_TIMEZONE;
}

export function formatDate(
  value: string | Date | null | undefined,
  options: Pick<FormatTimestampOptions, "timeZone" | "fallback"> = {},
): string {
  const fallback = options.fallback ?? "—";
  if (typeof value === "string" && isDateOnlyValue(value)) {
    return formatDateOnly(value, fallback);
  }
  const instant = parseUtcTimestamp(value);
  if (!instant) return fallback;
  const zone = getSafeZone(options.timeZone);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(instant);
}

export function formatTime(
  value: string | Date | null | undefined,
  options: FormatTimestampOptions = {},
): string {
  const fallback = options.fallback ?? "—";
  const hour12 = options.timeFormat === "12h";

  if (typeof value === "string") {
    const localMatch = LOCAL_TIME_REGEX.exec(value.trim());
    if (localMatch) {
      const hh = Number(localMatch[1]);
      const mm = Number(localMatch[2]);
      const ss = localMatch[3] ? Number(localMatch[3]) : 0;
      const refUtc = new Date(Date.UTC(2026, 0, 1, hh, mm, ss));
      return new Intl.DateTimeFormat("en-GB", {
        timeZone: "UTC",
        hour: "2-digit",
        minute: "2-digit",
        ...(options.includeSeconds ? { second: "2-digit" } : {}),
        hour12,
      }).format(refUtc);
    }
  }

  const instant = parseUtcTimestamp(value);
  if (!instant) return fallback;
  const zone = getSafeZone(options.timeZone);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    ...(options.includeSeconds ? { second: "2-digit" } : {}),
    hour12,
  }).format(instant);
}

export function formatDateTime(
  value: string | Date | null | undefined,
  options: FormatTimestampOptions = {},
): string {
  const fallback = options.fallback ?? "—";
  const instant = parseUtcTimestamp(value);
  if (!instant) return fallback;
  const zone = getSafeZone(options.timeZone);
  const hour12 = options.timeFormat === "12h";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    ...(options.includeSeconds ? { second: "2-digit" } : {}),
    hour12,
  }).format(instant);
}

export function formatTimestampWithTimezone(
  value: string | Date | null | undefined,
  options: FormatTimestampOptions = {},
): string {
  const fallback = options.fallback ?? "—";
  const instant = parseUtcTimestamp(value);
  if (!instant) return fallback;
  const zone = getSafeZone(options.timeZone);
  const hour12 = options.timeFormat === "12h";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    ...(options.includeSeconds ? { second: "2-digit" } : {}),
    hour12,
    timeZoneName: "short",
  }).format(instant);
}

export function formatRelativeTime(
  value: string | Date | null | undefined,
  options: { now?: Date | undefined; fallback?: string | undefined } = {},
): string {
  const fallback = options.fallback ?? "—";
  const instant = parseUtcTimestamp(value);
  if (!instant) return fallback;

  const refNow = options.now ?? new Date();
  const diffSec = Math.round((instant.getTime() - refNow.getTime()) / 1000);
  const absSec = Math.abs(diffSec);

  if (absSec < 45) return "just now";

  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (absSec < 3600) {
    return rtf.format(Math.round(diffSec / 60), "minute");
  }
  if (absSec < 86_400) {
    return rtf.format(Math.round(diffSec / 3600), "hour");
  }
  if (absSec < 2_592_000) {
    return rtf.format(Math.round(diffSec / 86_400), "day");
  }
  if (absSec < 31_536_000) {
    return rtf.format(Math.round(diffSec / 2_592_000), "month");
  }
  return rtf.format(Math.round(diffSec / 31_536_000), "year");
}

export function compareTimestampsChronologically(
  a: string | Date | null | undefined,
  b: string | Date | null | undefined,
): number {
  const pa = parseUtcTimestamp(a)?.getTime() ?? 0;
  const pb = parseUtcTimestamp(b)?.getTime() ?? 0;
  return pa - pb;
}

export function getSupportedIanaTimeZones(): string[] {
  const intlWithSupported = Intl as typeof Intl & {
    supportedValuesOf?: (key: string) => string[];
  };
  if (typeof intlWithSupported.supportedValuesOf === "function") {
    try {
      const supported = intlWithSupported.supportedValuesOf("timeZone");
      const merged = new Set<string>([...COMMON_IANA_TIMEZONES, ...supported]);
      return Array.from(merged);
    } catch {
      return [...COMMON_IANA_TIMEZONES];
    }
  }
  return [...COMMON_IANA_TIMEZONES];
}
