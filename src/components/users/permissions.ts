import type { ErpUser, Role } from "@/types/erp";

export const EMPLOYEE_ROLES: Role[] = ["planner", "shopfloor", "qc", "dispatch"];

/** Owner manages Admins and employees; Admin manages employees with roles 3–6 only; nobody manages the Owner here. */
export function canManage(actor: Role, target: Pick<ErpUser, "role">) {
  if (target.role === "owner") return false;
  if (actor === "owner") return true;
  return actor === "admin" && EMPLOYEE_ROLES.includes(target.role);
}
