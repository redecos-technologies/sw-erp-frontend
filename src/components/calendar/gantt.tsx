import type { Activity } from "@/types/erp";
import { cn } from "@/lib/utils";

const START = 6, END = 22, SPAN = END - START;
const TONE: Record<Activity["status"], string> = {
  completed: "bg-success/15 border-success/40 text-success",
  in_progress: "bg-primary/15 border-primary/50 text-primary",
  scheduled: "bg-muted border-border text-foreground",
  delayed: "bg-destructive/15 border-destructive/50 text-destructive",
  pending_approval: "bg-warning/15 border-warning/50 text-warning",
};

/** Gantt-style schedule: one row per resource, activities as time blocks across the shift day. */
export function Gantt({ rows, activities, by, onOpen }: { rows: string[]; activities: Activity[]; by: "machine" | "employee"; onOpen: (a: Activity) => void }) {
  const hours = Array.from({ length: SPAN + 1 }, (_, i) => START + i);
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[900px]">
        <div className="grid grid-cols-[150px_minmax(0,1fr)] border-b bg-muted/50 text-[10px] font-medium text-muted-foreground">
          <div className="px-3 py-1.5 uppercase tracking-wide">{by === "machine" ? "Machine" : "Employee"}</div>
          <div className="relative h-7">{hours.map((h) => <span key={h} className="absolute top-1.5 -translate-x-1/2 tabular" style={{ left: `${((h - START) / SPAN) * 100}%` }}>{String(h).padStart(2, "0")}:00</span>)}</div>
        </div>
        {rows.map((r) => {
          const list = activities.filter((a) => (by === "machine" ? a.machine : a.employee) === r);
          return (
            <div key={r} className="grid grid-cols-[150px_minmax(0,1fr)] border-b last:border-0">
              <div className="truncate px-3 py-2 font-mono text-[11px] font-medium">{r}</div>
              <div className="relative h-11 bg-[repeating-linear-gradient(90deg,var(--border)_0,var(--border)_1px,transparent_1px,transparent_6.25%)]">
                {list.map((a) => {
                  const [hh = 0, mm = 0] = a.time.split(":").map(Number);
                  const left = ((hh + mm / 60 - START) / SPAN) * 100;
                  const width = (a.durationMin / 60 / SPAN) * 100;
                  return (
                    <button key={a.id} type="button" onClick={() => onOpen(a)} title={`${a.time} ${a.title}`}
                      className={cn("absolute top-1.5 h-8 overflow-hidden rounded border px-1.5 text-left text-[10px] font-medium leading-tight hover:ring-2 hover:ring-ring", TONE[a.status])}
                      style={{ left: `${left}%`, width: `${Math.max(width, 2.5)}%` }}>
                      <span className="block truncate">{a.title}</span><span className="block truncate opacity-75">{a.time} · {a.workOrder}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
