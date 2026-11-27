import { addDays, endOfMonth, format, isSameDay, isSameMonth, startOfISOWeek, startOfMonth, getISOWeek } from "date-fns";
import type { Activity } from "@/types/erp";
import { cn } from "@/lib/utils";
import { toKey } from "@/utils/iso-week";

export function MonthView({ date, today, activities, onPick }: { date: Date; today: Date; activities: Activity[]; onPick: (d: Date) => void }) {
  const start = startOfISOWeek(startOfMonth(date));
  const end = endOfMonth(date);
  const weeks: Date[][] = [];
  for (let d = start; d <= end || weeks.length < 5; d = addDays(d, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(d, i)));
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[720px]">
        <div className="grid grid-cols-[48px_repeat(7,minmax(0,1fr))] border-b bg-muted/50 text-[11px] font-semibold uppercase text-muted-foreground">
          <div className="px-2 py-1.5">Wk</div>{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="px-2 py-1.5">{d}</div>)}
        </div>
        {weeks.map((w) => (
          <div key={toKey(w[0]!)} className="grid grid-cols-[48px_repeat(7,minmax(0,1fr))] border-b last:border-0">
            <div className="tabular px-2 py-2 text-[11px] font-medium text-muted-foreground">W{getISOWeek(w[0]!)}</div>
            {w.map((d) => {
              const list = activities.filter((a) => a.date === toKey(d));
              const late = list.filter((a) => a.status === "delayed").length;
              return (
                <button key={toKey(d)} type="button" onClick={() => onPick(d)}
                  className={cn("min-h-20 border-l p-1.5 text-left hover:bg-accent", !isSameMonth(d, date) && "bg-muted/30 text-muted-foreground", isSameDay(d, date) && "ring-2 ring-inset ring-primary")}>
                  <span className={cn("tabular inline-grid size-5 place-items-center rounded text-[11px] font-semibold", isSameDay(d, today) && "bg-teal text-teal-foreground")}>{format(d, "d")}</span>
                  {list.length > 0 && <div className="mt-1 space-y-0.5 text-[10px]">
                    <p className="truncate">{list.length} activities</p>
                    {late > 0 && <p className="truncate font-medium text-destructive">{late} delayed</p>}
                    {list.slice(0, 2).map((a) => <p key={a.id} className="truncate text-muted-foreground">{a.time} {a.title}</p>)}
                  </div>}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
