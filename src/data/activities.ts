import { addDays, format, getDay } from "date-fns";
import type { Activity, ActivityType, Priority, Role } from "@/types/erp";

interface Template {
  time: string; title: string; type: ActivityType; wo: string; part: string; batch: string;
  machine: string; employee: string; priority: Priority; dur: number; roles: Role[]; instructions: string;
}

const ALL_OPS: Role[] = ["owner", "admin", "planner"];
const T: Template[] = [
  { time: "06:30", title: "Rough milling – gearbox housing", type: "machining", wo: "WO-2026-001", part: "PART-001", batch: "BATCH-001", machine: "CNC-01", employee: "Suresh Pillai", priority: "high", dur: 180, roles: [...ALL_OPS, "shopfloor"], instructions: "Use fixture FX-12. Program O1021. Check datum after first piece." },
  { time: "07:00", title: "CAM programming – cavity finishing", type: "planning", wo: "WO-2026-002", part: "PART-004", batch: "—", machine: "CNC-04", employee: "Arun Kumar", priority: "high", dur: 150, roles: ALL_OPS, instructions: "Generate 5-axis finishing toolpath, stock 0.05 mm, scallop 0.003 mm." },
  { time: "08:00", title: "Intermediate QC – bracket bores", type: "inspection", wo: "WO-2026-003", part: "PART-006", batch: "BATCH-004", machine: "CMM-01", employee: "Deepa Varghese", priority: "critical", dur: 60, roles: ["owner", "admin", "qc", "planner"], instructions: "Verify bore Ø22 H7 and position tolerance 0.02 on 5 samples." },
  { time: "08:30", title: "Machine setup – turning bushings", type: "setup", wo: "WO-2026-008", part: "PART-012", batch: "BATCH-007", machine: "CNC-02", employee: "Manoj Thomas", priority: "medium", dur: 45, roles: [...ALL_OPS, "shopfloor"], instructions: "Load soft jaws SJ-40, touch-off tools T01–T06, run dry cycle." },
  { time: "09:30", title: "Finish turning – clamp jaws", type: "machining", wo: "WO-2026-004", part: "PART-008", batch: "BATCH-005", machine: "CNC-02", employee: "Suresh Pillai", priority: "high", dur: 120, roles: [...ALL_OPS, "shopfloor"], instructions: "Program O2210. Surface finish Ra 0.8. Record completed quantity only." },
  { time: "10:00", title: "Invoice approval – INV-2026-002", type: "approval", wo: "WO-2026-004", part: "PART-008", batch: "BATCH-005", machine: "—", employee: "Priya Nair", priority: "high", dur: 15, roles: ["owner", "admin", "dispatch"], instructions: "Review final-QC-accepted quantity (400 pcs) against invoice lines." },
  { time: "10:30", title: "Final QC – clamp jaws", type: "inspection", wo: "WO-2026-004", part: "PART-009", batch: "BATCH-006", machine: "CMM-01", employee: "Deepa Varghese", priority: "critical", dur: 90, roles: ["owner", "admin", "qc"], instructions: "AQL 1.0 sampling. Outcome: ACCEPTED, REWORK or REJECTED." },
  { time: "11:00", title: "Wire EDM – core inserts", type: "machining", wo: "WO-2026-002", part: "PART-005", batch: "BATCH-003", machine: "WEDM-01", employee: "Ravi Krishnan", priority: "medium", dur: 240, roles: [...ALL_OPS, "shopfloor"], instructions: "Wire Ø0.25 brass, 3 skim passes, taper 1.5°." },
  { time: "11:30", title: "Prepare invoice – gearbox batch 1", type: "invoice", wo: "WO-2026-001", part: "PART-001", batch: "BATCH-001", machine: "—", employee: "Vikram Shetty", priority: "medium", dur: 30, roles: ["owner", "admin", "dispatch"], instructions: "Invoice 160 final-QC-accepted pieces only." },
  { time: "13:00", title: "Rework – bracket deburring", type: "rework", wo: "WO-2026-003", part: "PART-007", batch: "BATCH-004R", machine: "CNC-03", employee: "Anil Joseph", priority: "high", dur: 90, roles: [...ALL_OPS, "shopfloor", "qc"], instructions: "Deburr edges per QC note QN-118, resubmit for inspection." },
  { time: "14:00", title: "Dispatch – MedTech consignment", type: "dispatch", wo: "WO-2026-004", part: "PART-008", batch: "BATCH-005", machine: "—", employee: "Vikram Shetty", priority: "high", dur: 60, roles: ["owner", "admin", "dispatch"], instructions: "Vehicle KL-07-CD-4410. Attach invoice and QC certificate." },
  { time: "14:30", title: "Preventive maintenance – grinder", type: "maintenance", wo: "—", part: "—", batch: "—", machine: "GRN-01", employee: "Ravi Krishnan", priority: "low", dur: 120, roles: ALL_OPS, instructions: "Spindle bearing check, coolant change, way lube top-up." },
  { time: "15:00", title: "Drilling & tapping – valve bodies", type: "machining", wo: "WO-2026-005", part: "PART-010", batch: "BATCH-008", machine: "CNC-03", employee: "Manoj Thomas", priority: "medium", dur: 150, roles: [...ALL_OPS, "shopfloor"], instructions: "TOOL-004 and TOOL-005. Check thread with M10 gauge every 20 pcs." },
  { time: "16:00", title: "Payment follow-up – INV-2026-004", type: "payment", wo: "WO-2026-003", part: "—", batch: "—", machine: "—", employee: "Vikram Shetty", priority: "high", dur: 20, roles: ["owner", "admin", "dispatch"], instructions: "Invoice overdue. Confirm remittance date with accounts payable." },
  { time: "16:30", title: "Production plan review – WO-2026-005", type: "planning", wo: "WO-2026-005", part: "PART-011", batch: "—", machine: "CNC-01", employee: "Arun Kumar", priority: "medium", dur: 60, roles: ALL_OPS, instructions: "Sequence ops 10–40, allocate machines and tooling." },
  { time: "17:30", title: "Dispatch approval – DSP-2026-014", type: "approval", wo: "WO-2026-001", part: "PART-002", batch: "BATCH-002", machine: "—", employee: "Priya Nair", priority: "medium", dur: 10, roles: ["owner", "admin", "dispatch"], instructions: "Requested by Vikram Shetty. Requester cannot self-approve." },
];

const PEOPLE = ["Priya Nair", "Arun Kumar", "Suresh Pillai"];

/** Deterministic, date-relative activities from 3 weeks back to 4 weeks ahead. */
export function buildActivities(today: Date): Activity[] {
  const out: Activity[] = [];
  for (let d = -21; d <= 28; d++) {
    const date = addDays(today, d);
    const dow = getDay(date);
    const key = format(date, "yyyy-MM-dd");
    T.forEach((t, i) => {
      if (dow === 0 && i % 3 !== 0) return; // light Sunday
      if (((d + 30) * 3 + i) % 5 === 0) return; // vary day density
      let status: Activity["status"];
      if (d < 0) status = (d * 7 + i) % 9 === 0 ? "delayed" : "completed";
      else if (d === 0) status = i < 4 ? "completed" : i < 7 ? (i === 5 ? "delayed" : "in_progress") : "scheduled";
      else status = "scheduled";
      if (t.type === "approval" && d >= 0 && status !== "completed") status = "pending_approval";
      out.push({
        id: `ACT-${key.replace(/-/g, "")}-${String(i + 1).padStart(2, "0")}`,
        date: key, time: t.time, title: t.title, type: t.type, workOrder: t.wo, part: t.part, batch: t.batch,
        machine: t.machine, employee: t.employee, priority: t.priority, durationMin: t.dur, status, roles: t.roles,
        instructions: t.instructions,
        history: [
          { at: `${key} ${t.time}`, by: PEOPLE[i % 3] ?? "System", note: "Activity scheduled from production plan" },
          ...(status !== "scheduled" ? [{ at: `${key} ${t.time}`, by: t.employee, note: status === "delayed" ? "Marked delayed — waiting on material / tooling" : "Status updated" }] : []),
        ],
      });
    });
  }
  return out;
}
