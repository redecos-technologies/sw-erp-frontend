import { addDays, format } from "date-fns";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { Section } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { useErp } from "@/context/erp-context";
import { INVOICES, MACHINES, WORK_ORDERS, inr } from "@/data/master";
import type { WorkOrder } from "@/types/erp";

export function useRelDate() {
  const { today } = useErp();
  return (off: string) => format(addDays(today, Number(off)), "d MMM");
}

const th = "h-8 px-3 text-[11px] font-semibold uppercase tracking-wide whitespace-nowrap";
const td = "px-3 py-2 text-xs";

export function WorkOrderTable({ title, filter, showCustomer = true, showValue = false }: { title: string; filter?: (w: WorkOrder) => boolean; showCustomer?: boolean; showValue?: boolean }) {
  const rel = useRelDate();
  const rows = filter ? WORK_ORDERS.filter(filter) : WORK_ORDERS;
  return (
    <Section title={title} description={`${rows.length} work orders`} actions={<Link to="/modules/$module" params={{ module: "work-orders" }} className="text-xs font-medium text-primary hover:underline">View all</Link>}>
      <div className="overflow-x-auto"><Table>
        <TableHeader><TableRow className="bg-muted/50 hover:bg-muted/50">
          <TableHead className={th}>Work order</TableHead>{showCustomer && <TableHead className={th}>Customer</TableHead>}<TableHead className={th}>Description</TableHead>
          <TableHead className={th}>Qty</TableHead><TableHead className={th}>Due</TableHead><TableHead className={th}>Progress</TableHead>{showValue && <TableHead className={th}>Value</TableHead>}<TableHead className={th}>Status</TableHead>
        </TableRow></TableHeader>
        <TableBody>{rows.map((w) => (
          <TableRow key={w.id}>
            <TableCell className={`${td} font-mono text-[11px] font-medium text-primary`}>{w.id}</TableCell>
            {showCustomer && <TableCell className={`${td} whitespace-nowrap`}>{w.customer}</TableCell>}
            <TableCell className={`${td} max-w-[200px] truncate`}>{w.title}</TableCell>
            <TableCell className={`${td} tabular`}>{w.qty}</TableCell>
            <TableCell className={`${td} tabular whitespace-nowrap`}>{rel(w.due)}</TableCell>
            <TableCell className={`${td} min-w-[110px]`}><div className="flex items-center gap-2"><Progress value={w.progress} className="h-1.5" /><span className="tabular w-8 text-[11px] text-muted-foreground">{w.progress}%</span></div></TableCell>
            {showValue && <TableCell className={`${td} tabular whitespace-nowrap`}>{inr(w.value)}</TableCell>}
            <TableCell className={td}><StatusBadge status={w.status} /></TableCell>
          </TableRow>))}</TableBody>
      </Table></div>
    </Section>
  );
}

export function MachineStatusList({ title = "Machine availability" }: { title?: string }) {
  return (
    <Section title={title} description={`${MACHINES.filter((m) => m.status === "RUNNING").length} of ${MACHINES.length} running`}>
      <ul className="divide-y">{MACHINES.map((m) => (
        <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2">
          <div className="min-w-0"><p className="truncate text-xs font-medium"><span className="font-mono">{m.id}</span> · {m.name}</p>
            <div className="mt-1 flex items-center gap-2"><Progress value={m.utilization} className="h-1" /><span className="tabular text-[10px] text-muted-foreground">{m.utilization}%</span></div></div>
          <StatusBadge status={m.status} />
        </li>))}</ul>
    </Section>
  );
}

export function InvoiceTable({ title, filter }: { title: string; filter?: (s: string) => boolean }) {
  const rel = useRelDate();
  const rows = filter ? INVOICES.filter((i) => filter(i.status)) : INVOICES;
  return (
    <Section title={title}>
      <div className="overflow-x-auto"><Table>
        <TableHeader><TableRow className="bg-muted/50 hover:bg-muted/50">{["Invoice", "Work order", "Customer", "Amount", "Due", "Status"].map((h) => <TableHead key={h} className={th}>{h}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{rows.map((i) => (
          <TableRow key={i.id}>
            <TableCell className={`${td} font-mono text-[11px] font-medium text-primary`}>{i.id}</TableCell>
            <TableCell className={`${td} font-mono text-[11px]`}>{i.wo}</TableCell>
            <TableCell className={`${td} whitespace-nowrap`}>{i.customer}</TableCell>
            <TableCell className={`${td} tabular whitespace-nowrap font-medium`}>{inr(i.amount)}</TableCell>
            <TableCell className={`${td} tabular`}>{rel(i.due)}</TableCell>
            <TableCell className={td}><StatusBadge status={i.status} /></TableCell>
          </TableRow>))}</TableBody>
      </Table></div>
    </Section>
  );
}

export function ListCard({ title, description, items }: { title: string; description?: string; items: { key: string; primary: ReactNode; secondary?: ReactNode; right?: ReactNode }[] }) {
  return (
    <Section title={title} {...(description ? { description } : {})}>
      <ul className="divide-y">{items.map((i) => (
        <li key={i.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2">
          <div className="min-w-0"><p className="truncate text-xs font-medium">{i.primary}</p>{i.secondary && <p className="truncate text-[11px] text-muted-foreground">{i.secondary}</p>}</div>
          {i.right}
        </li>))}</ul>
    </Section>
  );
}

export function Grid({ children, cols = 2 }: { children: ReactNode; cols?: 2 | 3 }) {
  return <div className={cols === 3 ? "grid gap-4 lg:grid-cols-2 xl:grid-cols-3" : "grid gap-4 lg:grid-cols-2"}>{children}</div>;
}
