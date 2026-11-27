import { useEffect, useState, type ReactNode } from "react";
import type { Activity } from "@/types/erp";
import { useErp, useRoleActivities } from "@/context/erp-context";
import { WeeklyCalendar } from "./weekly-calendar";
import { DailyBoard } from "./daily-board";
import { ActivityDrawer } from "./activity-drawer";

/** Calendar + selected-day board shared by every role dashboard. Role widgets render below. */
export function CalendarDashboard({ title, children }: { title: string; children?: ReactNode }) {
  const { today, role } = useErp();
  const activities = useRoleActivities();
  const [selected, setSelected] = useState(today);
  const [open, setOpen] = useState<Activity | null>(null);
  useEffect(() => setSelected(today), [today]);

  return (
    <>
      <WeeklyCalendar title={title} selected={selected} today={today} onSelect={setSelected} activities={activities} />
      <DailyBoard date={selected} today={today} role={role} activities={activities} onOpen={setOpen} />
      {children}
      <ActivityDrawer activity={open} onClose={() => setOpen(null)} />
    </>
  );
}
