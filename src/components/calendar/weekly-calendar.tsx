import { format, isSameDay } from "date-fns";
import { CheckCircle2, AlertTriangle } from "lucide-react";
import type { Activity } from "@/types/erp";
import { cn } from "@/lib/utils";
import { toKey, weekDays, weekLabel } from "@/utils/iso-week";
import { CalendarControls } from "./calendar-controls";

interface Props { selected: Date; today: Date; onSelect: (d: Date) => void; activities: Activity[]; title?: string }

export function WeeklyCalendar({ selected, today, onSelect, activities, title = "Operations calendar" }: Props) {
  const days = weekDays(selected);
  const label = weekLabel(selected);
  const byDay = (d: Date) => activities.filter((a) => a.date === toKey(d));

  return (
    <section className="rounded-lg border bg-card shadow-card" aria-label={title}>
      <div className="flex flex-col gap-3 border-b px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{title}</p>
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h2 className="text-base font-semibold tabular" data-testid="week-title">{label.title}</h2>
            <span className="text-sm text-muted-foreground" data-testid="week-range">{label.range}</span>
          </div>
        </div>
        <CalendarControls selected={selected} today={today} onChange={onSelect} />
      </div>
      <div className="grid grid-cols-7 gap-1.5 overflow-x-auto p-3">
        {days.map((d) => {
          const list = byDay(d);
          const done = list.filter((a) => a.status === "completed").length;
          const late = list.filter((a) => a.status === "delayed").length;
          const isSel = isSameDay(d, selected);
          const isToday = isSameDay(d, today);
          return (
            <button
              key={toKey(d)} type="button" onClick={() => onSelect(d)} aria-pressed={isSel}
              aria-label={`${format(d, "EEEE d MMMM")}, ${list.length} activities`}
              className={cn(
                "group relative min-w-[84px] rounded-md border px-2 py-2 text-left transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                isSel ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/40 hover:bg-accent",
              )}
            >
              <div className="flex items-center justify-between">
                <span className={cn("text-[11px] font-medium uppercase", isSel ? "text-primary-foreground/80" : "text-muted-foreground")}>{format(d, "EEE")}</span>
                {isToday && <span className={cn("rounded px-1 text-[9px] font-bold uppercase", isSel ? "bg-primary-foreground text-primary" : "bg-teal text-teal-foreground")}>Today</span>}
              </div>
              <p className="tabular mt-0.5 text-xl font-semibold leading-none">{format(d, "d")}</p>
              <p className={cn("mt-1 text-[11px]", isSel ? "text-primary-foreground/80" : "text-muted-foreground")}>{list.length} activities</p>
              <div className="mt-1.5 flex items-center gap-2 text-[11px] font-medium">
                <span className={cn("inline-flex items-center gap-0.5", isSel ? "" : "text-success")} title="Completed"><CheckCircle2 className="size-3" />{done}</span>
                {late > 0 && <span className={cn("inline-flex items-center gap-0.5", isSel ? "" : "text-destructive")} title="Delayed"><AlertTriangle className="size-3" />{late}</span>}
              </div>
              {list.length > 0 && (
                <div className="mt-1.5 flex h-1 overflow-hidden rounded-full bg-muted/40">
                  <span className={isSel ? "bg-primary-foreground" : "bg-success"} style={{ width: `${(done / list.length) * 100}%` }} />
                  <span className="bg-destructive" style={{ width: `${(late / list.length) * 100}%` }} />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
