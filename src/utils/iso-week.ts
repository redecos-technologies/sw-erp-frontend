import {
  addDays, format, getISOWeek, getISOWeekYear, getISOWeeksInYear,
  setISOWeek, startOfISOWeek, endOfISOWeek, parseISO,
} from "date-fns";

/** ISO 8601 week info: weeks start Monday; the week-numbering year may differ from the calendar year. */
export function isoWeekInfo(date: Date) {
  const start = startOfISOWeek(date);
  const end = endOfISOWeek(date);
  return { week: getISOWeek(date), year: getISOWeekYear(date), start, end };
}

export function weekDays(date: Date): Date[] {
  const start = startOfISOWeek(date);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function weeksInIsoYear(isoYear: number): number {
  // Jan 4 is always in ISO week 1 of its ISO year.
  return getISOWeeksInYear(new Date(isoYear, 0, 4));
}

/** Monday of the given ISO week of the given ISO week-numbering year. */
export function dateFromIsoWeek(isoYear: number, week: number): Date {
  const jan4 = new Date(isoYear, 0, 4);
  return startOfISOWeek(setISOWeek(jan4, week));
}

export function weekLabel(date: Date) {
  const { week, year, start, end } = isoWeekInfo(date);
  return {
    title: `Week ${week} · ${year}`,
    range: format(start, "yyyy") === format(end, "yyyy")
      ? `${format(start, "d MMMM")} – ${format(end, "d MMMM")}`
      : `${format(start, "d MMMM yyyy")} – ${format(end, "d MMMM yyyy")}`,
  };
}

export const toKey = (d: Date) => format(d, "yyyy-MM-dd");
export const fromKey = (k: string) => parseISO(k);

/** Today's calendar date in the given IANA timezone, as a local Date at midnight. */
export function todayInZone(timeZone: string, now: Date = new Date()): Date {
  const key = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return parseISO(key);
}
