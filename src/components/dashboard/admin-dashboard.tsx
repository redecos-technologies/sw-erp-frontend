import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { ClipboardPlus, UserPlus, CheckSquare, Truck, ClipboardList, Cpu, ShieldAlert, XCircle, Receipt, Wallet, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { KpiCard, KpiGrid } from "@/components/common/kpi-card";
import { StatusBadge } from "@/components/common/status-badge";
import { CalendarDashboard } from "@/components/calendar/calendar-dashboard";
import { WORK_ORDERS, EMPLOYEES, MACHINES } from "@/data/master";
import { Grid, InvoiceTable, ListCard, MachineStatusList, WorkOrderTable } from "./widgets";

export function AdminDashboard() {
  return (
    <CalendarDashboard title="Operations calendar">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => toast.info("Work order intake opens in the Work Orders module (coming next).")}><ClipboardPlus className="size-4" />New work order</Button>
        <Button size="sm" variant="outline" asChild><Link to="/users/new"><UserPlus className="size-4" />Add employee user</Link></Button>
        <Button size="sm" variant="outline" asChild><Link to="/modules/$module" params={{ module: "approvals" }}><CheckSquare className="size-4" />Review approvals</Link></Button>
        <Button size="sm" variant="outline" asChild><Link to="/calendar"><Truck className="size-4" />Machine schedule</Link></Button>
      </div>
      <KpiGrid cols={6}>
        <KpiCard label="Active work orders" value={WORK_ORDERS.filter((w) => w.status !== "COMPLETED").length} icon={ClipboardList} />
        <KpiCard label="Awaiting planning" value={WORK_ORDERS.filter((w) => w.status === "AWAITING_PLANNING").length} icon={ClipboardPlus} tone="warning" />
        <KpiCard label="Machines available" value={`${MACHINES.filter((m) => m.status !== "MAINTENANCE").length}/${MACHINES.length}`} icon={Cpu} tone="teal" />
        <KpiCard label="Pending inspections" value={5} icon={ShieldAlert} tone="warning" />
        <KpiCard label="Rejected batches (wk)" value={1} icon={XCircle} tone="danger" />
        <KpiCard label="Invoice approvals" value={1} icon={Receipt} tone="warning" hint="+1 dispatch approval" />
        <KpiCard label="Outstanding payments" value="₹26.0L" icon={Wallet} hint="4 invoices" />
      </KpiGrid>
      <Grid cols={3}>
        <MachineStatusList />
        <ListCard title="Employee assignments" description="Today, shift A"
          items={EMPLOYEES.slice(0, 6).map((e, i) => ({ key: e, primary: e, secondary: ["CNC-01 · WO-2026-001", "CNC-02 · WO-2026-008", "CNC-03 · Rework", "WEDM-01 · WO-2026-002", "CMM-01 · Final QC", "CAM · WO-2026-005"][i], right: <Users className="size-3.5 text-muted-foreground" /> }))} />
        <ListCard title="Rejected & rework batches"
          items={[
            { key: "b1", primary: "BATCH-004R · Bracket deburr", secondary: "WO-2026-003 · 36 pcs", right: <StatusBadge status="REWORK" /> },
            { key: "b2", primary: "BATCH-009 · Valve body threads", secondary: "WO-2026-005 · 8 pcs", right: <StatusBadge status="REJECTED" /> },
            { key: "b3", primary: "BATCH-006 · Clamp jaws", secondary: "WO-2026-004 · 400 pcs", right: <StatusBadge status="ACCEPTED" /> },
          ]} />
      </Grid>
      <Grid>
        <WorkOrderTable title="Active work orders" filter={(w) => w.status !== "COMPLETED"} />
        <InvoiceTable title="Invoices & approvals" />
      </Grid>
    </CalendarDashboard>
  );
}
