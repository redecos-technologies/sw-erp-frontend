import { Clock, Cpu, ListChecks, PackageCheck, RotateCcw, Wrench } from "lucide-react";
import { KpiCard, KpiGrid } from "@/components/common/kpi-card";
import { StatusBadge } from "@/components/common/status-badge";
import { CalendarDashboard } from "@/components/calendar/calendar-dashboard";
import { OperationConsole } from "./operation-console";
import { Grid, ListCard } from "./widgets";

export function ShopFloorDashboard() {
  return (
    <>
      <OperationConsole />
      <CalendarDashboard title="My assigned-work calendar">
        <KpiGrid cols={6}>
          <KpiCard label="Assigned machine" value="CNC-01" icon={Cpu} tone="teal" hint="Haas VF-2 VMC" />
          <KpiCard label="Est. vs actual time" value="3h / 2h 05m" icon={Clock} hint="on pace" />
          <KpiCard label="Completed qty" value={104} icon={ListChecks} tone="success" hint="BATCH-001" />
          <KpiCard label="Remaining qty" value={56} icon={ListChecks} />
          <KpiCard label="Pending QC submissions" value={1} icon={PackageCheck} tone="warning" />
          <KpiCard label="Rework assignments" value={1} icon={RotateCcw} tone="danger" />
        </KpiGrid>
        <Grid cols={3}>
          <ListCard title="Next operation" items={[{ key: "n", primary: "OP-30 Finish turning · PART-008", secondary: "CNC-02 · 09:30 · 2h", right: <StatusBadge status="scheduled" /> }, { key: "n2", primary: "OP-40 Drill & tap · PART-010", secondary: "CNC-03 · 15:00 · 2h 30m", right: <StatusBadge status="scheduled" /> }]} />
          <ListCard title="Required tools" items={[["TOOL-001", "Ø10 Carbide End Mill 4F", "T01"], ["TOOL-006", "Ø50 Face Mill", "T02"], ["TOOL-004", "Ø8.5 Drill HSS-Co", "T05"]].map(([id, n, pos]) => ({ key: id!, primary: `${id} · ${n}`, secondary: `Pocket ${pos}`, right: <Wrench className="size-3.5 text-muted-foreground" /> }))} />
          <ListCard title="Rework assignments" items={[{ key: "r", primary: "BATCH-004R · Bracket deburring", secondary: "QC note QN-118 · 36 pcs", right: <StatusBadge status="REWORK" /> }]} />
        </Grid>
      </CalendarDashboard>
    </>
  );
}
