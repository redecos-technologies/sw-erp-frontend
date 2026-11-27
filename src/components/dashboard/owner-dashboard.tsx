import { Link } from "@tanstack/react-router";
import { Activity, AlertTriangle, CheckCircle2, Factory, Gauge, IndianRupee, Timer, Wallet, MonitorSmartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { KpiCard, KpiGrid } from "@/components/common/kpi-card";
import { StatusBadge } from "@/components/common/status-badge";
import { CalendarDashboard } from "@/components/calendar/calendar-dashboard";
import { WORK_ORDERS, INVOICES, inrCompact } from "@/data/master";
import { usePendingDevicesQuery } from "@/hooks/use-erp-queries";
import { OutputChart, QualityChart, RevenueChart, UtilizationChart } from "./charts";
import { Grid, ListCard, WorkOrderTable, useRelDate } from "./widgets";

export function OwnerDashboard() {
  const rel = useRelDate();
  const { data: pending = [] } = usePendingDevicesQuery();
  const outstanding = INVOICES.filter((i) => i.status !== "PAID").reduce((s, i) => s + i.amount, 0);
  return (
    <CalendarDashboard title="Executive operations calendar">
      <KpiGrid cols={6}>
        <KpiCard label="Active work orders" value={WORK_ORDERS.filter((w) => w.status !== "COMPLETED").length} icon={Activity} hint="2 awaiting planning" />
        <KpiCard label="Completed (MTD)" value={11} icon={CheckCircle2} tone="success" trend="+3" hint="vs last month" />
        <KpiCard label="Delayed work orders" value={WORK_ORDERS.filter((w) => w.status === "DELAYED").length} icon={AlertTriangle} tone="danger" />
        <KpiCard label="Machine utilization" value="72%" icon={Gauge} tone="teal" hint="idle time 186 h this week" />
        <KpiCard label="Weekly capacity used" value="84%" icon={Factory} hint="1,208 of 1,440 machine-hours" />
        <KpiCard label="QC acceptance" value="96.4%" icon={Timer} tone="success" hint="rework 2.8% · reject 0.8%" />
        <KpiCard label="Invoiced (MTD)" value="₹61.0L" icon={IndianRupee} trend="+5.2%" />
        <KpiCard label="Payments received" value="₹49.0L" icon={Wallet} tone="success" />
        <KpiCard label="Outstanding receivables" value={inrCompact(outstanding)} icon={Wallet} tone="warning" hint="₹4.8L overdue" />
      </KpiGrid>
      <Grid><OutputChart /><UtilizationChart /></Grid>
      <Grid><RevenueChart /><QualityChart /></Grid>
      <Grid cols={3}>
        <ListCard title="Upcoming deliveries" description="Read-only executive view"
          items={WORK_ORDERS.filter((w) => Number(w.due) >= 0).sort((a, b) => Number(a.due) - Number(b.due)).slice(0, 5).map((w) => ({ key: w.id, primary: `${w.id} · ${w.title}`, secondary: w.customer, right: <span className="tabular text-xs font-medium">{rel(w.due)}</span> }))} />
        <ListCard title="Pending device approvals" description="Owner-only governance"
          items={pending.map((d) => ({ key: d.id, primary: d.name, secondary: `${d.userName} · ${d.authenticator}`, right: <Button asChild size="sm" variant="outline" className="h-7 text-xs"><Link to="/devices/$deviceId" params={{ deviceId: d.id }}><MonitorSmartphone className="size-3" />Review</Link></Button> }))} />
        <ListCard title="Urgent work order requests"
          items={WORK_ORDERS.filter((w) => w.status === "DELAYED" || w.status === "AWAITING_PLANNING").map((w) => ({ key: w.id, primary: `${w.id} · ${w.title}`, secondary: w.customer, right: <StatusBadge status={w.status} /> }))} />
      </Grid>
      <WorkOrderTable title="Work order portfolio" showValue />
    </CalendarDashboard>
  );
}
