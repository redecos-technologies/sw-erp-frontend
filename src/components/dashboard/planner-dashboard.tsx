import { AlertOctagon, ClipboardList, Cpu, RotateCcw, Workflow, Wrench, Users, Timer } from "lucide-react";
import { KpiCard, KpiGrid } from "@/components/common/kpi-card";
import { StatusBadge } from "@/components/common/status-badge";
import { CalendarDashboard } from "@/components/calendar/calendar-dashboard";
import { TOOLS, MACHINES, PARTS } from "@/data/master";
import { OutputChart } from "./charts";
import { Grid, ListCard, MachineStatusList, WorkOrderTable } from "./widgets";

export function PlannerDashboard() {
  return (
    <CalendarDashboard title="Weekly planning calendar">
      <KpiGrid cols={6}>
        <KpiCard label="Assigned work orders" value={6} icon={ClipboardList} />
        <KpiCard label="Parts awaiting planning" value={5} icon={Workflow} tone="warning" />
        <KpiCard label="Active production plans" value={9} icon={Timer} tone="teal" />
        <KpiCard label="Scheduling conflicts" value={2} icon={AlertOctagon} tone="danger" hint="CNC-03 overlap Thu" />
        <KpiCard label="Delayed operations" value={3} icon={Timer} tone="danger" />
        <KpiCard label="Rework queue" value={2} icon={RotateCcw} tone="warning" />
      </KpiGrid>
      <WorkOrderTable title="Assigned work orders" showCustomer={false} filter={(w) => w.status !== "COMPLETED"} />
      <Grid cols={3}>
        <ListCard title="Parts awaiting planning" items={[["PART-010", "Valve body · WO-2026-005"], ["PART-011", "Impeller · WO-2026-005"], ["PART-014", "Fixture plate · WO-2026-006"], ["PART-013", "Trial housing B · WO-2026-008"], ["PART-003", "Cover plate · WO-2026-001"]].map(([p, d]) => ({ key: p!, primary: p, secondary: d, right: <StatusBadge status="AWAITING_PLANNING" /> }))} />
        <ListCard title="Machine allocations" description="Current week" items={MACHINES.slice(0, 6).map((m, i) => ({ key: m.id, primary: `${m.id} · ${m.name}`, secondary: Object.values(PARTS).flat()[i] ?? "—", right: <span className="tabular text-xs">{m.utilization}%</span> }))} />
        <ListCard title="Tool allocations" items={TOOLS.map((t, i) => ({ key: t.id, primary: `${t.id} · ${t.name}`, secondary: `Allocated to ${MACHINES[i % MACHINES.length]?.id}`, right: <Wrench className="size-3.5 text-muted-foreground" /> }))} />
      </Grid>
      <Grid cols={3}>
        <ListCard title="Operator assignments" items={[["Suresh Pillai", "OP-20 · CNC-01"], ["Manoj Thomas", "OP-10 · CNC-02"], ["Ravi Krishnan", "OP-30 · WEDM-01"], ["Anil Joseph", "Rework · CNC-03"]].map(([n, o]) => ({ key: n!, primary: n, secondary: o, right: <Users className="size-3.5 text-muted-foreground" /> }))} />
        <ListCard title="Scheduling conflicts" items={[
          { key: "c1", primary: "CNC-03 double-booked", secondary: "Rework BATCH-004R overlaps OP-20 PART-010", right: <StatusBadge status="DELAYED" /> },
          { key: "c2", primary: "TOOL-002 unavailable", secondary: "Regrind until tomorrow 14:00", right: <StatusBadge status="PENDING" /> },
        ]} />
        <MachineStatusList title="Machine status" />
      </Grid>
      <OutputChart />
      <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><Cpu className="size-3" />Customer identity and commercial values are hidden for the planning role.</p>
    </CalendarDashboard>
  );
}
