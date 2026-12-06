import { useMemo, useState } from "react";
import { addDays, format, parseISO } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, Moon } from "lucide-react";

import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useErp } from "@/context/erp-context";
import { canReadShifts, useShiftTimelineQuery } from "@/hooks/use-shift-queries";
import { cn } from "@/lib/utils";
import type { ShiftTimelineSegmentDto } from "@/types/api";
import type { Activity, ActivityStatus } from "@/types/erp";

const HOURS = [0, 3, 6, 9, 12, 15, 18, 21, 24];
const TOTAL_MINUTES = 1440;
const DEFAULT_MACHINES = ["MCH-00001", "MCH-00002", "MCH-00003", "MCH-00004", "MCH-00005"];

const ACTIVITY_BAR: Record<ActivityStatus, string> = {
  completed: "bg-success/20 text-success border-success/50",
  in_progress: "bg-primary/20 text-primary border-primary/50",
  scheduled: "bg-card/90 text-foreground border-border",
  delayed: "bg-destructive/20 text-destructive border-destructive/50",
  pending_approval: "bg-warning/20 text-warning border-warning/50",
};

function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function hexToRgba(hex: string | null | undefined, alpha: number): string {
  if (!hex || !/^#[0-9A-Fa-f]{6}$/.test(hex)) {
    return `rgba(100, 116, 139, ${alpha})`;
  }
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function ShiftBand({ segment }: { segment: ShiftTimelineSegmentDto }) {
  const left = (segment.startMinute / TOTAL_MINUTES) * 100;
  const width = Math.max(0.5, ((segment.endMinute - segment.startMinute) / TOTAL_MINUTES) * 100);

  if (segment.isUnscheduled) {
    return (
      <div
        title={`Unscheduled (${segment.startTime}–${segment.endTime})`}
        className="absolute inset-y-0 border-r border-dashed border-border/70 bg-muted/45"
        style={{
          left: `${left}%`,
          width: `${width}%`,
          backgroundImage:
            "repeating-linear-gradient(-45deg, transparent, transparent 6px, rgba(148,163,184,0.12) 6px, rgba(148,163,184,0.12) 12px)",
        }}
      >
        {width >= 10 && (
          <span className="inline-block px-1.5 pt-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            Unscheduled
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      title={`${segment.shiftName} (${segment.startTime}–${segment.endTime})${segment.isOvernightCarryOver ? " [Overnight Carry-Over]" : ""}`}
      className="absolute inset-y-0 border-r border-white/40"
      style={{
        left: `${left}%`,
        width: `${width}%`,
        backgroundColor: hexToRgba(segment.colorHex, 0.14),
        borderTop: `3px solid ${segment.colorHex ?? "#2563EB"}`,
      }}
    >
      {width >= 9 && (
        <div className="flex items-center gap-1 truncate px-1.5 pt-0.5 text-[10px] font-semibold">
          <span className="truncate" style={{ color: segment.colorHex ?? undefined }}>
            {segment.shiftName}
          </span>
          {segment.isOvernightCarryOver && <Moon className="size-2.5 shrink-0 opacity-75" />}
        </div>
      )}
    </div>
  );
}

export function MachineShiftTimeline({
  activities,
  machines,
  initialDate,
  onSelectActivity,
  compact = false,
}: {
  activities: Activity[];
  machines?: string[];
  initialDate?: string;
  onSelectActivity?: (activity: Activity) => void;
  compact?: boolean;
}) {
  const { role } = useErp();
  const canViewShifts = canReadShifts(role);
  const [date, setDate] = useState(initialDate ?? format(new Date(), "yyyy-MM-dd"));
  const timelineQuery = useShiftTimelineQuery(date);

  const dayActivities = useMemo(
    () => activities.filter((activity) => activity.date === date),
    [activities, date],
  );

  const machineRows = useMemo(() => {
    if (machines && machines.length > 0) return machines;
    const fromActivities = Array.from(
      new Set([...DEFAULT_MACHINES, ...dayActivities.map((a) => a.machine).filter((m) => m !== "—")]),
    );
    return fromActivities;
  }, [machines, dayActivities]);

  const segments = timelineQuery.data?.segments ?? [];
  const legend = timelineQuery.data?.legend ?? [];
  const hasScheduledShifts = timelineQuery.data?.hasScheduledShifts ?? false;

  function shiftDate(offsetDays: number) {
    setDate(format(addDays(parseISO(date), offsetDays), "yyyy-MM-dd"));
  }

  return (
    <div className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <CalendarDays className="size-4 text-muted-foreground" />
          <span className="text-xs font-medium text-muted-foreground">Timeline date</span>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-7"
              aria-label="Previous day"
              onClick={() => shiftDate(-1)}
            >
              <ChevronLeft className="size-3.5" />
            </Button>
            <Input
              type="date"
              aria-label="Shift timeline date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-7 w-36 text-xs"
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-7"
              aria-label="Next day"
              onClick={() => shiftDate(1)}
            >
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => setDate(format(new Date(), "yyyy-MM-dd"))}
          >
            Today
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {canViewShifts ? (
            hasScheduledShifts ? (
              <StatusBadge status="SCHEDULED" />
            ) : (
              <StatusBadge status="UNSCHEDULED" />
            )
          ) : (
            <span className="text-muted-foreground">
              Shift bands visible to Owner &amp; Admin
            </span>
          )}
        </div>
      </div>

      {/* Shift Colour Legend */}
      {canViewShifts && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/25 px-3 py-2 text-xs">
          <span className="font-medium text-muted-foreground">Shift legend:</span>
          {legend.length === 0 ? (
            <span className="text-muted-foreground">
              Unscheduled day — no shifts assigned for {date}
            </span>
          ) : (
            legend.map((item) => (
              <span
                key={item.shiftDefinitionId}
                className="inline-flex items-center gap-1.5 rounded border bg-card px-2 py-0.5 text-[11px]"
              >
                <span
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: item.colorHex }}
                />
                <span className="font-medium">{item.shiftName}</span>
                <span className="font-mono text-muted-foreground">
                  {item.startTime}–{item.endTime}
                </span>
                {item.isOvernight && (
                  <span className="rounded bg-purple-500/15 px-1 text-[10px] font-medium text-purple-700 dark:text-purple-300">
                    Overnight
                  </span>
                )}
              </span>
            ))
          )}
          <span className="inline-flex items-center gap-1.5 rounded border border-dashed bg-muted/60 px-2 py-0.5 text-[11px] text-muted-foreground">
            <span className="size-2.5 rounded-sm bg-muted-foreground/40" />
            Unscheduled
          </span>
        </div>
      )}

      {/* Horizontal 24-hour Machine + Shift Timeline */}
      <div className="overflow-x-auto rounded-md border">
        <div className={cn("min-w-[760px]", compact && "min-w-[640px]")}>
          <div className="grid grid-cols-[120px_1fr] border-b bg-muted/40 text-[11px] font-mono text-muted-foreground">
            <div className="px-3 py-2 font-sans font-medium uppercase tracking-wider text-muted-foreground">
              Machine
            </div>
            <div className="relative h-8">
              {HOURS.map((hour) => {
                const left = (hour / 24) * 100;
                return (
                  <div
                    key={hour}
                    className="absolute top-0 bottom-0 border-l pl-1 pt-2"
                    style={{
                      left: hour === 24 ? "calc(100% - 34px)" : `${left}%`,
                    }}
                  >
                    {`${String(hour).padStart(2, "0")}:00`}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="divide-y">
            {machineRows.map((machineId) => {
              const machineActivities = dayActivities.filter((a) => a.machine === machineId);
              return (
                <div key={machineId} className="grid grid-cols-[120px_1fr] items-stretch">
                  <div className="flex items-center px-3 py-3 font-mono text-xs font-medium bg-card">
                    {machineId}
                  </div>
                  <div className="relative h-14 overflow-hidden bg-background">
                    {/* Hour guide lines */}
                    {HOURS.slice(1, -1).map((hour) => (
                      <div
                        key={hour}
                        className="pointer-events-none absolute inset-y-0 border-l border-border/35"
                        style={{ left: `${(hour / 24) * 100}%` }}
                      />
                    ))}

                    {/* Scheduled / Unscheduled Shift Background Bands */}
                    {canViewShifts &&
                      segments.map((segment) => <ShiftBand key={segment.id} segment={segment} />)}

                    {/* Machine Activity Bars overlaid across the 24h lane */}
                    {machineActivities.map((activity) => {
                      const startMin = Math.max(0, Math.min(TOTAL_MINUTES, toMinutes(activity.time)));
                      const widthMin = Math.max(25, Math.min(TOTAL_MINUTES - startMin, activity.durationMin));
                      const leftPct = (startMin / TOTAL_MINUTES) * 100;
                      const widthPct = (widthMin / TOTAL_MINUTES) * 100;

                      return (
                        <button
                          key={activity.id}
                          type="button"
                          onClick={() => onSelectActivity?.(activity)}
                          title={`${activity.title} (${activity.time}, ${activity.durationMin} min) · ${activity.workOrder}`}
                          className={cn(
                            "absolute bottom-1.5 z-10 flex h-7 items-center gap-1.5 overflow-hidden rounded border px-1.5 text-left text-[11px] font-medium shadow-xs transition-transform hover:scale-[1.01]",
                            ACTIVITY_BAR[activity.status],
                          )}
                          style={{
                            left: `${leftPct}%`,
                            width: `${widthPct}%`,
                          }}
                        >
                          <span className="font-mono text-[10px] opacity-80">{activity.time}</span>
                          <span className="truncate">{activity.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
