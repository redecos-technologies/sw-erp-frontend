import type { CustomerListPagination, WorkOrderUnitOfMeasure } from "@/types/api";
import type { Role } from "@/types/erp";

// ---------------------------------------------------------------------------
// Module A — Individual-Piece QC Management Types
// ---------------------------------------------------------------------------

export type QcPieceStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "REWORK";
export type QcInspectionOutcome = "ACCEPTED" | "REJECTED" | "REWORK";

export type QcStatus =
  | "PENDING_QC"
  | "PARTIALLY_ACCEPTED"
  | "ACCEPTED"
  | "REWORK_PENDING"
  | "REJECTED";

export interface QcPieceInspectionRecord {
  id: string;
  qcSubmissionId: string;
  qcPieceId: string;
  pieceCode: string;
  workOrderId: string;
  workOrderPartId: string;
  cycleNumber: number;
  previousStatus: "PENDING" | "REWORK";
  outcome: QcInspectionOutcome;
  remarks: string | null;
  inspectedBy: string;
  inspectedAt: string; // ISO 8601 timestamp
}

export interface QcPieceRecord {
  id: string;
  qcSubmissionId: string;
  workOrderId: string;
  workOrderPartId: string;
  pieceSequence: number;
  pieceCode: string;
  currentStatus: QcPieceStatus;
  inspectionCount: number;
  isInvoiced: boolean;
  invoicedAt: string | null;
  invoiceReference: string | null;
  lastInspectedBy: string | null;
  lastInspectedAt: string | null;
  lastRemarks: string | null;
  previousInspection: QcPieceInspectionRecord | null;
  history: QcPieceInspectionRecord[];
}

export interface QcSubmissionRecord {
  id: string;
  workOrderId: string;
  workOrderNumber: string;
  customerId: string | null;
  customerCode: string | null;
  customerName: string | null;
  workOrderPartId: string;
  partNumber: string;
  partDescription: string;
  unitOfMeasure: WorkOrderUnitOfMeasure;
  totalQuantity: number;
  submittedQuantity: number;
  inspectedQuantity: number;
  pendingQuantity: number;
  acceptedQuantity: number;
  rejectedQuantity: number;
  reworkQuantity: number;
  eligibleForInvoiceQuantity: number;
  invoicedQuantity: number;
  qcStatus: QcStatus;
  submissionDate: string; // YYYY-MM-DD
  notes: string | null;
  updatedAt: string;
}

export interface QcSubmissionDetail extends QcSubmissionRecord {
  pieces: QcPieceRecord[];
  history: QcPieceInspectionRecord[];
}

export interface QcDashboardSummary {
  pendingQcCount: number;
  fullyAcceptedCount: number;
  partiallyAcceptedCount: number;
  reworkPendingCount: number;
  rejectedCount: number;
  totalSubmittedPieces: number;
  totalPendingPieces: number;
  totalAcceptedPieces: number;
  totalReworkPieces: number;
  totalRejectedPieces: number;
}

export interface ListQcSubmissionsQuery {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  status?: QcStatus | "ALL" | undefined;
  workOrderId?: string | undefined;
}

export interface ListQcSubmissionsResponse {
  items: QcSubmissionRecord[];
  pagination: CustomerListPagination;
}

export interface CreateQcSubmissionRequest {
  workOrderId: string;
  workOrderPartId: string;
  submittedQuantity: number;
  submissionDate?: string | undefined;
  notes?: string | null | undefined;
}

export interface InspectQcPieceRequest {
  qcPieceId: string;
  outcome: QcInspectionOutcome;
  remarks?: string | undefined;
  inspectedBy: string;
}

// ---------------------------------------------------------------------------
// Module B — Invoice / Billing Types
// ---------------------------------------------------------------------------

export type InvoiceStatus = "DRAFT" | "GENERATED" | "CANCELLED";
export type InvoiceCreationMode = "PART_WISE" | "FULL_WORK_ORDER";

export interface InvoiceItemRecord {
  id: string;
  invoiceId: string;
  workOrderId: string;
  workOrderPartId: string;
  partNumber: string;
  partDescription: string;
  unitOfMeasure: WorkOrderUnitOfMeasure;
  invoicedQuantity: number;
  claimedPieceIds: string[];
  claimedPieceCodes: string[];
  unitPrice: number;
  lineTotal: number;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  workOrderId: string;
  workOrderNumber: string;
  customerId: string;
  customerCode: string;
  customerName: string;
  creationMode: InvoiceCreationMode;
  invoiceDate: string; // YYYY-MM-DD
  totalQuantity: number;
  totalAmount: number;
  status: InvoiceStatus;
  notes: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceListItem extends InvoiceRecord {
  partCount: number;
  dispatchId: string | null;
  dispatchNumber: string | null;
  dispatchStatus: DispatchStatus | null;
}

export interface InvoiceDetail extends InvoiceRecord {
  items: InvoiceItemRecord[];
  dispatch: DispatchRecord | null;
}

export interface InvoiceEligiblePart {
  qcSubmissionId: string;
  workOrderId: string;
  workOrderNumber: string;
  customerId: string | null;
  customerCode: string | null;
  customerName: string | null;
  workOrderPartId: string;
  partNumber: string;
  partDescription: string;
  unitOfMeasure: WorkOrderUnitOfMeasure;
  qcStatus: QcStatus;
  totalOrderQuantity: number;
  submittedQuantity: number;
  acceptedQuantity: number;
  rejectedQuantity: number;
  reworkQuantity: number;
  pendingQcQuantity: number;
  alreadyInvoicedQuantity: number;
  remainingEligibleQuantity: number;
  eligiblePieceIds: string[];
  eligiblePieceCodes: string[];
  defaultUnitPrice: number;
}

export interface CreateInvoiceLineInput {
  workOrderPartId: string;
  invoicedQuantity: number;
  claimedPieceIds?: string[] | undefined;
  unitPrice: number;
}

export interface CreateInvoiceRequest {
  workOrderId: string;
  creationMode: InvoiceCreationMode;
  invoiceDate: string;
  status: "DRAFT" | "GENERATED";
  notes?: string | undefined;
  createdBy: string;
  items: CreateInvoiceLineInput[];
}

export type InvoiceSortField = "invoiceNumber" | "invoiceDate" | "totalAmount" | "createdAt";

export interface ListInvoicesQuery {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  status?: InvoiceStatus | "ALL" | undefined;
  dispatchStatus?: DispatchStatus | "NOT_CREATED" | "ALL" | undefined;
  sortBy?: InvoiceSortField | undefined;
  sortOrder?: "asc" | "desc" | undefined;
}

export interface ListInvoicesResponse {
  items: InvoiceListItem[];
  pagination: CustomerListPagination;
}

export interface InvoiceDashboardSummary {
  totalInvoices: number;
  draftInvoices: number;
  generatedInvoices: number;
  pendingDispatchInvoices: number;
  dispatchedInvoices: number;
}

// ---------------------------------------------------------------------------
// Module C — Dispatch Management Types
// ---------------------------------------------------------------------------

export type DispatchStatus = "PENDING" | "READY_FOR_DISPATCH" | "DISPATCHED" | "DELIVERED";

export interface DispatchStatusHistoryRecord {
  id: string;
  dispatchId: string;
  fromStatus: DispatchStatus | null;
  toStatus: DispatchStatus;
  changedBy: string;
  changedAt: string;
  remarks: string | null;
}

export interface DispatchRecord {
  id: string;
  dispatchNumber: string;
  invoiceId: string;
  invoiceNumber: string;
  workOrderId: string;
  workOrderNumber: string;
  customerId: string;
  customerCode: string;
  customerName: string;
  dispatchDate: string; // YYYY-MM-DD
  dispatchReferenceNumber: string | null;
  transportDetails: string | null;
  remarks: string | null;
  status: DispatchStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type DispatchListItem = DispatchRecord;

export interface DispatchDetail extends DispatchRecord {
  invoice: InvoiceRecord;
  items: InvoiceItemRecord[];
  history: DispatchStatusHistoryRecord[];
}

export interface ListDispatchesQuery {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  status?: DispatchStatus | "ALL" | undefined;
  sortBy?: "dispatchNumber" | "dispatchDate" | "createdAt" | "status" | undefined;
  sortOrder?: "asc" | "desc" | undefined;
}

export interface ListDispatchesResponse {
  items: DispatchListItem[];
  pagination: CustomerListPagination;
}

export interface DispatchDashboardSummary {
  pendingCount: number;
  readyForDispatchCount: number;
  dispatchedCount: number;
  deliveredCount: number;
}

export interface CreateDispatchRequest {
  invoiceId: string;
  dispatchDate: string;
  dispatchReferenceNumber?: string | undefined;
  transportDetails?: string | undefined;
  remarks?: string | undefined;
  createdBy: string;
}

export interface UpdateDispatchStatusRequest {
  dispatchId: string;
  nextStatus: DispatchStatus;
  dispatchReferenceNumber?: string | undefined;
  transportDetails?: string | undefined;
  remarks?: string | undefined;
  changedBy: string;
}

export interface QcDispatchCapabilities {
  canReadQc: (role: Role) => boolean;
  canPerformQcInspection: (role: Role) => boolean;
  canReadInvoices: (role: Role) => boolean;
  canManageInvoices: (role: Role) => boolean;
  canReadDispatch: (role: Role) => boolean;
  canManageDispatch: (role: Role) => boolean;
}

export const QC_READ_ROLES: readonly Role[] = ["owner", "admin", "qc"];
export const QC_INSPECT_ROLES: readonly Role[] = ["qc"];
export const INVOICE_READ_ROLES: readonly Role[] = ["owner", "admin", "dispatch"];
export const INVOICE_MANAGE_ROLES: readonly Role[] = ["dispatch"];
export const DISPATCH_READ_ROLES: readonly Role[] = ["owner", "admin", "dispatch"];
export const DISPATCH_MANAGE_ROLES: readonly Role[] = ["dispatch"];
