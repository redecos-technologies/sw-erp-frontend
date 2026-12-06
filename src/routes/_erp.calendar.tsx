import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import type { Activity } from "@/types/erp";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, Section } from "@/components/common/page-header";
import { WeeklyCalendar } from "@/components/calendar/weekly-calendar";
import { ActivityTable } from "@/components/calendar/activity-table";
import { ActivityDrawer } from "@/components/calendar/activity-drawer";
import { Gantt } from "@/components/calendar/gantt";
import { MachineShiftTimeline } from "@/components/machines/machine-shift-timeline";
import { MonthView } from "@/components/calendar/month-view";
import { useErp, useRoleActivities } from "@/context/erp-context";
import { MACHINES, EMPLOYEES } from "@/data/master";
import { toKey, weekDays } from "@/utils/iso-week";

export const Route = createFileRoute("/_erp/calendar")({
  head: () => ({ meta: [
    { title: "Operations Calendar · Single Window ERP" }, { name: "description", content: "Day, week, month, machine and employee schedules." },
    { property: "og:title", content: "Operations Calendar · Single Window ERP" }, { property: "og:description", content: "Day, week, month, machine and employee schedules." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: CalendarPage,
});

function Filter({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="h-8 w-[150px] text-xs"><SelectValue /></SelectTrigger>
      <SelectContent>{options.map(([v, l]) => <SelectItem key={v} value={v} className="text-xs">{l}</SelectItem>)}</SelectContent>
    </Select>
  );
}

function CalendarPage() {
  const { today } = useErp();
  const all = useRoleActivities();
  const [selected, setSelected] = useState(today);
  const [open, setOpen] = useState<Activity | null>(null);
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const acts = useMemo(() => all.filter((a) => (type === "all" || a.type === type) && (status === "all" || a.status === status) && (priority === "all" || a.priority === priority)), [all, type, status, priority]);
  const day = acts.filter((a) => a.date === toKey(selected)).sort((a, b) => a.time.localeCompare(b.time));
  const week = weekDays(selected).map(toKey);

  return (
    <>
      <PageHeader title="Operations Calendar" description="ISO 8601 weeks · Monday to Sunday"
        actions={<>
          <Filter label="Activity type" value={type} onChange={setType} options={[["all", "All activities"], ["machining", "Machining"], ["setup", "Setup"], ["planning", "Planning"], ["inspection", "Inspection"], ["rework", "Rework"], ["maintenance", "Maintenance"], ["invoice", "Invoice"], ["dispatch", "Dispatch"], ["payment", "Payment"], ["approval", "Approval"]]} />
          <Filter label="Status" value={status} onChange={setStatus} options={[["all", "All statuses"], ["scheduled", "Scheduled"], ["in_progress", "In progress"], ["completed", "Completed"], ["delayed", "Delayed"], ["pending_approval", "Pending approval"]]} />
          <Filter label="Priority" value={priority} onChange={setPriority} options={[["all", "All priorities"], ["critical", "Critical"], ["high", "High"], ["medium", "Medium"], ["low", "Low"]]} />
        </>} />
      <WeeklyCalendar selected={selected} today={today} onSelect={setSelected} activities={acts} />
      <Tabs defaultValue="day">
        <TabsList className="h-9 flex-wrap">
          <TabsTrigger value="day" className="text-xs">Day</TabsTrigger><TabsTrigger value="week" className="text-xs">Week</TabsTrigger>
          <TabsTrigger value="month" className="text-xs">Month</TabsTrigger><TabsTrigger value="machine" className="text-xs">Machine schedule</TabsTrigger>
          <TabsTrigger value="employee" className="text-xs">Employee schedule</TabsTrigger>
        </TabsList>
        <TabsContent value="day"><Section title={format(selected, "EEEE, d MMMM yyyy")} description={`${day.length} activities`}><ActivityTable rows={day} onOpen={setOpen} /></Section></TabsContent>
        <TabsContent value="week"><Section title="Week activities" description={`${acts.filter((a) => week.includes(a.date)).length} activities`}><ActivityTable rows={acts.filter((a) => week.includes(a.date)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))} onOpen={setOpen} /></Section></TabsContent>
        <TabsContent value="month"><Section title={format(selected, "MMMM yyyy")}><MonthView date={selected} today={today} activities={acts} onPick={setSelected} /></Section></TabsContent>
        <TabsContent value="machine"><Section title="Machine schedule & shift timeline" description={`24-hour shift bands & activity · ${format(selected, "EEE d MMM")}`}><MachineShiftTimeline key={toKey(selected)} activities={acts} machines={[...MACHINES.map((m) => m.id), "CMM-01"]} initialDate={toKey(selected)} onSelectActivity={setOpen} /></Section></TabsContent>
        <TabsContent value="employee"><Section title="Employee schedule" description={format(selected, "EEE d MMM")}><Gantt by="employee" rows={[...EMPLOYEES, "Ravi Krishnan"].filter((v, i, a) => a.indexOf(v) === i)} activities={day} onOpen={setOpen} /></Section></TabsContent>
      </Tabs>
      <ActivityDrawer activity={open} onClose={() => setOpen(null)} />
    </>
  );
}
