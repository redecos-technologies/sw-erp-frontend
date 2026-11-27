import { FileText, FilePen, Hourglass, CheckCircle2, Truck, PackageCheck, Wallet, AlertTriangle, Info } from "lucide-react";
import { KpiCard, KpiGrid } from "@/components/common/kpi-card";
import { StatusBadge } from "@/components/common/status-badge";
import { CalendarDashboard } from "@/components/calendar/calendar-dashboard";
import { RevenueChart } from "./charts";
import { Grid, InvoiceTable, ListCard } from "./widgets";

export function DispatchDashboard() {
  return (
    <CalendarDashboard title="Weekly commercial calendar">
      <KpiGrid cols={6}>
        <KpiCard label="Invoice-eligible batches" value={3} icon={FileText} tone="teal" hint="final-QC accepted" />
        <KpiCard label="Draft invoices" value={1} icon={FilePen} />
        <KpiCard label="Pending invoice approvals" value={1} icon={Hourglass} tone="warning" />
        <KpiCard label="Approved invoices" value={1} icon={CheckCircle2} tone="success" />
        <KpiCard label="Pending dispatches" value={2} icon={Truck} tone="warning" hint="1 awaiting approval" />
        <KpiCard label="Today's deliveries" value={1} icon={PackageCheck} />
        <KpiCard label="Payments received (MTD)" value="₹49.0L" icon={Wallet} tone="success" />
        <KpiCard label="Outstanding" value="₹26.0L" icon={Wallet} />
        <KpiCard label="Overdue invoices" value={1} icon={AlertTriangle} tone="danger" hint="INV-2026-004" />
      </KpiGrid>
      <div className="flex items-start gap-2 rounded-md border border-primary/20 bg-primary/5 px-3 py-2 text-xs text-primary">
        <Info className="mt-0.5 size-3.5 shrink-0" />Invoices and dispatches you raise are approved by an Admin. Commercial self-approval is not permitted.
      </div>
      <Grid>
        <ListCard title="Invoice-eligible batches" items={[
          { key: "e1", primary: "BATCH-006 · Clamp jaws · 400 pcs", secondary: "WO-2026-004 · Final QC accepted", right: <StatusBadge status="ACCEPTED" /> },
          { key: "e2", primary: "BATCH-001 · Gearbox housing · 160 pcs", secondary: "WO-2026-001 · Final QC accepted", right: <StatusBadge status="ACCEPTED" /> },
          { key: "e3", primary: "BATCH-003 · Core inserts · 1 set", secondary: "WO-2026-002 · Final QC accepted", right: <StatusBadge status="ACCEPTED" /> },
        ]} />
        <RevenueChart />
      </Grid>
      <InvoiceTable title="Invoices" />
    </CalendarDashboard>
  );
}
