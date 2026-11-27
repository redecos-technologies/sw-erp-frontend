import type { Role } from "@/types/erp";

export const ROLES: { id: Role; label: string; short: string; description: string; user: string }[] = [
  { id: "owner", label: "Owner", short: "OWN", description: "Executive oversight and company governance", user: "Rajesh Menon" },
  { id: "admin", label: "Admin", short: "ADM", description: "Daily operations, master data and approvals", user: "Priya Nair" },
  { id: "planner", label: "Programmer / Planner", short: "PLN", description: "Technical production planning", user: "Arun Kumar" },
  { id: "shopfloor", label: "Shop Floor IC", short: "SFL", description: "Assigned manufacturing operations", user: "Suresh Pillai" },
  { id: "qc", label: "Quality Control", short: "QC", description: "Inspections, acceptance, rework and rejection", user: "Deepa Varghese" },
  { id: "dispatch", label: "Dispatch / Billing", short: "DSP", description: "Invoices, dispatch and payments", user: "Vikram Shetty" },
];

export const roleLabel = (r: Role) => ROLES.find((x) => x.id === r)?.label ?? r;
export const roleUser = (r: Role) => ROLES.find((x) => x.id === r)?.user ?? "";
export const COMMERCIAL_ROLES: Role[] = ["owner", "admin", "dispatch"];
