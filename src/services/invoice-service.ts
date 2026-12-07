import { DEMO_PART_UNIT_PRICES } from "@/data/qc";
import { getQcDispatchStore } from "@/services/qc-dispatch-store";
import { buildSubmissionRecordFromPieces } from "@/services/qc-service";
import type {
  CreateInvoiceRequest,
  InvoiceDashboardSummary,
  InvoiceDetail,
  InvoiceEligiblePart,
  InvoiceItemRecord,
  InvoiceListItem,
  InvoiceRecord,
  ListInvoicesQuery,
  ListInvoicesResponse,
} from "@/types/qc-dispatch";

export interface WorkOrderInvoiceCandidate {
  workOrderId: string;
  workOrderNumber: string;
  customerId: string;
  customerCode: string;
  customerName: string;
  eligiblePartCount: number;
  totalRemainingEligibleQty: number;
}

function getClaimedPieceIdsInActiveInvoices(): Set<string> {
  const { invoices, invoiceItems } = getQcDispatchStore();
  const activeInvoiceIds = new Set(
    invoices.filter((inv) => inv.status !== "CANCELLED").map((inv) => inv.id),
  );
  const claimed = new Set<string>();
  for (const item of invoiceItems) {
    if (!activeInvoiceIds.has(item.invoiceId)) continue;
    for (const pid of item.claimedPieceIds) {
      claimed.add(pid);
    }
  }
  return claimed;
}

function enrichInvoiceListItem(inv: InvoiceRecord): InvoiceListItem {
  const { invoiceItems, dispatches } = getQcDispatchStore();
  const partCount = invoiceItems.filter((item) => item.invoiceId === inv.id).length;
  const dispatch = dispatches.find((dsp) => dsp.invoiceId === inv.id) ?? null;
  return {
    ...inv,
    partCount,
    dispatchId: dispatch?.id ?? null,
    dispatchNumber: dispatch?.dispatchNumber ?? null,
    dispatchStatus: dispatch?.status ?? null,
  };
}

export async function listWorkOrdersForInvoicing(): Promise<WorkOrderInvoiceCandidate[]> {
  const { qcSubmissions, qcPieces } = getQcDispatchStore();
  const claimedPieceIds = getClaimedPieceIdsInActiveInvoices();
  const grouped = new Map<string, WorkOrderInvoiceCandidate>();

  for (const seed of qcSubmissions) {
    const partPieces = qcPieces.filter((p) => p.workOrderPartId === seed.workOrderPartId);
    const remaining = partPieces.filter(
      (p) => p.currentStatus === "ACCEPTED" && !p.isInvoiced && !claimedPieceIds.has(p.id),
    ).length;

    const existing = grouped.get(seed.workOrderId);
    if (!existing) {
      grouped.set(seed.workOrderId, {
        workOrderId: seed.workOrderId,
        workOrderNumber: seed.workOrderNumber,
        customerId: seed.customerId,
        customerCode: seed.customerCode,
        customerName: seed.customerName,
        eligiblePartCount: remaining > 0 ? 1 : 0,
        totalRemainingEligibleQty: remaining,
      });
    } else {
      if (remaining > 0) existing.eligiblePartCount += 1;
      existing.totalRemainingEligibleQty += remaining;
    }
  }

  return Array.from(grouped.values()).sort((a, b) =>
    a.workOrderNumber.localeCompare(b.workOrderNumber),
  );
}

export async function getEligiblePartsForWorkOrder(
  workOrderId: string,
): Promise<InvoiceEligiblePart[]> {
  const { qcSubmissions, qcPieces } = getQcDispatchStore();
  const claimedPieceIds = getClaimedPieceIdsInActiveInvoices();

  return qcSubmissions
    .filter((sub) => sub.workOrderId === workOrderId)
    .map((seed) => {
      const summary = buildSubmissionRecordFromPieces(seed, qcPieces);
      const partPieces = qcPieces
        .filter((p) => p.workOrderPartId === seed.workOrderPartId)
        .sort((a, b) => a.pieceSequence - b.pieceSequence);

      const acceptedPieces = partPieces.filter((p) => p.currentStatus === "ACCEPTED");
      const alreadyInvoicedPieces = acceptedPieces.filter(
        (p) => p.isInvoiced || claimedPieceIds.has(p.id),
      );
      const eligiblePieces = acceptedPieces.filter(
        (p) => !p.isInvoiced && !claimedPieceIds.has(p.id),
      );

      return {
        qcSubmissionId: summary.id,
        workOrderId: summary.workOrderId,
        workOrderNumber: summary.workOrderNumber,
        customerId: summary.customerId,
        customerCode: summary.customerCode,
        customerName: summary.customerName,
        workOrderPartId: summary.workOrderPartId,
        partNumber: summary.partNumber,
        partDescription: summary.partDescription,
        unitOfMeasure: summary.unitOfMeasure,
        qcStatus: summary.qcStatus,
        totalOrderQuantity: summary.totalQuantity,
        submittedQuantity: summary.submittedQuantity,
        acceptedQuantity: summary.acceptedQuantity,
        rejectedQuantity: summary.rejectedQuantity,
        reworkQuantity: summary.reworkQuantity,
        pendingQcQuantity: summary.pendingQuantity,
        alreadyInvoicedQuantity: alreadyInvoicedPieces.length,
        remainingEligibleQuantity: eligiblePieces.length,
        eligiblePieceIds: eligiblePieces.map((p) => p.id),
        eligiblePieceCodes: eligiblePieces.map((p) => p.pieceCode),
        defaultUnitPrice: DEMO_PART_UNIT_PRICES[summary.workOrderPartId] ?? 1000,
      };
    });
}

export async function listInvoices(
  query: ListInvoicesQuery = {},
): Promise<ListInvoicesResponse> {
  const { invoices } = getQcDispatchStore();
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const search = query.search?.trim().toLowerCase() ?? "";
  const sortBy = query.sortBy ?? "createdAt";
  const sortOrder = query.sortOrder ?? "desc";

  const enriched = invoices.map(enrichInvoiceListItem);

  const filtered = enriched.filter((inv) => {
    if (query.status && query.status !== "ALL" && inv.status !== query.status) {
      return false;
    }
    if (query.dispatchStatus && query.dispatchStatus !== "ALL") {
      if (query.dispatchStatus === "NOT_CREATED") {
        if (inv.dispatchStatus !== null) return false;
      } else if (inv.dispatchStatus !== query.dispatchStatus) {
        return false;
      }
    }
    if (search) {
      const hay = [
        inv.invoiceNumber,
        inv.workOrderNumber,
        inv.customerName,
        inv.customerCode,
        inv.dispatchNumber ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const valA = a[sortBy];
    const valB = b[sortBy];
    const cmp =
      typeof valA === "number" && typeof valB === "number"
        ? valA - valB
        : String(valA).localeCompare(String(valB));
    return sortOrder === "asc" ? cmp : -cmp;
  });

  const totalItems = sorted.length;
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);
  const start = (page - 1) * limit;

  return {
    items: sorted.slice(start, start + limit),
    pagination: { page, limit, totalItems, totalPages },
  };
}

export async function getInvoiceSummary(): Promise<InvoiceDashboardSummary> {
  const { invoices } = getQcDispatchStore();
  const enriched = invoices.map(enrichInvoiceListItem);
  const generated = enriched.filter((inv) => inv.status === "GENERATED");

  const pendingDispatchInvoices = generated.filter(
    (inv) =>
      inv.dispatchStatus === null ||
      inv.dispatchStatus === "PENDING" ||
      inv.dispatchStatus === "READY_FOR_DISPATCH",
  ).length;

  const dispatchedInvoices = generated.filter(
    (inv) => inv.dispatchStatus === "DISPATCHED" || inv.dispatchStatus === "DELIVERED",
  ).length;

  return {
    totalInvoices: enriched.length,
    draftInvoices: enriched.filter((inv) => inv.status === "DRAFT").length,
    generatedInvoices: generated.length,
    pendingDispatchInvoices,
    dispatchedInvoices,
  };
}

export async function getInvoiceDetail(invoiceId: string): Promise<InvoiceDetail | null> {
  const { invoices, invoiceItems, dispatches } = getQcDispatchStore();
  const inv = invoices.find((item) => item.id === invoiceId);
  if (!inv) return null;

  return {
    ...inv,
    items: invoiceItems
      .filter((item) => item.invoiceId === inv.id)
      .map((item) => ({ ...item })),
    dispatch: dispatches.find((dsp) => dsp.invoiceId === inv.id) ?? null,
  };
}

export async function createInvoice(input: CreateInvoiceRequest): Promise<InvoiceDetail> {
  const store = getQcDispatchStore();
  if (input.items.length === 0) {
    throw new Error("Select at least one eligible part to create an invoice.");
  }
  if (!input.invoiceDate.trim()) {
    throw new Error("Invoice date is required.");
  }

  const eligibleParts = await getEligiblePartsForWorkOrder(input.workOrderId);
  if (eligibleParts.length === 0) {
    throw new Error("No QC parts found for the selected work order.");
  }

  const seenParts = new Set<string>();
  const resolvedLines: Array<{
    eligible: InvoiceEligiblePart;
    invoicedQuantity: number;
    claimedPieceIds: string[];
    claimedPieceCodes: string[];
    unitPrice: number;
    lineTotal: number;
  }> = [];

  for (const line of input.items) {
    if (seenParts.has(line.workOrderPartId)) {
      throw new Error("Duplicate part selection is not permitted within a single invoice.");
    }
    seenParts.add(line.workOrderPartId);

    const eligible = eligibleParts.find((p) => p.workOrderPartId === line.workOrderPartId);
    if (!eligible) {
      throw new Error(`Part ${line.workOrderPartId} does not belong to this work order.`);
    }
    if (!Number.isInteger(line.invoicedQuantity) || line.invoicedQuantity <= 0) {
      throw new Error(`Invoice quantity for ${eligible.partNumber} must be a positive integer.`);
    }
    if (!Number.isFinite(line.unitPrice) || line.unitPrice < 0) {
      throw new Error(`Unit price for ${eligible.partNumber} cannot be negative.`);
    }
    if (eligible.remainingEligibleQuantity <= 0) {
      throw new Error(
        `Part ${eligible.partNumber} has 0 remaining accepted uninvoiced quantity (already invoiced or awaiting QC acceptance).`,
      );
    }
    if (line.invoicedQuantity > eligible.remainingEligibleQuantity) {
      throw new Error(
        `Invoice quantity (${line.invoicedQuantity}) for ${eligible.partNumber} exceeds remaining eligible quantity (${eligible.remainingEligibleQuantity}).`,
      );
    }

    let claimedPieceIds: string[];
    let claimedPieceCodes: string[];
    if (line.claimedPieceIds && line.claimedPieceIds.length > 0) {
      if (line.claimedPieceIds.length !== line.invoicedQuantity) {
        throw new Error(
          `Claimed piece count (${line.claimedPieceIds.length}) must match invoiced quantity (${line.invoicedQuantity}).`,
        );
      }
      const eligibleSet = new Set(eligible.eligiblePieceIds);
      for (const pid of line.claimedPieceIds) {
        if (!eligibleSet.has(pid)) {
          throw new Error(
            `Piece ${pid} is not eligible for invoicing (must be QC ACCEPTED and not previously invoiced).`,
          );
        }
      }
      claimedPieceIds = [...line.claimedPieceIds];
      claimedPieceCodes = claimedPieceIds.map(
        (pid) =>
          store.qcPieces.find((p) => p.id === pid)?.pieceCode ?? pid,
      );
    } else {
      claimedPieceIds = eligible.eligiblePieceIds.slice(0, line.invoicedQuantity);
      claimedPieceCodes = eligible.eligiblePieceCodes.slice(0, line.invoicedQuantity);
    }

    const lineTotal = Math.round(line.invoicedQuantity * line.unitPrice * 100) / 100;
    resolvedLines.push({
      eligible,
      invoicedQuantity: line.invoicedQuantity,
      claimedPieceIds,
      claimedPieceCodes,
      unitPrice: line.unitPrice,
      lineTotal,
    });
  }

  const ref = resolvedLines[0]!.eligible;
  const seq = store.nextInvoiceSeq;
  store.nextInvoiceSeq += 1;

  const invoiceId = `inv-${seq}`;
  const invoiceNumber = `INV-2026-${String(seq).padStart(4, "0")}`;
  const now = new Date().toISOString();

  const totalQuantity = resolvedLines.reduce((sum, l) => sum + l.invoicedQuantity, 0);
  const totalAmount =
    Math.round(resolvedLines.reduce((sum, l) => sum + l.lineTotal, 0) * 100) / 100;

  const createdInvoice: InvoiceRecord = {
    id: invoiceId,
    invoiceNumber,
    workOrderId: ref.workOrderId,
    workOrderNumber: ref.workOrderNumber,
    customerId: ref.customerId ?? "",
    customerCode: ref.customerCode ?? "",
    customerName: ref.customerName ?? "",
    creationMode: input.creationMode,
    invoiceDate: input.invoiceDate,
    totalQuantity,
    totalAmount,
    status: input.status,
    notes: input.notes?.trim() || null,
    createdBy: input.createdBy.trim() || "Dispatch / Billing",
    createdAt: now,
    updatedAt: now,
  };

  const createdItems: InvoiceItemRecord[] = resolvedLines.map((line) => {
    const itemId = `inv-item-${store.nextInvoiceItemSeq}`;
    store.nextInvoiceItemSeq += 1;

    // Mark claimed individually accepted pieces as invoiced
    const claimSet = new Set(line.claimedPieceIds);
    store.qcPieces = store.qcPieces.map((piece) =>
      claimSet.has(piece.id)
        ? {
            ...piece,
            isInvoiced: true,
            invoicedAt: now,
            invoiceReference: invoiceNumber,
          }
        : piece,
    );

    return {
      id: itemId,
      invoiceId,
      workOrderId: line.eligible.workOrderId,
      workOrderPartId: line.eligible.workOrderPartId,
      partNumber: line.eligible.partNumber,
      partDescription: line.eligible.partDescription,
      unitOfMeasure: line.eligible.unitOfMeasure,
      invoicedQuantity: line.invoicedQuantity,
      claimedPieceIds: line.claimedPieceIds,
      claimedPieceCodes: line.claimedPieceCodes,
      unitPrice: line.unitPrice,
      lineTotal: line.lineTotal,
    };
  });

  store.invoices.push(createdInvoice);
  store.invoiceItems.push(...createdItems);

  return {
    ...createdInvoice,
    items: createdItems.map((i) => ({ ...i })),
    dispatch: null,
  };
}

export async function generateInvoice(invoiceId: string): Promise<InvoiceDetail> {
  const store = getQcDispatchStore();
  const idx = store.invoices.findIndex((item) => item.id === invoiceId);
  if (idx === -1) {
    throw new Error("Invoice not found.");
  }
  const inv = store.invoices[idx]!;
  if (inv.status === "CANCELLED") {
    throw new Error("Cancelled invoices cannot be generated.");
  }
  if (inv.status === "GENERATED") {
    throw new Error("Invoice is already generated.");
  }

  store.invoices[idx] = {
    ...inv,
    status: "GENERATED",
    updatedAt: new Date().toISOString(),
  };

  const detail = await getInvoiceDetail(invoiceId);
  if (!detail) throw new Error("Invoice not found.");
  return detail;
}

export async function cancelInvoice(invoiceId: string): Promise<InvoiceDetail> {
  const store = getQcDispatchStore();
  const idx = store.invoices.findIndex((item) => item.id === invoiceId);
  if (idx === -1) {
    throw new Error("Invoice not found.");
  }
  const inv = store.invoices[idx]!;
  if (inv.status === "CANCELLED") {
    throw new Error("Invoice is already cancelled.");
  }

  const existingDispatch = store.dispatches.find((dsp) => dsp.invoiceId === invoiceId);
  if (existingDispatch) {
    throw new Error(
      `Cannot cancel invoice ${inv.invoiceNumber} because dispatch ${existingDispatch.dispatchNumber} is linked to it.`,
    );
  }

  // Release individual pieces claimed by this cancelled invoice
  const itemsToRelease = store.invoiceItems.filter((item) => item.invoiceId === invoiceId);
  const releaseIds = new Set(itemsToRelease.flatMap((i) => i.claimedPieceIds));
  store.qcPieces = store.qcPieces.map((piece) =>
    releaseIds.has(piece.id)
      ? {
          ...piece,
          isInvoiced: false,
          invoicedAt: null,
          invoiceReference: null,
        }
      : piece,
  );

  store.invoices[idx] = {
    ...inv,
    status: "CANCELLED",
    updatedAt: new Date().toISOString(),
  };

  const detail = await getInvoiceDetail(invoiceId);
  if (!detail) throw new Error("Invoice not found.");
  return detail;
}
