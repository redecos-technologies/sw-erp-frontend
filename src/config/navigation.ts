import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard, CalendarDays, Clock, ListChecks, Bell, ClipboardList, Workflow, Boxes, Factory, GanttChart,
  ShieldCheck, Users, Truck, UserSquare, Cpu, Wrench, Receipt, PackageCheck, Wallet, CheckSquare, BarChart3,
  ScrollText, BrainCircuit, Building2, UserCog, Fingerprint, Lock, MonitorSmartphone,
} from "lucide-react";
import type { Role } from "@/types/erp";

const A: Role[] = ["owner", "admin", "planner", "shopfloor", "qc", "dispatch"];

export type NavTarget =
  | { kind: "path"; to: "/dashboard" | "/calendar" | "/shifts" | "/customers" | "/machines" | "/tools" | "/work-orders" | "/planning" | "/shop-floor" | "/qc" | "/invoices" | "/dispatch" | "/company" | "/users" | "/devices" | "/security" | "/sessions" }
  | { kind: "module"; module: string };

export interface NavItem { title: string; icon: LucideIcon; target: NavTarget; roles: Role[]; badge?: number; badgeTone?: "info" | "warning" }
export interface NavGroup { label: string; items: NavItem[] }

const p = (to: Extract<NavTarget, { kind: "path" }>["to"]): NavTarget => ({ kind: "path", to });
const m = (module: string): NavTarget => ({ kind: "module", module });

export const NAV: NavGroup[] = [
  { label: "Workspace", items: [
    { title: "Dashboard", icon: LayoutDashboard, target: p("/dashboard"), roles: A },
    { title: "Operations Calendar", icon: CalendarDays, target: p("/calendar"), roles: A },
    { title: "My Tasks", icon: ListChecks, target: m("tasks"), roles: A, badge: 6 },
    { title: "Notifications", icon: Bell, target: m("notifications"), roles: A, badge: 4 },
  ] },
  { label: "Manufacturing", items: [
    { title: "Work Orders", icon: ClipboardList, target: p("/work-orders"), roles: A },
    { title: "Production Planning", icon: Workflow, target: p("/planning"), roles: ["owner", "admin", "planner"] },
    { title: "Production Batches", icon: Boxes, target: m("batches"), roles: ["owner", "admin", "planner", "shopfloor", "qc"] },
    { title: "Shop Floor", icon: Factory, target: p("/shop-floor"), roles: ["owner", "admin", "shopfloor"] },
    { title: "Machine Schedule", icon: GanttChart, target: m("machine-schedule"), roles: ["owner", "admin", "planner", "shopfloor"] },
    { title: "Shift Management", icon: Clock, target: p("/shifts"), roles: ["owner", "admin"] },
    { title: "Quality Control", icon: ShieldCheck, target: p("/qc"), roles: ["owner", "admin", "qc"] },
  ] },
  { label: "Master Data", items: [
    { title: "Customers", icon: Users, target: p("/customers"), roles: ["owner", "admin", "dispatch"] },
    { title: "Suppliers", icon: Truck, target: m("suppliers"), roles: ["owner", "admin"] },
    { title: "Employees", icon: UserSquare, target: m("employees"), roles: ["owner", "admin", "planner"] },
    { title: "Machines", icon: Cpu, target: p("/machines"), roles: ["owner", "admin", "planner"] },
    { title: "Tools", icon: Wrench, target: p("/tools"), roles: ["owner", "admin", "planner"] },
  ] },
  { label: "Commercial", items: [
    { title: "Invoices", icon: Receipt, target: p("/invoices"), roles: ["owner", "admin", "dispatch"] },
    { title: "Dispatch", icon: PackageCheck, target: p("/dispatch"), roles: ["owner", "admin", "dispatch"] },
    { title: "Payments", icon: Wallet, target: m("payments"), roles: ["owner", "admin", "dispatch"] },
  ] },
  { label: "Management", items: [
    { title: "Approvals", icon: CheckSquare, target: m("approvals"), roles: ["owner", "admin"], badge: 3, badgeTone: "warning" },
    { title: "Reports", icon: BarChart3, target: m("reports"), roles: ["owner", "admin", "qc", "dispatch"] },
    { title: "Audit Logs", icon: ScrollText, target: m("audit-logs"), roles: ["owner", "admin"] },
    { title: "Intelligent Scheduling", icon: BrainCircuit, target: m("apre"), roles: ["owner", "admin", "planner"] },
  ] },
  { label: "Administration", items: [
    { title: "Company Settings", icon: Building2, target: p("/company"), roles: ["owner", "admin"] },
    { title: "User Management", icon: UserCog, target: p("/users"), roles: ["owner", "admin"] },
    { title: "Device Management", icon: MonitorSmartphone, target: p("/devices"), roles: ["owner"], badge: 3, badgeTone: "warning" },
    { title: "Security", icon: Lock, target: p("/security"), roles: A },
    { title: "Active Sessions", icon: Fingerprint, target: p("/sessions"), roles: A },
  ] },
];

export function navForRole(role: Role): NavGroup[] {
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role)) })).filter((g) => g.items.length > 0);
}

export function hrefOf(t: NavTarget) { return t.kind === "path" ? t.to : `/modules/${t.module}`; }
