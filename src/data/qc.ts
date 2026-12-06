import type { WorkOrderUnitOfMeasure } from "@/types/api";
import type { QcPieceInspectionRecord, QcPieceStatus } from "@/types/qc-dispatch";

export interface QcSubmissionSeed {
  id: string;
  workOrderId: string;
  workOrderNumber: string;
  customerId: string;
  customerCode: string;
  customerName: string;
  workOrderPartId: string;
  partNumber: string;
  partDescription: string;
  unitOfMeasure: WorkOrderUnitOfMeasure;
  totalQuantity: number;
  submittedQuantity: number;
  submissionDate: string;
  notes: string | null;
  updatedAt: string;
}

export interface QcPieceSeed {
  id: string;
  qcSubmissionId: string;
  workOrderId: string;
  workOrderPartId: string;
  pieceSequence: number;
  pieceCode: string;
  currentStatus: QcPieceStatus;
  inspectionCount: number;
  lastInspectedBy: string | null;
  lastInspectedAt: string | null;
  lastRemarks: string | null;
}

/**
 * Initial mock QC submissions using realistic 3–6 piece batches across all QC states:
 * - Mixed results (qc-sub-1: Accepted + Rejected + Rework + Pending)
 * - Pending inspection (qc-sub-2: SAS-BRK-77 with 5 Pending pieces)
 * - All accepted (qc-sub-3, qc-sub-5, qc-sub-6)
 * - Rework pending (qc-sub-4: Rejected + Rework)
 * - Partially accepted and rejected (qc-sub-7)
 * - All rejected (qc-sub-8)
 */
export const DEMO_QC_SUBMISSION_SEEDS: QcSubmissionSeed[] = [
  {
    id: "qc-sub-1",
    workOrderId: "wo-demo-1",
    workOrderNumber: "WO-000001",
    customerId: "demo-cust-1",
    customerCode: "CUST-000001",
    customerName: "Bharat Auto Components Ltd.",
    workOrderPartId: "wop-demo-1",
    partNumber: "GBH-420-MAIN",
    partDescription: "Main Gearbox Housing",
    unitOfMeasure: "NOS",
    totalQuantity: 6,
    submittedQuantity: 6,
    submissionDate: "2026-11-26",
    notes: "First machined housing batch submitted for piece-by-piece CMM & visual QC.",
    updatedAt: "2026-11-27T11:25:00.000Z",
  },
  {
    id: "qc-sub-2",
    workOrderId: "wo-demo-3",
    workOrderNumber: "WO-000003",
    customerId: "demo-cust-3",
    customerCode: "CUST-000003",
    customerName: "Southern Aero Systems",
    workOrderPartId: "wop-demo-301",
    partNumber: "SAS-BRK-77",
    partDescription: "Titanium Avionics Bracket",
    unitOfMeasure: "NOS",
    totalQuantity: 5,
    submittedQuantity: 5,
    submissionDate: "2026-11-29",
    notes: "Awaiting fresh individual inspection across 5 bracket pieces.",
    updatedAt: "2026-11-29T08:00:00.000Z",
  },
  {
    id: "qc-sub-3",
    workOrderId: "wo-demo-3",
    workOrderNumber: "WO-000003",
    customerId: "demo-cust-3",
    customerCode: "CUST-000003",
    customerName: "Southern Aero Systems",
    workOrderPartId: "wop-demo-302",
    partNumber: "SAS-SPN-12",
    partDescription: "Precision Titanium Spindle",
    unitOfMeasure: "PCS",
    totalQuantity: 5,
    submittedQuantity: 5,
    submissionDate: "2026-11-25",
    notes: "All 5 spindles passed final CMM inspection.",
    updatedAt: "2026-11-26T14:30:00.000Z",
  },
  {
    id: "qc-sub-4",
    workOrderId: "wo-demo-4",
    workOrderNumber: "WO-000004",
    customerId: "demo-cust-2",
    customerCode: "CUST-000002",
    customerName: "Kerala Polymers & Moulds",
    workOrderPartId: "wop-demo-401",
    partNumber: "KPM-PIN-18",
    partDescription: "Hardened Ejector Pin Set",
    unitOfMeasure: "SET",
    totalQuantity: 5,
    submittedQuantity: 5,
    submissionDate: "2026-11-27",
    notes: "3 sets queued for OD polish rework; 2 sets scrapped.",
    updatedAt: "2026-11-28T10:15:00.000Z",
  },
  {
    id: "qc-sub-5",
    workOrderId: "wo-demo-4",
    workOrderNumber: "WO-000004",
    customerId: "demo-cust-2",
    customerCode: "CUST-000002",
    customerName: "Kerala Polymers & Moulds",
    workOrderPartId: "wop-demo-402",
    partNumber: "KPM-BUS-04",
    partDescription: "Copper Cooling Bush",
    unitOfMeasure: "NOS",
    totalQuantity: 6,
    submittedQuantity: 6,
    submissionDate: "2026-11-24",
    notes: "All 6 pieces accepted for billing & dispatch.",
    updatedAt: "2026-11-25T16:45:00.000Z",
  },
  {
    id: "qc-sub-6",
    workOrderId: "wo-demo-5",
    workOrderNumber: "WO-000005",
    customerId: "demo-cust-1",
    customerCode: "CUST-000001",
    customerName: "Bharat Auto Components Ltd.",
    workOrderPartId: "wop-demo-501",
    partNumber: "BAC-VAL-09",
    partDescription: "Hydraulic Spool Valve",
    unitOfMeasure: "NOS",
    totalQuantity: 6,
    submittedQuantity: 6,
    submissionDate: "2026-11-20",
    notes: "All 6 valves accepted and invoiced.",
    updatedAt: "2026-11-21T15:10:00.000Z",
  },
  {
    id: "qc-sub-7",
    workOrderId: "wo-demo-5",
    workOrderNumber: "WO-000005",
    customerId: "demo-cust-1",
    customerCode: "CUST-000001",
    customerName: "Bharat Auto Components Ltd.",
    workOrderPartId: "wop-demo-502",
    partNumber: "BAC-RNG-02",
    partDescription: "Cast Iron Retaining Ring",
    unitOfMeasure: "NOS",
    totalQuantity: 4,
    submittedQuantity: 4,
    submissionDate: "2026-11-21",
    notes: "2 pieces accepted, 2 rejected on flatness tolerance.",
    updatedAt: "2026-11-22T09:40:00.000Z",
  },
  {
    id: "qc-sub-8",
    workOrderId: "wo-demo-2",
    workOrderNumber: "WO-000002",
    customerId: "demo-cust-2",
    customerCode: "CUST-000002",
    customerName: "Kerala Polymers & Moulds",
    workOrderPartId: "wop-demo-201",
    partNumber: "HVM-PLT-11",
    partDescription: "Vacuum Seal Base Plate",
    unitOfMeasure: "NOS",
    totalQuantity: 3,
    submittedQuantity: 3,
    submissionDate: "2026-11-23",
    notes: "Raw forging porosity across all 3 plates — full rejection.",
    updatedAt: "2026-11-24T11:10:00.000Z",
  },
  {
    id: "qc-sub-9",
    workOrderId: "wo-demo-6",
    workOrderNumber: "WO-000006",
    customerId: "demo-cust-1",
    customerCode: "CUST-000001",
    customerName: "Bharat Auto Components Ltd.",
    workOrderPartId: "wop-demo-601",
    partNumber: "BAC-FLG-21",
    partDescription: "Forged Output Drive Flange",
    unitOfMeasure: "NOS",
    totalQuantity: 8,
    submittedQuantity: 8,
    submissionDate: "2026-11-28",
    notes: "All 8 forged flanges passed PCD bolt-circle CMM verification.",
    updatedAt: "2026-11-29T16:20:00.000Z",
  },
  {
    id: "qc-sub-10",
    workOrderId: "wo-demo-6",
    workOrderNumber: "WO-000006",
    customerId: "demo-cust-1",
    customerCode: "CUST-000001",
    customerName: "Bharat Auto Components Ltd.",
    workOrderPartId: "wop-demo-602",
    partNumber: "BAC-SHF-14",
    partDescription: "Hardened Splined Input Shaft",
    unitOfMeasure: "NOS",
    totalQuantity: 10,
    submittedQuantity: 10,
    submissionDate: "2026-11-30",
    notes: "10-piece lot partially inspected: 4 accepted, 2 spline rework, 1 rejected, 3 pending.",
    updatedAt: "2026-12-01T14:15:00.000Z",
  },
];

export const DEMO_QC_PIECES: QcPieceSeed[] = [
  // qc-sub-1: GBH-420-MAIN (6 pieces: 3 Accepted, 1 Rejected, 1 Rework, 1 Pending)
  {
    id: "qc-p-101",
    qcSubmissionId: "qc-sub-1",
    workOrderId: "wo-demo-1",
    workOrderPartId: "wop-demo-1",
    pieceSequence: 1,
    pieceCode: "GBH-420-MAIN-001",
    currentStatus: "ACCEPTED",
    inspectionCount: 1,
    lastInspectedBy: "Deepa Varghese",
    lastInspectedAt: "2026-11-27T11:05:00.000Z",
    lastRemarks: "All bores within H7 tolerance.",
  },
  {
    id: "qc-p-102",
    qcSubmissionId: "qc-sub-1",
    workOrderId: "wo-demo-1",
    workOrderPartId: "wop-demo-1",
    pieceSequence: 2,
    pieceCode: "GBH-420-MAIN-002",
    currentStatus: "ACCEPTED",
    inspectionCount: 1,
    lastInspectedBy: "Deepa Varghese",
    lastInspectedAt: "2026-11-27T11:10:00.000Z",
    lastRemarks: "CMM flatness & bore concentricity passed.",
  },
  {
    id: "qc-p-103",
    qcSubmissionId: "qc-sub-1",
    workOrderId: "wo-demo-1",
    workOrderPartId: "wop-demo-1",
    pieceSequence: 3,
    pieceCode: "GBH-420-MAIN-003",
    currentStatus: "ACCEPTED",
    inspectionCount: 2,
    lastInspectedBy: "Deepa Varghese",
    lastInspectedAt: "2026-11-27T11:25:00.000Z",
    lastRemarks: "Cycle 2 rework bore deburr verified within spec.",
  },
  {
    id: "qc-p-104",
    qcSubmissionId: "qc-sub-1",
    workOrderId: "wo-demo-1",
    workOrderPartId: "wop-demo-1",
    pieceSequence: 4,
    pieceCode: "GBH-420-MAIN-004",
    currentStatus: "REJECTED",
    inspectionCount: 1,
    lastInspectedBy: "Deepa Varghese",
    lastInspectedAt: "2026-11-27T11:15:00.000Z",
    lastRemarks: "Deep casting porosity in flange wall.",
  },
  {
    id: "qc-p-105",
    qcSubmissionId: "qc-sub-1",
    workOrderId: "wo-demo-1",
    workOrderPartId: "wop-demo-1",
    pieceSequence: 5,
    pieceCode: "GBH-420-MAIN-005",
    currentStatus: "REWORK",
    inspectionCount: 1,
    lastInspectedBy: "Deepa Varghese",
    lastInspectedAt: "2026-11-27T11:20:00.000Z",
    lastRemarks: "Bore #2 undersize by 0.015mm — routed for reaming rework.",
  },
  {
    id: "qc-p-106",
    qcSubmissionId: "qc-sub-1",
    workOrderId: "wo-demo-1",
    workOrderPartId: "wop-demo-1",
    pieceSequence: 6,
    pieceCode: "GBH-420-MAIN-006",
    currentStatus: "PENDING",
    inspectionCount: 0,
    lastInspectedBy: null,
    lastInspectedAt: null,
    lastRemarks: null,
  },

  // qc-sub-2: SAS-BRK-77 (5 pieces: all PENDING)
  ...Array.from({ length: 5 }, (_, idx) => ({
    id: `qc-p-20${idx + 1}`,
    qcSubmissionId: "qc-sub-2",
    workOrderId: "wo-demo-3",
    workOrderPartId: "wop-demo-301",
    pieceSequence: idx + 1,
    pieceCode: `SAS-BRK-77-${String(idx + 1).padStart(3, "0")}`,
    currentStatus: "PENDING" as const,
    inspectionCount: 0,
    lastInspectedBy: null,
    lastInspectedAt: null,
    lastRemarks: null,
  })),

  // qc-sub-3: SAS-SPN-12 (5 pieces: all ACCEPTED)
  ...Array.from({ length: 5 }, (_, idx) => ({
    id: `qc-p-30${idx + 1}`,
    qcSubmissionId: "qc-sub-3",
    workOrderId: "wo-demo-3",
    workOrderPartId: "wop-demo-302",
    pieceSequence: idx + 1,
    pieceCode: `SAS-SPN-12-${String(idx + 1).padStart(3, "0")}`,
    currentStatus: "ACCEPTED" as const,
    inspectionCount: 1,
    lastInspectedBy: "Karthik Subramanian",
    lastInspectedAt: "2026-11-26T14:30:00.000Z",
    lastRemarks: "CMM runout < 0.005mm & Ra 0.8 passed.",
  })),

  // qc-sub-4: KPM-PIN-18 (5 pieces: 2 Rejected, 3 Rework)
  ...Array.from({ length: 5 }, (_, idx) => ({
    id: `qc-p-40${idx + 1}`,
    qcSubmissionId: "qc-sub-4",
    workOrderId: "wo-demo-4",
    workOrderPartId: "wop-demo-401",
    pieceSequence: idx + 1,
    pieceCode: `KPM-PIN-18-${String(idx + 1).padStart(3, "0")}`,
    currentStatus: idx < 2 ? ("REJECTED" as const) : ("REWORK" as const),
    inspectionCount: 1,
    lastInspectedBy: "Meera Krishnan",
    lastInspectedAt: "2026-11-28T10:15:00.000Z",
    lastRemarks:
      idx < 2 ? "OD ground undersize by 0.04mm — scrap." : "OD oversize by 0.02mm — cylindrical polish rework.",
  })),

  // qc-sub-5: KPM-BUS-04 (6 pieces: all ACCEPTED)
  ...Array.from({ length: 6 }, (_, idx) => ({
    id: `qc-p-50${idx + 1}`,
    qcSubmissionId: "qc-sub-5",
    workOrderId: "wo-demo-4",
    workOrderPartId: "wop-demo-402",
    pieceSequence: idx + 1,
    pieceCode: `KPM-BUS-04-${String(idx + 1).padStart(3, "0")}`,
    currentStatus: "ACCEPTED" as const,
    inspectionCount: 1,
    lastInspectedBy: "Karthik Subramanian",
    lastInspectedAt: "2026-11-25T16:45:00.000Z",
    lastRemarks: "ID/OD gauge GO/NO-GO verified.",
  })),

  // qc-sub-6: BAC-VAL-09 (6 pieces: all ACCEPTED)
  ...Array.from({ length: 6 }, (_, idx) => ({
    id: `qc-p-60${idx + 1}`,
    qcSubmissionId: "qc-sub-6",
    workOrderId: "wo-demo-5",
    workOrderPartId: "wop-demo-501",
    pieceSequence: idx + 1,
    pieceCode: `BAC-VAL-09-${String(idx + 1).padStart(3, "0")}`,
    currentStatus: "ACCEPTED" as const,
    inspectionCount: 1,
    lastInspectedBy: "Deepa Varghese",
    lastInspectedAt: "2026-11-21T15:10:00.000Z",
    lastRemarks: "Spool leak pressure test 250 bar passed.",
  })),

  // qc-sub-7: BAC-RNG-02 (4 pieces: 2 ACCEPTED, 2 REJECTED)
  ...Array.from({ length: 4 }, (_, idx) => ({
    id: `qc-p-70${idx + 1}`,
    qcSubmissionId: "qc-sub-7",
    workOrderId: "wo-demo-5",
    workOrderPartId: "wop-demo-502",
    pieceSequence: idx + 1,
    pieceCode: `BAC-RNG-02-${String(idx + 1).padStart(3, "0")}`,
    currentStatus: idx < 2 ? ("ACCEPTED" as const) : ("REJECTED" as const),
    inspectionCount: 1,
    lastInspectedBy: "Meera Krishnan",
    lastInspectedAt: "2026-11-22T09:40:00.000Z",
    lastRemarks: idx < 2 ? "Flatness 0.01mm verified." : "Out-of-flatness > 0.08mm.",
  })),

  // qc-sub-8: HVM-PLT-11 (3 pieces: all REJECTED)
  ...Array.from({ length: 3 }, (_, idx) => ({
    id: `qc-p-80${idx + 1}`,
    qcSubmissionId: "qc-sub-8",
    workOrderId: "wo-demo-2",
    workOrderPartId: "wop-demo-201",
    pieceSequence: idx + 1,
    pieceCode: `HVM-PLT-11-${String(idx + 1).padStart(3, "0")}`,
    currentStatus: "REJECTED" as const,
    inspectionCount: 1,
    lastInspectedBy: "Karthik Subramanian",
    lastInspectedAt: "2026-11-24T11:10:00.000Z",
    lastRemarks: "Sub-surface porosity detected on vacuum sealing face.",
  })),

  // qc-sub-9: BAC-FLG-21 (8 pieces: all ACCEPTED)
  ...Array.from({ length: 8 }, (_, idx) => ({
    id: `qc-p-90${idx + 1}`,
    qcSubmissionId: "qc-sub-9",
    workOrderId: "wo-demo-6",
    workOrderPartId: "wop-demo-601",
    pieceSequence: idx + 1,
    pieceCode: `BAC-FLG-21-${String(idx + 1).padStart(3, "0")}`,
    currentStatus: "ACCEPTED" as const,
    inspectionCount: 1,
    lastInspectedBy: "Deepa Varghese",
    lastInspectedAt: "2026-11-29T16:20:00.000Z",
    lastRemarks: "PCD bolt pattern & face runout verified within 0.012mm.",
  })),

  // qc-sub-10: BAC-SHF-14 (10 pieces: 4 ACCEPTED, 1 REJECTED, 2 REWORK, 3 PENDING)
  ...Array.from({ length: 10 }, (_, idx) => {
    const seq = idx + 1;
    const status: QcPieceStatus =
      seq <= 4 ? "ACCEPTED" : seq === 5 ? "REJECTED" : seq <= 7 ? "REWORK" : "PENDING";
    const inspected = status !== "PENDING";
    return {
      id: `qc-p-10${String(seq).padStart(2, "0")}`,
      qcSubmissionId: "qc-sub-10",
      workOrderId: "wo-demo-6",
      workOrderPartId: "wop-demo-602",
      pieceSequence: seq,
      pieceCode: `BAC-SHF-14-${String(seq).padStart(3, "0")}`,
      currentStatus: status,
      inspectionCount: inspected ? 1 : 0,
      lastInspectedBy: inspected ? (seq % 2 === 0 ? "Meera Krishnan" : "Karthik Subramanian") : null,
      lastInspectedAt: inspected ? "2026-12-01T14:15:00.000Z" : null,
      lastRemarks:
        status === "ACCEPTED"
          ? "Spline GO/NO-GO gauge & 60 HRC hardness verified."
          : status === "REJECTED"
            ? "Induction case crack detected near keyway shoulder."
            : status === "REWORK"
              ? "Spline pitch diameter +0.02mm — routed for finish cylindrical skim."
              : null,
    };
  }),
];

export const DEMO_QC_PIECE_INSPECTIONS: QcPieceInspectionRecord[] = [
  // qc-sub-1 history (incl Cycle 1 -> Cycle 2 rework pass on piece 003!)
  {
    id: "QC-INSP-0001",
    qcSubmissionId: "qc-sub-1",
    qcPieceId: "qc-p-101",
    pieceCode: "GBH-420-MAIN-001",
    workOrderId: "wo-demo-1",
    workOrderPartId: "wop-demo-1",
    cycleNumber: 1,
    previousStatus: "PENDING",
    outcome: "ACCEPTED",
    remarks: "All bores within H7 tolerance.",
    inspectedBy: "Deepa Varghese",
    inspectedAt: "2026-11-27T11:05:00.000Z",
  },
  {
    id: "QC-INSP-0002",
    qcSubmissionId: "qc-sub-1",
    qcPieceId: "qc-p-102",
    pieceCode: "GBH-420-MAIN-002",
    workOrderId: "wo-demo-1",
    workOrderPartId: "wop-demo-1",
    cycleNumber: 1,
    previousStatus: "PENDING",
    outcome: "ACCEPTED",
    remarks: "CMM flatness & bore concentricity passed.",
    inspectedBy: "Deepa Varghese",
    inspectedAt: "2026-11-27T11:10:00.000Z",
  },
  {
    id: "QC-INSP-0003",
    qcSubmissionId: "qc-sub-1",
    qcPieceId: "qc-p-103",
    pieceCode: "GBH-420-MAIN-003",
    workOrderId: "wo-demo-1",
    workOrderPartId: "wop-demo-1",
    cycleNumber: 1,
    previousStatus: "PENDING",
    outcome: "REWORK",
    remarks: "Burr detected on oil gallery chamfer — rework required.",
    inspectedBy: "Deepa Varghese",
    inspectedAt: "2026-11-27T10:30:00.000Z",
  },
  {
    id: "QC-INSP-0004",
    qcSubmissionId: "qc-sub-1",
    qcPieceId: "qc-p-103",
    pieceCode: "GBH-420-MAIN-003",
    workOrderId: "wo-demo-1",
    workOrderPartId: "wop-demo-1",
    cycleNumber: 2,
    previousStatus: "REWORK",
    outcome: "ACCEPTED",
    remarks: "Cycle 2 rework bore deburr verified within spec.",
    inspectedBy: "Deepa Varghese",
    inspectedAt: "2026-11-27T11:25:00.000Z",
  },
  {
    id: "QC-INSP-0005",
    qcSubmissionId: "qc-sub-1",
    qcPieceId: "qc-p-104",
    pieceCode: "GBH-420-MAIN-004",
    workOrderId: "wo-demo-1",
    workOrderPartId: "wop-demo-1",
    cycleNumber: 1,
    previousStatus: "PENDING",
    outcome: "REJECTED",
    remarks: "Deep casting porosity in flange wall.",
    inspectedBy: "Deepa Varghese",
    inspectedAt: "2026-11-27T11:15:00.000Z",
  },
  {
    id: "QC-INSP-0006",
    qcSubmissionId: "qc-sub-1",
    qcPieceId: "qc-p-105",
    pieceCode: "GBH-420-MAIN-005",
    workOrderId: "wo-demo-1",
    workOrderPartId: "wop-demo-1",
    cycleNumber: 1,
    previousStatus: "PENDING",
    outcome: "REWORK",
    remarks: "Bore #2 undersize by 0.015mm — routed for reaming rework.",
    inspectedBy: "Deepa Varghese",
    inspectedAt: "2026-11-27T11:20:00.000Z",
  },
  // Populate baseline cycle-1 inspection records for qc-sub-3..8
  ...DEMO_QC_PIECES.filter(
    (p) => p.qcSubmissionId !== "qc-sub-1" && p.inspectionCount > 0,
  ).map((p, idx) => ({
    id: `QC-INSP-${String(10 + idx).padStart(4, "0")}`,
    qcSubmissionId: p.qcSubmissionId,
    qcPieceId: p.id,
    pieceCode: p.pieceCode,
    workOrderId: p.workOrderId,
    workOrderPartId: p.workOrderPartId,
    cycleNumber: 1,
    previousStatus: "PENDING" as const,
    outcome: p.currentStatus as "ACCEPTED" | "REJECTED" | "REWORK",
    remarks: p.lastRemarks,
    inspectedBy: p.lastInspectedBy ?? "Deepa Varghese",
    inspectedAt: p.lastInspectedAt ?? "2026-11-25T10:00:00.000Z",
  })),
];

export const DEMO_PART_UNIT_PRICES: Record<string, number> = {
  "wop-demo-1": 4200,
  "wop-demo-201": 2400,
  "wop-demo-301": 2650,
  "wop-demo-302": 3150,
  "wop-demo-401": 1800,
  "wop-demo-402": 950,
  "wop-demo-501": 1850,
  "wop-demo-502": 720,
  "wop-demo-601": 2450,
  "wop-demo-602": 3800,
};
