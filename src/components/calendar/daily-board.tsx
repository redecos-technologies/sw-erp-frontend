import { useMemo, useState } from "react";
import { addDays, format, isSameDay, parseISO } from "date-fns";
import { CalendarClock, CheckCircle2, AlertTriangle, PlayCircle, Clock, Hourglass } from "lucide-react";
import type { Activity, Role } from "@/types/erp";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KpiCard, KpiGrid } from "@/components/common/kpi-card";
import { Section } from "@/components/common/page-header";
import { PriorityBadge, StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/states";
import { toKey } from "@/utils/iso-week";
import { ActivityTable } from "./activity-table";

const LABELS: Record<Role, [string, string, string, string, string]> = {
  owner: ["Activities", "Completed", "In progress", "Delayed", "Awaiting approval"],
  admin: ["Operations", "Completed", "Running now", "Delayed ops", "Approvals due"],
  planner: ["Planned operations", "Completed", "On machines", "Behind plan", "Plan reviews"],
  shopfloor: ["My operations", "Completed", "Running", "Delayed", "Awaiting QC"],
  qc: ["Inspections", "Inspected", "In inspection", "Overdue", "Awaiting decision"],
  dispatch: ["Commercial tasks", "Completed", "In progress", "Overdue", "Pending approvals"],
};

type Filter = "all" | Activity["status"];

interface Props { date: Date; today: Date; role: Role; activities: Activity[]; onOpen: (a: Activity) => void }

export function DailyBoard({ date, today, role, activities, onOpen }: Props) {
  const [filter, setFilter] = useState<Filter>("all");
  const day = useMemo(() => activities.filter((a) => a.date === toKey(date)).sort((a, b) => a.time.localeCompare(b.time)), [activities, date]);
  const count = (s: Activity["status"]) => day.filter((a) => a.status === s).length;
  const rows = filter === "all" ? day : day.filter((a) => a.status === filter);
  const L = LABELS[role];
  const approvals = activities.filter((a) => a.status === "pending_approval" && a.date >= toKey(today)).slice(0, 5);
  const deadlines = activities
    .filter((a) => a.date > toKey(date) && a.date <= toKey(addDays(date, 7)) && (a.priority === "critical" || a.priority === "high"))
    .slice(0, 6);
  const rel = isSameDay(date, today) ? "Today" : date < today ? "Past day" : "Upcoming";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline gap-2">
        <h2 className="text-base font-semibold" data-testid="board-date">{format(date, "EEEE, d MMMM yyyy")}</h2>
        <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">{rel}</span>
      </div>
      <KpiGrid cols={5}>
        <KpiCard label={L[0]} value={day.length} icon={CalendarClock} hint="scheduled for the day" />
        <KpiCard label={L[1]} value={count("completed")} icon={CheckCircle2} tone="success" hint={day.length ? `${Math.round((count("completed") / day.length) * 100)}% of day` : "—"} />
        <KpiCard label={L[2]} value={count("in_progress")} icon={PlayCircle} tone="teal" />
        <KpiCard label={L[3]} value={count("delayed")} icon={AlertTriangle} tone="danger" hint={count("delayed") ? "needs attention" : "on track"} />
        <KpiCard label={L[4]} value={count("pending_approval")} icon={Hourglass} tone="warning" />
      </KpiGrid>
      <div className="grid grid-cols-1 gap-4 2xl:grid-cols-[minmax(0,1fr)_340px]">
        <Section title="Daily operations board" description="Click any activity for full context"
          actions={
            <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
              <TabsList className="h-8">
                {([["all", "All", day.length], ["scheduled", "Scheduled", count("scheduled")], ["in_progress", "In progress", count("in_progress")], ["completed", "Completed", count("completed")], ["delayed", "Delayed", count("delayed")]] as const).map(([v, l, n]) => (
                  <TabsTrigger key={v} value={v} className="h-6 px-2 text-[11px]">{l}<span className="ml-1 tabular text-muted-foreground">{n}</span></TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          }>
          <ActivityTable rows={rows} onOpen={onOpen} empty="No activities for this filter" />
        </Section>
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-1">
          <Section title="Pending approvals" description="Open requests from today onward">
            {approvals.length === 0 ? <EmptyState title="Nothing awaiting approval" /> : (
              <ul className="divide-y">{approvals.map((a) => (
                <li key={a.id}><button type="button" onClick={() => onOpen(a)} className="flex w-full items-center justify-between gap-2 px-4 py-2 text-left hover:bg-accent">
                  <span className="min-w-0"><span className="block truncate text-xs font-medium">{a.title}</span><span className="text-[11px] text-muted-foreground">{format(parseISO(a.date), "EEE d MMM")} · {a.time}</span></span>
                  <StatusBadge status={a.status} /></button></li>))}</ul>
            )}
          </Section>
          <Section title="Upcoming deadlines" description="High-priority work in the next 7 days">
            {deadlines.length === 0 ? <EmptyState title="No upcoming deadlines" /> : (
              <ul className="divide-y">{deadlines.map((a) => (
                <li key={a.id}><button type="button" onClick={() => onOpen(a)} className="flex w-full items-center justify-between gap-2 px-4 py-2 text-left hover:bg-accent">
                  <span className="min-w-0"><span className="block truncate text-xs font-medium">{a.title}</span><span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Clock className="size-3" />{format(parseISO(a.date), "EEE d MMM")} · {a.workOrder}</span></span>
                  <PriorityBadge priority={a.priority} /></button></li>))}</ul>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}
