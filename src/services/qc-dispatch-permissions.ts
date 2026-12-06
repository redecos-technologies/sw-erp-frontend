import type { Role } from "@/types/erp";
import {
  DISPATCH_MANAGE_ROLES,
  DISPATCH_READ_ROLES,
  INVOICE_MANAGE_ROLES,
  INVOICE_READ_ROLES,
  QC_INSPECT_ROLES,
  QC_READ_ROLES,
} from "@/types/qc-dispatch";

export function canReadQc(role: Role): boolean {
  return QC_READ_ROLES.includes(role);
}

export function canPerformQcInspection(role: Role): boolean {
  return QC_INSPECT_ROLES.includes(role);
}

export function canReadInvoices(role: Role): boolean {
  return INVOICE_READ_ROLES.includes(role);
}

export function canManageInvoices(role: Role): boolean {
  return INVOICE_MANAGE_ROLES.includes(role);
}

export function canReadDispatch(role: Role): boolean {
  return DISPATCH_READ_ROLES.includes(role);
}

export function canManageDispatch(role: Role): boolean {
  return DISPATCH_MANAGE_ROLES.includes(role);
}
