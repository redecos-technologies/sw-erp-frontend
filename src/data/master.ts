import type { Machine, WorkOrder } from "@/types/erp";

export const CUSTOMERS = [
  { id: "CUST-001", name: "Bharat Auto Components Ltd." },
  { id: "CUST-002", name: "Kerala Polymers & Moulds" },
  { id: "CUST-003", name: "Southern Aero Systems" },
  { id: "CUST-004", name: "MedTech Devices India" },
  { id: "CUST-005", name: "Coastal Pumps & Valves" },
];

export const MACHINES: Machine[] = [
  { id: "CNC-01", name: "Haas VF-2 VMC", type: "Vertical Machining", status: "RUNNING", utilization: 86 },
  { id: "CNC-02", name: "DMG Mori NLX 2500", type: "CNC Turning", status: "RUNNING", utilization: 78 },
  { id: "CNC-03", name: "Mazak VCN-530C", type: "Vertical Machining", status: "SETUP", utilization: 64 },
  { id: "CNC-04", name: "Makino F5", type: "Die & Mould VMC", status: "RUNNING", utilization: 91 },
  { id: "EDM-01", name: "Sodick AG60L", type: "Sinker EDM", status: "IDLE", utilization: 42 },
  { id: "WEDM-01", name: "Fanuc Robocut α-C400", type: "Wire EDM", status: "RUNNING", utilization: 73 },
  { id: "GRN-01", name: "Okamoto ACC-63", type: "Surface Grinder", status: "MAINTENANCE", utilization: 18 },
];

export const TOOLS = [
  { id: "TOOL-001", name: "Ø10 Carbide End Mill 4F" },
  { id: "TOOL-002", name: "Ø6 Ball Nose TiAlN" },
  { id: "TOOL-003", name: "CNMG 120408 Insert" },
  { id: "TOOL-004", name: "Ø8.5 Drill HSS-Co" },
  { id: "TOOL-005", name: "M10 Spiral Tap" },
  { id: "TOOL-006", name: "Ø50 Face Mill" },
];

export const EMPLOYEES = ["Suresh Pillai", "Manoj Thomas", "Anil Joseph", "Ravi Krishnan", "Deepa Varghese", "Arun Kumar", "Vikram Shetty", "Priya Nair"];

export const WORK_ORDERS: WorkOrder[] = [
  { id: "WO-2026-001", customer: "Bharat Auto Components Ltd.", title: "Gearbox housing machining", parts: 3, qty: 400, due: "+3", status: "IN_PRODUCTION", progress: 68, value: 1840000 },
  { id: "WO-2026-002", customer: "Kerala Polymers & Moulds", title: "Injection mould core & cavity", parts: 2, qty: 2, due: "+9", status: "IN_PRODUCTION", progress: 42, value: 3250000 },
  { id: "WO-2026-003", customer: "Southern Aero Systems", title: "Aluminium bracket set", parts: 4, qty: 1200, due: "+1", status: "DELAYED", progress: 81, value: 960000 },
  { id: "WO-2026-004", customer: "MedTech Devices India", title: "Surgical clamp jaws", parts: 2, qty: 800, due: "+6", status: "QC", progress: 92, value: 720000 },
  { id: "WO-2026-005", customer: "Coastal Pumps & Valves", title: "Impeller & valve body", parts: 3, qty: 250, due: "+14", status: "AWAITING_PLANNING", progress: 0, value: 1380000 },
  { id: "WO-2026-006", customer: "Bharat Auto Components Ltd.", title: "Brake caliper fixtures", parts: 1, qty: 20, due: "+18", status: "AWAITING_PLANNING", progress: 0, value: 410000 },
  { id: "WO-2026-007", customer: "Southern Aero Systems", title: "Titanium bushings", parts: 1, qty: 600, due: "-4", status: "COMPLETED", progress: 100, value: 890000 },
  { id: "WO-2026-008", customer: "MedTech Devices India", title: "Implant trial housings", parts: 2, qty: 300, due: "+11", status: "PLANNED", progress: 8, value: 1120000 },
];

export const PARTS: Record<string, string[]> = {
  "WO-2026-001": ["PART-001", "PART-002", "PART-003"],
  "WO-2026-002": ["PART-004", "PART-005"],
  "WO-2026-003": ["PART-006", "PART-007"],
  "WO-2026-004": ["PART-008", "PART-009"],
  "WO-2026-008": ["PART-012", "PART-013"],
};

export const INVOICES = [
  { id: "INV-2026-001", wo: "WO-2026-007", customer: "Southern Aero Systems", amount: 890000, status: "PAID", due: "-2" },
  { id: "INV-2026-002", wo: "WO-2026-004", customer: "MedTech Devices India", amount: 360000, status: "PENDING_APPROVAL", due: "+12" },
  { id: "INV-2026-003", wo: "WO-2026-001", customer: "Bharat Auto Components Ltd.", amount: 920000, status: "APPROVED", due: "+20" },
  { id: "INV-2026-004", wo: "WO-2026-003", customer: "Southern Aero Systems", amount: 480000, status: "OVERDUE", due: "-6" },
  { id: "INV-2026-005", wo: "WO-2026-002", customer: "Kerala Polymers & Moulds", amount: 1625000, status: "DRAFT", due: "+30" },
];

export const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
export const inrCompact = (n: number) => `₹${(n / 100000).toFixed(1)}L`;
