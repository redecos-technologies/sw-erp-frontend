import { describe, it, expect } from "vitest";
import { format } from "date-fns";
import { isoWeekInfo, weeksInIsoYear, dateFromIsoWeek, weekLabel, todayInZone } from "@/utils/iso-week";

describe("ISO 8601 week numbering", () => {
  it("26 Nov 2026 is week 48 of 2026, Mon 23 – Sun 29 Nov", () => {
    const i = isoWeekInfo(new Date(2026, 10, 26));
    expect(i.week).toBe(48);
    expect(i.year).toBe(2026);
    expect(format(i.start, "yyyy-MM-dd")).toBe("2026-11-23");
    expect(format(i.end, "yyyy-MM-dd")).toBe("2026-11-29");
    expect(weekLabel(new Date(2026, 10, 26))).toEqual({ title: "Week 48 · 2026", range: "23 November – 29 November" });
  });
  it("1 Jan 2027 belongs to week 53 of ISO year 2026", () => {
    const i = isoWeekInfo(new Date(2027, 0, 1));
    expect(i.week).toBe(53);
    expect(i.year).toBe(2026);
  });
  it("29 Dec 2025 belongs to week 1 of ISO year 2026", () => {
    const i = isoWeekInfo(new Date(2025, 11, 29));
    expect(i.week).toBe(1);
    expect(i.year).toBe(2026);
    expect(weekLabel(new Date(2025, 11, 29)).range).toBe("29 December 2025 – 4 January 2026");
  });
  it("counts 52 or 53 weeks per ISO year", () => {
    expect(weeksInIsoYear(2026)).toBe(53);
    expect(weeksInIsoYear(2025)).toBe(52);
  });
  it("resolves a week number to its Monday", () => {
    expect(format(dateFromIsoWeek(2026, 1), "yyyy-MM-dd")).toBe("2025-12-29");
    expect(format(dateFromIsoWeek(2026, 48), "yyyy-MM-dd")).toBe("2026-11-23");
  });
  it("today respects the company timezone", () => {
    const now = new Date("2026-11-26T20:00:00Z"); // 01:30 on 27 Nov in Kolkata
    expect(format(todayInZone("Asia/Kolkata", now), "yyyy-MM-dd")).toBe("2026-11-27");
    expect(format(todayInZone("America/New_York", now), "yyyy-MM-dd")).toBe("2026-11-26");
  });
});
