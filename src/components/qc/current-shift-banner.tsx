import { useQuery } from "@tanstack/react-query";
import { CalendarClock, Clock, Moon } from "lucide-react";

import { StatusBadge } from "@/components/common/status-badge";
import { getDemoShiftTimeline } from "@/services/demo-gst-shift-service";
import type { ShiftTimelineSegmentDto } from "@/types/api";

function toLocalDateIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function findActiveShiftSegment(
  segments: ShiftTimelineSegmentDto[],
  now: Date,
): ShiftTimelineSegmentDto | null {
  const minute = now.getHours() * 60 + now.getMinutes();
  return segments.find((seg) => minute >= seg.startMinute && minute < seg.endMinute) ?? null;
}

export function CurrentShiftBanner({
  nowOverride,
}: {
  nowOverride?: Date | undefined;
}) {
  const effectiveNow = nowOverride ?? new Date();
  const dateIso = toLocalDateIso(effectiveNow);

  const timelineQuery = useQuery({
    queryKey: ["erp", "qc", "shift-banner", dateIso],
    queryFn: () => getDemoShiftTimeline(dateIso),
  });

  const timeline = timelineQuery.data;
  const activeSegment = timeline ? findActiveShiftSegment(timeline.segments, effectiveNow) : null;
  const isUnscheduled =
    !timeline || !timeline.hasScheduledShifts || !activeSegment || activeSegment.isUnscheduled;

  return (
    <div
      data-testid="qc-current-shift-banner"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 shadow-card"
    >
      <div className="flex items-start gap-3">
        <span
          data-testid="qc-shift-color-swatch"
          className="mt-1 size-4 shrink-0 rounded-full ring-1 ring-black/15"
          style={{
            backgroundColor: isUnscheduled ? "#94A3B8" : (activeSegment.colorHex ?? "#2563EB"),
          }}
        />
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <CalendarClock className="size-3.5" />
              Current Shift ({dateIso})
            </span>

            {isUnscheduled ? (
              <StatusBadge status="UNSCHEDULED" />
            ) : (
              <>
                <span className="text-sm font-semibold">{activeSegment.shiftName}</span>
                {activeSegment.shiftCode && (
                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium">
                    {activeSegment.shiftCode}
                  </span>
                )}
                {activeSegment.colorHex && (
                  <span
                    className="inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 font-mono text-[11px]"
                    style={{
                      borderColor: activeSegment.colorHex,
                      color: activeSegment.colorHex,
                    }}
                  >
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: activeSegment.colorHex }}
                    />
                    {activeSegment.colorHex}
                  </span>
                )}
                {activeSegment.isOvernight && (
                  <span className="inline-flex items-center gap-1 rounded bg-purple-500/15 px-1.5 py-0.5 text-[11px] font-medium text-purple-700 dark:text-purple-300">
                    <Moon className="size-3" />
                    Overnight
                  </span>
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 font-mono">
              <Clock className="size-3.5" />
              {isUnscheduled
                ? activeSegment
                  ? `${activeSegment.startTime} – ${activeSegment.endTime} (Unscheduled)`
                  : "Unscheduled — No shift configured"
                : `${activeSegment.startTime} – ${activeSegment.endTime}`}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {timeline && timeline.shifts.length > 0 ? (
          timeline.shifts.map((shift) => (
            <span
              key={shift.id}
              className="inline-flex items-center gap-1.5 rounded-md border bg-muted/40 px-2 py-1 text-[11px]"
            >
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: shift.colorHex }}
              />
              <span className="font-medium">{shift.shiftName}</span>
              <span className="font-mono text-muted-foreground">
                {shift.startTime}–{shift.endTime}
              </span>
            </span>
          ))
        ) : (
          <span className="text-xs text-muted-foreground">Unscheduled today</span>
        )}
      </div>
    </div>
  );
}
