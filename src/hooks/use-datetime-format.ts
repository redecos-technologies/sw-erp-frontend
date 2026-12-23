import { useMemo } from "react";
import { useErp } from "@/context/erp-context";
import {
  DEFAULT_COMPANY_TIMEZONE,
  formatDate,
  formatDateOnly,
  formatDateTime,
  formatRelativeTime,
  formatTime,
  formatTimestampWithTimezone,
  getTodayDateKeyInTimeZone,
  resolveDisplayTimezone,
  type FormatTimestampOptions,
  type TimeFormatPreference,
} from "@/lib/datetime";

export function useDateTimeFormatter() {
  let erp: Partial<ReturnType<typeof useErp>> | undefined;
  try {
    erp = useErp() as Partial<ReturnType<typeof useErp>>;
  } catch {
    erp = undefined;
  }
  const timeZone = erp?.timezone ?? DEFAULT_COMPANY_TIMEZONE;
  const timeFormat: TimeFormatPreference = erp?.timeFormat ?? "24h";

  return useMemo(
    () => ({
      timeZone,
      timeFormat,
      formatDateOnly: (value: string | null | undefined, fallback?: string) =>
        formatDateOnly(value, fallback),
      formatDate: (
        value: string | Date | null | undefined,
        opts?: Pick<FormatTimestampOptions, "fallback">,
      ) => formatDate(value, { timeZone, ...opts }),
      formatTime: (
        value: string | Date | null | undefined,
        opts?: Omit<FormatTimestampOptions, "timeZone" | "timeFormat">,
      ) => formatTime(value, { timeZone, timeFormat, ...opts }),
      formatDateTime: (
        value: string | Date | null | undefined,
        opts?: Omit<FormatTimestampOptions, "timeZone" | "timeFormat">,
      ) => formatDateTime(value, { timeZone, timeFormat, ...opts }),
      formatTimestampWithTimezone: (
        value: string | Date | null | undefined,
        opts?: Omit<FormatTimestampOptions, "timeZone" | "timeFormat">,
      ) => formatTimestampWithTimezone(value, { timeZone, timeFormat, ...opts }),
      formatRelativeTime: (
        value: string | Date | null | undefined,
        opts?: { now?: Date; fallback?: string },
      ) => formatRelativeTime(value, opts),
      getTodayDateKey: (now?: Date) => getTodayDateKeyInTimeZone(timeZone, now),
      resolveDisplayTimezone,
    }),
    [timeZone, timeFormat],
  );
}
