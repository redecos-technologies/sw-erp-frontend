import type { QcSubmissionSeed, StoredQcPiece } from "@/services/qc-dispatch-store";
import { getQcDispatchStore } from "@/services/qc-dispatch-store";
import type {
  InspectQcPieceRequest,
  ListQcSubmissionsQuery,
  ListQcSubmissionsResponse,
  QcDashboardSummary,
  QcPieceInspectionRecord,
  QcPieceRecord,
  QcStatus,
  QcSubmissionDetail,
  QcSubmissionRecord,
} from "@/types/qc-dispatch";

export function deriveQcStatusFromPieceCounts(params: {
  submitted: number;
  accepted: number;
  rejected: number;
  rework: number;
  pending: number;
  inspected: number;
}): QcStatus {
  if (params.inspected === 0) {
    return "PENDING_QC";
  }
  if (
    params.pending === 0 &&
    params.rework === 0 &&
    params.rejected === 0 &&
    params.accepted === params.submitted
  ) {
    return "ACCEPTED";
  }
  if (
    params.pending === 0 &&
    params.rework === 0 &&
    params.accepted === 0 &&
    params.rejected > 0
  ) {
    return "REJECTED";
  }
  if (params.accepted === 0 && params.rework > 0) {
    return "REWORK_PENDING";
  }
  if (params.accepted === 0 && params.rework === 0 && params.pending > 0) {
    return "PENDING_QC";
  }
  return "PARTIALLY_ACCEPTED";
}

function getSubmissionPieceRecords(
  submissionId: string,
  allPieces: StoredQcPiece[],
  allInspections: QcPieceInspectionRecord[],
): { pieces: QcPieceRecord[]; history: QcPieceInspectionRecord[] } {
  const history = allInspections
    .filter((item) => item.qcSubmissionId === submissionId)
    .sort(
      (a, b) =>
        b.inspectedAt.localeCompare(a.inspectedAt) ||
        b.cycleNumber - a.cycleNumber ||
        b.id.localeCompare(a.id),
    )
    .map((item) => ({ ...item }));

  const byPiece = new Map<string, QcPieceInspectionRecord[]>();
  for (const h of history) {
    const arr = byPiece.get(h.qcPieceId) ?? [];
    arr.push(h);
    byPiece.set(h.qcPieceId, arr);
  }

  const pieces: QcPieceRecord[] = allPieces
    .filter((p) => p.qcSubmissionId === submissionId)
    .sort((a, b) => a.pieceSequence - b.pieceSequence)
    .map((p) => {
      const pieceHistory = byPiece.get(p.id) ?? [];
      return {
        id: p.id,
        qcSubmissionId: p.qcSubmissionId,
        workOrderId: p.workOrderId,
        workOrderPartId: p.workOrderPartId,
        pieceSequence: p.pieceSequence,
        pieceCode: p.pieceCode,
        currentStatus: p.currentStatus,
        inspectionCount: p.inspectionCount,
        isInvoiced: p.isInvoiced,
        invoicedAt: p.invoicedAt,
        invoiceReference: p.invoiceReference,
        lastInspectedBy: p.lastInspectedBy,
        lastInspectedAt: p.lastInspectedAt,
        lastRemarks: p.lastRemarks,
        previousInspection: pieceHistory[0] ?? null,
        history: pieceHistory,
      };
    });

  return { pieces, history };
}

export function buildSubmissionRecordFromPieces(
  seed: QcSubmissionSeed,
  pieces: StoredQcPiece[],
): QcSubmissionRecord {
  const subPieces = pieces.filter((p) => p.qcSubmissionId === seed.id);
  let pending = 0;
  let accepted = 0;
  let rejected = 0;
  let rework = 0;
  let invoiced = 0;

  for (const piece of subPieces) {
    if (piece.currentStatus === "PENDING") pending += 1;
    else if (piece.currentStatus === "ACCEPTED") {
      accepted += 1;
      if (piece.isInvoiced) invoiced += 1;
    } else if (piece.currentStatus === "REJECTED") rejected += 1;
    else if (piece.currentStatus === "REWORK") rework += 1;
  }

  const submitted = subPieces.length;
  const inspected = subPieces.filter((p) => p.inspectionCount > 0).length;
  const qcStatus = deriveQcStatusFromPieceCounts({
    submitted,
    accepted,
    rejected,
    rework,
    pending,
    inspected,
  });

  return {
    id: seed.id,
    workOrderId: seed.workOrderId,
    workOrderNumber: seed.workOrderNumber,
    customerId: seed.customerId,
    customerCode: seed.customerCode,
    customerName: seed.customerName,
    workOrderPartId: seed.workOrderPartId,
    partNumber: seed.partNumber,
    partDescription: seed.partDescription,
    unitOfMeasure: seed.unitOfMeasure,
    totalQuantity: seed.totalQuantity,
    submittedQuantity: submitted,
    inspectedQuantity: inspected,
    pendingQuantity: pending,
    acceptedQuantity: accepted,
    rejectedQuantity: rejected,
    reworkQuantity: rework,
    eligibleForInvoiceQuantity: accepted - invoiced,
    invoicedQuantity: invoiced,
    qcStatus,
    submissionDate: seed.submissionDate,
    notes: seed.notes,
    updatedAt: seed.updatedAt,
  };
}

export async function listQcSubmissions(
  query: ListQcSubmissionsQuery = {},
): Promise<ListQcSubmissionsResponse> {
  const { qcSubmissions, qcPieces } = getQcDispatchStore();
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const search = query.search?.trim().toLowerCase() ?? "";

  const derived = qcSubmissions.map((seed) => buildSubmissionRecordFromPieces(seed, qcPieces));

  const filtered = derived.filter((item) => {
    if (query.status && query.status !== "ALL" && item.qcStatus !== query.status) {
      return false;
    }
    if (query.workOrderId && item.workOrderId !== query.workOrderId) {
      return false;
    }
    if (search) {
      const hay = [
        item.workOrderNumber,
        item.partNumber,
        item.partDescription,
        ...(item.customerName ? [item.customerName] : []),
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => b.submissionDate.localeCompare(a.submissionDate));
  const totalItems = sorted.length;
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);
  const start = (page - 1) * limit;

  return {
    items: sorted.slice(start, start + limit),
    pagination: { page, limit, totalItems, totalPages },
  };
}

export async function getQcSummary(): Promise<QcDashboardSummary> {
  const { qcSubmissions, qcPieces } = getQcDispatchStore();
  const derived = qcSubmissions.map((seed) => buildSubmissionRecordFromPieces(seed, qcPieces));

  return {
    pendingQcCount: derived.filter((s) => s.qcStatus === "PENDING_QC").length,
    fullyAcceptedCount: derived.filter((s) => s.qcStatus === "ACCEPTED").length,
    partiallyAcceptedCount: derived.filter((s) => s.qcStatus === "PARTIALLY_ACCEPTED").length,
    reworkPendingCount: derived.filter((s) => s.qcStatus === "REWORK_PENDING").length,
    rejectedCount: derived.filter((s) => s.qcStatus === "REJECTED").length,
    totalSubmittedPieces: derived.reduce((sum, s) => sum + s.submittedQuantity, 0),
    totalPendingPieces: derived.reduce((sum, s) => sum + s.pendingQuantity, 0),
    totalAcceptedPieces: derived.reduce((sum, s) => sum + s.acceptedQuantity, 0),
    totalReworkPieces: derived.reduce((sum, s) => sum + s.reworkQuantity, 0),
    totalRejectedPieces: derived.reduce((sum, s) => sum + s.rejectedQuantity, 0),
  };
}

export async function getQcSubmissionDetail(
  submissionId: string,
): Promise<QcSubmissionDetail | null> {
  const { qcSubmissions, qcPieces, qcPieceInspections } = getQcDispatchStore();
  const seed = qcSubmissions.find((item) => item.id === submissionId);
  if (!seed) return null;

  const summary = buildSubmissionRecordFromPieces(seed, qcPieces);
  const { pieces, history } = getSubmissionPieceRecords(
    seed.id,
    qcPieces,
    qcPieceInspections,
  );
  return {
    ...summary,
    pieces,
    history,
  };
}

export async function inspectQcPiece(
  input: InspectQcPieceRequest,
): Promise<QcSubmissionDetail> {
  const store = getQcDispatchStore();
  const pieceIdx = store.qcPieces.findIndex((p) => p.id === input.qcPieceId);
  if (pieceIdx === -1) {
    throw new Error("QC piece record was not found.");
  }

  const piece = store.qcPieces[pieceIdx]!;
  if (piece.currentStatus !== "PENDING" && piece.currentStatus !== "REWORK") {
    throw new Error(
      `Piece ${piece.pieceCode} is already ${piece.currentStatus} and cannot be inspected again (duplicate inspection blocked).`,
    );
  }

  const nextCycle = piece.inspectionCount + 1;
  const now = new Date().toISOString();
  const inspId = `QC-INSP-${String(store.nextQcInspectionSeq).padStart(4, "0")}`;
  store.nextQcInspectionSeq += 1;

  const inspectionRecord: QcPieceInspectionRecord = {
    id: inspId,
    qcSubmissionId: piece.qcSubmissionId,
    qcPieceId: piece.id,
    pieceCode: piece.pieceCode,
    workOrderId: piece.workOrderId,
    workOrderPartId: piece.workOrderPartId,
    cycleNumber: nextCycle,
    previousStatus: piece.currentStatus,
    outcome: input.outcome,
    remarks: input.remarks?.trim() || null,
    inspectedBy: input.inspectedBy.trim() || "QC Inspector",
    inspectedAt: now,
  };

  store.qcPieceInspections.push(inspectionRecord);
  store.qcPieces[pieceIdx] = {
    ...piece,
    currentStatus: input.outcome,
    inspectionCount: nextCycle,
    lastInspectedBy: inspectionRecord.inspectedBy,
    lastInspectedAt: now,
    lastRemarks: inspectionRecord.remarks,
  };

  const subIdx = store.qcSubmissions.findIndex((s) => s.id === piece.qcSubmissionId);
  if (subIdx !== -1) {
    store.qcSubmissions[subIdx] = {
      ...store.qcSubmissions[subIdx]!,
      updatedAt: now,
    };
  }

  const updated = await getQcSubmissionDetail(piece.qcSubmissionId);
  if (!updated) throw new Error("QC submission record was not found.");
  return updated;
}
