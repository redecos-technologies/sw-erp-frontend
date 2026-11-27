import { CheckCircle2, ClipboardCheck, Clock, Layers, RotateCcw, XCircle, Lock } from "lucide-react";
import { KpiCard, KpiGrid } from "@/components/common/kpi-card";
import { StatusBadge } from "@/components/common/status-badge";
import { CalendarDashboard } from "@/components/calendar/calendar-dashboard";
import { QualityChart } from "./charts";
import { Grid, ListCard } from "./widgets";

const HISTORY = [
  { id: "QC-2026-0412", batch: "BATCH-006", stage: "Final", qty: 400, result: "ACCEPTED", by: "Deepa Varghese" },
  { id: "QC-2026-0411", batch: "BATCH-004", stage: "Intermediate", qty: 36, result: "REWORK", by: "Deepa Varghese" },
  { id: "QC-2026-0409", batch: "BATCH-009", stage: "Intermediate", qty: 8, result: "REJECTED", by: "Deepa Varghese" },
  { id: "QC-2026-0405", batch: "BATCH-001", stage: "Intermediate", qty: 80, result: "ACCEPTED", by: "Deepa Varghese" },
];

export function QcDashboard() {
  return (
    <CalendarDashboard title="Weekly inspection calendar">
      <KpiGrid cols={6}>
        <KpiCard label="Intermediate inspections" value={4} icon={Layers} />
        <KpiCard label="Final inspections" value={2} icon={ClipboardCheck} tone="teal" />
        <KpiCard label="Accepted batches (wk)" value={7} icon={CheckCircle2} tone="success" />
        <KpiCard label="Rework batches" value={2} icon={RotateCcw} tone="warning" />
        <KpiCard label="Rejected batches" value={1} icon={XCircle} tone="danger" />
        <KpiCard label="Overdue inspections" value={1} icon={Clock} tone="danger" />
        <KpiCard label="Acceptance rate" value="96.4%" icon={CheckCircle2} tone="success" trend="+0.7pt" hint="vs W47" />
      </KpiGrid>
      <Grid>
        <QualityChart />
        <ListCard title="Today's inspection queue" description="Outcomes: ACCEPTED · REWORK · REJECTED" items={[
          { key: "q1", primary: "BATCH-004 · Bracket bores Ø22 H7", secondary: "Intermediate · WO-2026-003 · 5 samples", right: <StatusBadge status="in_progress" /> },
          { key: "q2", primary: "BATCH-006 · Clamp jaws", secondary: "Final · WO-2026-004 · AQL 1.0", right: <StatusBadge status="scheduled" /> },
          { key: "q3", primary: "BATCH-004R · Rework re-inspection", secondary: "Intermediate · WO-2026-003", right: <StatusBadge status="scheduled" /> },
          { key: "q4", primary: "BATCH-002 · Gearbox covers", secondary: "Final · WO-2026-001 · overdue 1 day", right: <StatusBadge status="delayed" /> },
        ]} />
      </Grid>
      <ListCard title="Inspection history" description="Immutable record — historical inspections cannot be edited or deleted"
        items={HISTORY.map((h) => ({ key: h.id, primary: <span><span className="font-mono">{h.id}</span> · {h.batch} · {h.stage} · {h.qty} pcs</span>, secondary: <span className="inline-flex items-center gap-1"><Lock className="size-3" />{h.by}{h.stage === "Final" && h.result === "ACCEPTED" ? " · unlocks invoicing" : ""}</span>, right: <StatusBadge status={h.result} /> }))} />
    </CalendarDashboard>
  );
}
