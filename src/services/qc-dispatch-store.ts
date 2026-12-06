import { DEMO_DISPATCHES, DEMO_DISPATCH_HISTORY } from "@/data/dispatch";
import { DEMO_INVOICES, DEMO_INVOICE_ITEMS } from "@/data/invoices";
import {
  DEMO_QC_PIECES,
  DEMO_QC_PIECE_INSPECTIONS,
  DEMO_QC_SUBMISSION_SEEDS,
  type QcPieceSeed,
  type QcSubmissionSeed,
} from "@/data/qc";
import type {
  DispatchRecord,
  DispatchStatusHistoryRecord,
  InvoiceItemRecord,
  InvoiceRecord,
  QcPieceInspectionRecord,
} from "@/types/qc-dispatch";

export type { QcPieceSeed, QcSubmissionSeed } from "@/data/qc";

export interface StoredQcPiece extends QcPieceSeed {
  isInvoiced: boolean;
  invoicedAt: string | null;
  invoiceReference: string | null;
}

export interface QcDispatchMemoryState {
  qcSubmissions: QcSubmissionSeed[];
  qcPieces: StoredQcPiece[];
  qcPieceInspections: QcPieceInspectionRecord[];
  invoices: InvoiceRecord[];
  invoiceItems: InvoiceItemRecord[];
  dispatches: DispatchRecord[];
  dispatchHistory: DispatchStatusHistoryRecord[];
  nextQcSubmissionSeq: number;
  nextQcPieceSeq: number;
  nextQcInspectionSeq: number;
  nextInvoiceSeq: number;
  nextInvoiceItemSeq: number;
  nextDispatchSeq: number;
  nextDispatchHistorySeq: number;
}

function createInitialState(): QcDispatchMemoryState {
  const invoices = structuredClone(DEMO_INVOICES);
  const invoiceItems = structuredClone(DEMO_INVOICE_ITEMS);
  const invoiceLookup = new Map(invoices.map((inv) => [inv.id, inv]));

  const claimedByPiece = new Map<string, { invoicedAt: string; invoiceNumber: string }>();
  for (const item of invoiceItems) {
    const inv = invoiceLookup.get(item.invoiceId);
    if (!inv || inv.status === "CANCELLED") continue;
    for (const pid of item.claimedPieceIds) {
      claimedByPiece.set(pid, {
        invoicedAt: inv.createdAt,
        invoiceNumber: inv.invoiceNumber,
      });
    }
  }

  const qcPieces: StoredQcPiece[] = structuredClone(DEMO_QC_PIECES).map((seed) => {
    const claim = claimedByPiece.get(seed.id);
    return {
      ...seed,
      isInvoiced: Boolean(claim),
      invoicedAt: claim?.invoicedAt ?? null,
      invoiceReference: claim?.invoiceNumber ?? null,
    };
  });

  return {
    qcSubmissions: structuredClone(DEMO_QC_SUBMISSION_SEEDS),
    qcPieces,
    qcPieceInspections: structuredClone(DEMO_QC_PIECE_INSPECTIONS),
    invoices,
    invoiceItems,
    dispatches: structuredClone(DEMO_DISPATCHES),
    dispatchHistory: structuredClone(DEMO_DISPATCH_HISTORY),
    nextQcSubmissionSeq: 11,
    nextQcPieceSeq: 1100,
    nextQcInspectionSeq: 200,
    nextInvoiceSeq: 10,
    nextInvoiceItemSeq: 12,
    nextDispatchSeq: 7,
    nextDispatchHistorySeq: 20,
  };
}

let store: QcDispatchMemoryState = createInitialState();

export function getQcDispatchStore(): QcDispatchMemoryState {
  return store;
}

export function resetQcDispatchMockData(): void {
  store = createInitialState();
}
