import { getQcDispatchStore } from "@/services/qc-dispatch-store";
import type {
  CreateDispatchRequest,
  DispatchDashboardSummary,
  DispatchDetail,
  DispatchRecord,
  DispatchStatus,
  DispatchStatusHistoryRecord,
  InvoiceRecord,
  ListDispatchesQuery,
  ListDispatchesResponse,
  UpdateDispatchStatusRequest,
} from "@/types/qc-dispatch";

const NEXT_STATUS_TRANSITION: Record<DispatchStatus, DispatchStatus | null> = {
  PENDING: "READY_FOR_DISPATCH",
  READY_FOR_DISPATCH: "DISPATCHED",
  DISPATCHED: "DELIVERED",
  DELIVERED: null,
};

export function getAllowedNextDispatchStatus(current: DispatchStatus): DispatchStatus | null {
  return NEXT_STATUS_TRANSITION[current];
}

export async function listInvoicesEligibleForDispatch(): Promise<InvoiceRecord[]> {
  const { invoices, dispatches } = getQcDispatchStore();
  const dispatchedInvoiceIds = new Set(dispatches.map((d) => d.invoiceId));
  return invoices
    .filter((inv) => inv.status === "GENERATED" && !dispatchedInvoiceIds.has(inv.id))
    .map((inv) => ({ ...inv }));
}

export async function listDispatches(
  query: ListDispatchesQuery = {},
): Promise<ListDispatchesResponse> {
  const { dispatches } = getQcDispatchStore();
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const search = query.search?.trim().toLowerCase() ?? "";

  const filtered = dispatches.filter((dsp) => {
    if (query.status && query.status !== "ALL" && dsp.status !== query.status) {
      return false;
    }
    if (search) {
      const hay = [
        dsp.dispatchNumber,
        dsp.invoiceNumber,
        dsp.workOrderNumber,
        dsp.customerName,
        dsp.dispatchReferenceNumber ?? "",
        dsp.transportDetails ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const totalItems = sorted.length;
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);
  const start = (page - 1) * limit;

  return {
    items: sorted.slice(start, start + limit).map((d) => ({ ...d })),
    pagination: { page, limit, totalItems, totalPages },
  };
}

export async function getDispatchSummary(): Promise<DispatchDashboardSummary> {
  const { dispatches } = getQcDispatchStore();
  return {
    pendingCount: dispatches.filter((d) => d.status === "PENDING").length,
    readyForDispatchCount: dispatches.filter((d) => d.status === "READY_FOR_DISPATCH").length,
    dispatchedCount: dispatches.filter((d) => d.status === "DISPATCHED").length,
    deliveredCount: dispatches.filter((d) => d.status === "DELIVERED").length,
  };
}

export async function getDispatchDetail(dispatchId: string): Promise<DispatchDetail | null> {
  const { dispatches, invoices, invoiceItems, dispatchHistory } = getQcDispatchStore();
  const dsp = dispatches.find((d) => d.id === dispatchId);
  if (!dsp) return null;

  const invoice = invoices.find((inv) => inv.id === dsp.invoiceId);
  if (!invoice) return null;

  return {
    ...dsp,
    invoice: { ...invoice },
    items: invoiceItems
      .filter((item) => item.invoiceId === invoice.id)
      .map((item) => ({ ...item })),
    history: dispatchHistory
      .filter((h) => h.dispatchId === dsp.id)
      .sort((a, b) => b.changedAt.localeCompare(a.changedAt))
      .map((h) => ({ ...h })),
  };
}

export async function createDispatch(input: CreateDispatchRequest): Promise<DispatchDetail> {
  const store = getQcDispatchStore();
  const invoice = store.invoices.find((inv) => inv.id === input.invoiceId);
  if (!invoice) {
    throw new Error("Referenced invoice was not found.");
  }
  if (invoice.status !== "GENERATED") {
    throw new Error(
      `Dispatch can only be created from a GENERATED invoice (current status: ${invoice.status}).`,
    );
  }
  const existing = store.dispatches.find((dsp) => dsp.invoiceId === invoice.id);
  if (existing) {
    throw new Error(
      `Dispatch ${existing.dispatchNumber} already exists for invoice ${invoice.invoiceNumber}. Duplicate dispatch creation is not allowed.`,
    );
  }
  if (!input.dispatchDate.trim()) {
    throw new Error("Dispatch date is required.");
  }

  const seq = store.nextDispatchSeq;
  store.nextDispatchSeq += 1;
  const histSeq = store.nextDispatchHistorySeq;
  store.nextDispatchHistorySeq += 1;

  const dispatchId = `dsp-${seq}`;
  const dispatchNumber = `DSP-${String(seq).padStart(6, "0")}`;
  const now = new Date().toISOString();

  const record: DispatchRecord = {
    id: dispatchId,
    dispatchNumber,
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    workOrderId: invoice.workOrderId,
    workOrderNumber: invoice.workOrderNumber,
    customerId: invoice.customerId,
    customerCode: invoice.customerCode,
    customerName: invoice.customerName,
    dispatchDate: input.dispatchDate,
    dispatchReferenceNumber: input.dispatchReferenceNumber?.trim() || null,
    transportDetails: input.transportDetails?.trim() || null,
    remarks: input.remarks?.trim() || null,
    status: "PENDING",
    createdBy: input.createdBy.trim() || "Dispatch / Billing",
    createdAt: now,
    updatedAt: now,
  };

  const historyEntry: DispatchStatusHistoryRecord = {
    id: `dsp-hist-${histSeq}`,
    dispatchId,
    fromStatus: null,
    toStatus: "PENDING",
    changedBy: record.createdBy,
    changedAt: now,
    remarks: input.remarks?.trim() || `Dispatch record created against ${invoice.invoiceNumber}.`,
  };

  store.dispatches.push(record);
  store.dispatchHistory.push(historyEntry);

  const detail = await getDispatchDetail(dispatchId);
  if (!detail) throw new Error("Dispatch creation failed.");
  return detail;
}

export async function updateDispatchStatus(
  input: UpdateDispatchStatusRequest,
): Promise<DispatchDetail> {
  const store = getQcDispatchStore();
  const idx = store.dispatches.findIndex((d) => d.id === input.dispatchId);
  if (idx === -1) {
    throw new Error("Dispatch record not found.");
  }

  const current = store.dispatches[idx]!;
  const expectedNext = NEXT_STATUS_TRANSITION[current.status];
  if (!expectedNext) {
    throw new Error(`Dispatch ${current.dispatchNumber} is already DELIVERED.`);
  }
  if (input.nextStatus !== expectedNext) {
    throw new Error(
      `Invalid dispatch status transition from ${current.status} to ${input.nextStatus}. Expected ${expectedNext}.`,
    );
  }

  const histSeq = store.nextDispatchHistorySeq;
  store.nextDispatchHistorySeq += 1;
  const now = new Date().toISOString();

  const updated: DispatchRecord = {
    ...current,
    status: input.nextStatus,
    dispatchReferenceNumber:
      input.dispatchReferenceNumber !== undefined
        ? input.dispatchReferenceNumber.trim() || null
        : current.dispatchReferenceNumber,
    transportDetails:
      input.transportDetails !== undefined
        ? input.transportDetails.trim() || null
        : current.transportDetails,
    remarks: input.remarks?.trim() || current.remarks,
    updatedAt: now,
  };
  store.dispatches[idx] = updated;

  const historyEntry: DispatchStatusHistoryRecord = {
    id: `dsp-hist-${histSeq}`,
    dispatchId: current.id,
    fromStatus: current.status,
    toStatus: input.nextStatus,
    changedBy: input.changedBy.trim() || "Dispatch / Billing",
    changedAt: now,
    remarks:
      input.remarks?.trim() || `Status updated from ${current.status} to ${input.nextStatus}.`,
  };
  store.dispatchHistory.push(historyEntry);

  const detail = await getDispatchDetail(current.id);
  if (!detail) throw new Error("Dispatch record not found.");
  return detail;
}
