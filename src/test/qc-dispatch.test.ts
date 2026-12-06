import { beforeEach, describe, expect, it } from "vitest";

import { navForRole } from "@/config/navigation";
import {
  createDispatch,
  getDispatchDetail,
  updateDispatchStatus,
} from "@/services/dispatch-service";
import {
  cancelInvoice,
  createInvoice,
  generateInvoice,
  getEligiblePartsForWorkOrder,
  getInvoiceDetail,
} from "@/services/invoice-service";
import {
  canManageDispatch,
  canManageInvoices,
  canPerformQcInspection,
  canReadDispatch,
  canReadInvoices,
  canReadQc,
} from "@/services/qc-dispatch-permissions";
import { resetQcDispatchMockData } from "@/services/qc-dispatch-store";
import {
  deriveQcStatusFromPieceCounts,
  getQcSubmissionDetail,
  inspectQcPiece,
} from "@/services/qc-service";

describe("Individual-Piece QC Management, Invoices, and Dispatch Modules", () => {
  beforeEach(() => {
    resetQcDispatchMockData();
  });

  describe("Role-Based Access Control (all 6 roles)", () => {
    it("grants read/monitor access to Owner & Admin and restricts write workflows to QC and Dispatch roles", () => {
      for (const role of ["owner", "admin"] as const) {
        expect(canReadQc(role)).toBe(true);
        expect(canPerformQcInspection(role)).toBe(false);
        expect(canReadInvoices(role)).toBe(true);
        expect(canManageInvoices(role)).toBe(false);
        expect(canReadDispatch(role)).toBe(true);
        expect(canManageDispatch(role)).toBe(false);
      }

      for (const role of ["planner", "shopfloor"] as const) {
        expect(canReadQc(role)).toBe(false);
        expect(canPerformQcInspection(role)).toBe(false);
        expect(canReadInvoices(role)).toBe(false);
        expect(canManageInvoices(role)).toBe(false);
        expect(canReadDispatch(role)).toBe(false);
        expect(canManageDispatch(role)).toBe(false);
      }

      expect(canReadQc("qc")).toBe(true);
      expect(canPerformQcInspection("qc")).toBe(true);
      expect(canReadInvoices("qc")).toBe(false);
      expect(canManageInvoices("qc")).toBe(false);
      expect(canReadDispatch("qc")).toBe(false);
      expect(canManageDispatch("qc")).toBe(false);

      expect(canReadQc("dispatch")).toBe(false);
      expect(canPerformQcInspection("dispatch")).toBe(false);
      expect(canReadInvoices("dispatch")).toBe(true);
      expect(canManageInvoices("dispatch")).toBe(true);
      expect(canReadDispatch("dispatch")).toBe(true);
      expect(canManageDispatch("dispatch")).toBe(true);
    });

    it("hides QC/Commercial sidebar links from unauthorized roles", () => {
      const flatTitles = (role: Parameters<typeof navForRole>[0]) =>
        navForRole(role).flatMap((g) => g.items.map((i) => i.title));

      expect(flatTitles("planner")).not.toContain("Quality Control");
      expect(flatTitles("planner")).not.toContain("Invoices");
      expect(flatTitles("shopfloor")).not.toContain("Quality Control");
      expect(flatTitles("qc")).toContain("Quality Control");
      expect(flatTitles("qc")).not.toContain("Invoices");
      expect(flatTitles("dispatch")).toContain("Invoices");
      expect(flatTitles("dispatch")).toContain("Dispatch");
      expect(flatTitles("dispatch")).not.toContain("Quality Control");
    });
  });

  describe("Individual piece inspection, aggregate derivation, rework reinspection & duplicate blocking", () => {
    it("derives QC submission status cleanly from piece counts", () => {
      expect(
        deriveQcStatusFromPieceCounts({
          submitted: 5,
          accepted: 0,
          rejected: 0,
          rework: 0,
          pending: 5,
          inspected: 0,
        }),
      ).toBe("PENDING_QC");
      expect(
        deriveQcStatusFromPieceCounts({
          submitted: 5,
          accepted: 2,
          rejected: 1,
          rework: 1,
          pending: 1,
          inspected: 4,
        }),
      ).toBe("PARTIALLY_ACCEPTED");
      expect(
        deriveQcStatusFromPieceCounts({
          submitted: 5,
          accepted: 0,
          rejected: 2,
          rework: 3,
          pending: 0,
          inspected: 5,
        }),
      ).toBe("REWORK_PENDING");
    });

    it("tracks individual pieces (001..005), calculates aggregates, supports rework reinspection with immutable history & blocks duplicates", async () => {
      const initial = await getQcSubmissionDetail("qc-sub-2");
      expect(initial?.submittedQuantity).toBe(5);
      expect(initial?.pieces.map((p) => p.pieceCode)).toEqual([
        "SAS-BRK-77-001",
        "SAS-BRK-77-002",
        "SAS-BRK-77-003",
        "SAS-BRK-77-004",
        "SAS-BRK-77-005",
      ]);

      // 001: Accepted, 002: Accepted, 003: Rejected, 004: Rework, 005 left Pending
      await inspectQcPiece({
        qcPieceId: "qc-p-201",
        outcome: "ACCEPTED",
        remarks: "Bracket 1 passed CMM check",
        inspectedBy: "Deepa Varghese",
      });
      await inspectQcPiece({
        qcPieceId: "qc-p-202",
        outcome: "ACCEPTED",
        remarks: "Bracket 2 passed CMM check",
        inspectedBy: "Deepa Varghese",
      });
      await inspectQcPiece({
        qcPieceId: "qc-p-203",
        outcome: "REJECTED",
        remarks: "Slot width out of tolerance",
        inspectedBy: "Deepa Varghese",
      });
      const midState = await inspectQcPiece({
        qcPieceId: "qc-p-204",
        outcome: "REWORK",
        remarks: "Burr removal needed on mounting hole",
        inspectedBy: "Deepa Varghese",
      });

      expect(midState.submittedQuantity).toBe(5);
      expect(midState.inspectedQuantity).toBe(4);
      expect(midState.pendingQuantity).toBe(1);
      expect(midState.acceptedQuantity).toBe(2);
      expect(midState.rejectedQuantity).toBe(1);
      expect(midState.reworkQuantity).toBe(1);
      expect(midState.eligibleForInvoiceQuantity).toBe(2);
      expect(midState.qcStatus).toBe("PARTIALLY_ACCEPTED");

      // Only accepted pieces 001 & 002 are invoice eligible; rework piece 004 & rejected 003 excluded
      const eligibleMid = await getEligiblePartsForWorkOrder("wo-demo-3");
      const bracketEligMid = eligibleMid.find((p) => p.workOrderPartId === "wop-demo-301")!;
      expect(bracketEligMid.remainingEligibleQuantity).toBe(2);
      expect(bracketEligMid.eligiblePieceCodes).toEqual(["SAS-BRK-77-001", "SAS-BRK-77-002"]);

      // Duplicate inspection on finalized ACCEPTED piece 001 or REJECTED piece 003 is blocked
      await expect(
        inspectQcPiece({
          qcPieceId: "qc-p-201",
          outcome: "REJECTED",
          inspectedBy: "Deepa Varghese",
        }),
      ).rejects.toThrow(/duplicate inspection blocked/i);
      await expect(
        inspectQcPiece({
          qcPieceId: "qc-p-203",
          outcome: "ACCEPTED",
          inspectedBy: "Deepa Varghese",
        }),
      ).rejects.toThrow(/duplicate inspection blocked/i);

      // Reinspection of Rework piece 004 -> ACCEPTED appends Cycle 2 preserving Cycle 1
      const afterReworkPass = await inspectQcPiece({
        qcPieceId: "qc-p-204",
        outcome: "ACCEPTED",
        remarks: "Cycle 2 hole chamfer verified OK",
        inspectedBy: "Deepa Varghese",
      });
      expect(afterReworkPass.acceptedQuantity).toBe(3);
      expect(afterReworkPass.reworkQuantity).toBe(0);
      expect(afterReworkPass.pendingQuantity).toBe(1);
      expect(afterReworkPass.eligibleForInvoiceQuantity).toBe(3);
      expect(afterReworkPass.history).toHaveLength(5);

      const piece4 = afterReworkPass.pieces.find((p) => p.id === "qc-p-204")!;
      expect(piece4.inspectionCount).toBe(2);
      expect(piece4.history.map((h) => [h.cycleNumber, h.previousStatus, h.outcome])).toEqual([
        [2, "REWORK", "ACCEPTED"],
        [1, "PENDING", "REWORK"],
      ]);

      // Invoice eligibility now includes SAS-BRK-77-004 as well
      const eligibleFinal = await getEligiblePartsForWorkOrder("wo-demo-3");
      expect(
        eligibleFinal.find((p) => p.workOrderPartId === "wop-demo-301")?.eligiblePieceCodes,
      ).toEqual(["SAS-BRK-77-001", "SAS-BRK-77-002", "SAS-BRK-77-004"]);
    });
  });

  describe("Invoice eligibility, duplicate piece prevention, part-wise & full WO creation", () => {
    it("prevents invoicing unaccepted/rejected/rework pieces and blocks double invoicing of the same piece", async () => {
      // wop-demo-401 has 0 accepted (3 rework, 2 rejected) -> 0 eligible
      // wop-demo-402 has 6 accepted, 4 invoiced (pieces 001..004) -> 2 remaining eligible (pieces 005, 006)
      await expect(
        createInvoice({
          workOrderId: "wo-demo-4",
          creationMode: "PART_WISE",
          invoiceDate: "2026-12-01",
          status: "GENERATED",
          createdBy: "Vikram Shetty",
          items: [{ workOrderPartId: "wop-demo-401", invoicedQuantity: 1, unitPrice: 1800 }],
        }),
      ).rejects.toThrow(/0 remaining accepted uninvoiced quantity/);

      // Trying to explicitly claim rejected piece qc-p-401 fails
      await expect(
        createInvoice({
          workOrderId: "wo-demo-4",
          creationMode: "PART_WISE",
          invoiceDate: "2026-12-01",
          status: "GENERATED",
          createdBy: "Vikram Shetty",
          items: [
            {
              workOrderPartId: "wop-demo-402",
              invoicedQuantity: 1,
              claimedPieceIds: ["qc-p-501"], // already invoiced on inv-demo-4!
              unitPrice: 950,
            },
          ],
        }),
      ).rejects.toThrow(/not eligible for invoicing/i);

      // Exceeding remaining eligible (2) on wop-demo-402 must fail
      await expect(
        createInvoice({
          workOrderId: "wo-demo-4",
          creationMode: "PART_WISE",
          invoiceDate: "2026-12-01",
          status: "GENERATED",
          createdBy: "Vikram Shetty",
          items: [{ workOrderPartId: "wop-demo-402", invoicedQuantity: 3, unitPrice: 950 }],
        }),
      ).rejects.toThrow(/exceeds remaining eligible quantity \(2\)/);

      // Partial part-wise invoice for 1 of remaining 2 (claims KPM-BUS-04-005)
      const partial = await createInvoice({
        workOrderId: "wo-demo-4",
        creationMode: "PART_WISE",
        invoiceDate: "2026-12-01",
        status: "DRAFT",
        createdBy: "Vikram Shetty",
        items: [{ workOrderPartId: "wop-demo-402", invoicedQuantity: 1, unitPrice: 950 }],
      });
      expect(partial.totalQuantity).toBe(1);
      expect(partial.items[0]?.claimedPieceCodes).toEqual(["KPM-BUS-04-005"]);

      // Second invoice can only claim remaining 1 piece (KPM-BUS-04-006)
      await expect(
        createInvoice({
          workOrderId: "wo-demo-4",
          creationMode: "PART_WISE",
          invoiceDate: "2026-12-01",
          status: "GENERATED",
          createdBy: "Vikram Shetty",
          items: [{ workOrderPartId: "wop-demo-402", invoicedQuantity: 2, unitPrice: 950 }],
        }),
      ).rejects.toThrow(/exceeds remaining eligible quantity \(1\)/);

      // Cancelling the draft invoice releases piece 005 back to eligible (2 remaining)
      await cancelInvoice(partial.id);
      const refreshedParts = await getEligiblePartsForWorkOrder("wo-demo-4");
      expect(
        refreshedParts.find((p) => p.workOrderPartId === "wop-demo-402")?.remainingEligibleQuantity,
      ).toBe(2);
    });

    it("creates Full Work Order invoice covering multiple eligible parts and supports DRAFT -> GENERATED", async () => {
      // Accept 2 pieces on wop-demo-301 (WO-000003 also has wop-demo-302 with 3 remaining accepted pieces)
      await inspectQcPiece({
        qcPieceId: "qc-p-201",
        outcome: "ACCEPTED",
        inspectedBy: "Deepa Varghese",
      });
      await inspectQcPiece({
        qcPieceId: "qc-p-202",
        outcome: "ACCEPTED",
        inspectedBy: "Deepa Varghese",
      });

      const eligible = await getEligiblePartsForWorkOrder("wo-demo-3");
      const itemsToBill = eligible
        .filter((p) => p.remainingEligibleQuantity > 0)
        .map((p) => ({
          workOrderPartId: p.workOrderPartId,
          invoicedQuantity: p.remainingEligibleQuantity,
          unitPrice: p.defaultUnitPrice,
        }));

      expect(itemsToBill).toHaveLength(2);

      const fullInv = await createInvoice({
        workOrderId: "wo-demo-3",
        creationMode: "FULL_WORK_ORDER",
        invoiceDate: "2026-12-01",
        status: "DRAFT",
        createdBy: "Vikram Shetty",
        items: itemsToBill,
      });

      expect(fullInv.status).toBe("DRAFT");
      expect(fullInv.items).toHaveLength(2);
      expect(fullInv.totalQuantity).toBe(5); // 2 + 3

      const generated = await generateInvoice(fullInv.id);
      expect(generated.status).toBe("GENERATED");

      const detailCheck = await getInvoiceDetail(fullInv.id);
      expect(detailCheck?.status).toBe("GENERATED");
    });
  });

  describe("Dispatch creation, duplicate blocking, and status transitions", () => {
    it("creates dispatch only for GENERATED invoices, prevents duplicates, and enforces linear status updates", async () => {
      await expect(
        createDispatch({
          invoiceId: "inv-demo-2",
          dispatchDate: "2026-12-01",
          createdBy: "Vikram Shetty",
        }),
      ).rejects.toThrow(/only be created from a GENERATED invoice/);

      await expect(
        createDispatch({
          invoiceId: "inv-demo-1",
          dispatchDate: "2026-12-01",
          createdBy: "Vikram Shetty",
        }),
      ).rejects.toThrow(/Duplicate dispatch creation is not allowed/);

      const created = await createDispatch({
        invoiceId: "inv-demo-6",
        dispatchDate: "2026-12-01",
        dispatchReferenceNumber: "LR-9091",
        transportDetails: "Express Cargo",
        remarks: "Initial staging",
        createdBy: "Vikram Shetty",
      });
      expect(created.status).toBe("PENDING");
      expect(created.history).toHaveLength(1);

      await expect(
        updateDispatchStatus({
          dispatchId: created.id,
          nextStatus: "DISPATCHED",
          changedBy: "Vikram Shetty",
        }),
      ).rejects.toThrow(/Invalid dispatch status transition/);

      const ready = await updateDispatchStatus({
        dispatchId: created.id,
        nextStatus: "READY_FOR_DISPATCH",
        changedBy: "Vikram Shetty",
      });
      expect(ready.status).toBe("READY_FOR_DISPATCH");

      const dispatched = await updateDispatchStatus({
        dispatchId: created.id,
        nextStatus: "DISPATCHED",
        changedBy: "Vikram Shetty",
      });
      expect(dispatched.status).toBe("DISPATCHED");

      const delivered = await updateDispatchStatus({
        dispatchId: created.id,
        nextStatus: "DELIVERED",
        changedBy: "Vikram Shetty",
      });
      expect(delivered.status).toBe("DELIVERED");
      expect(delivered.history).toHaveLength(4);

      const finalFetch = await getDispatchDetail(created.id);
      expect(finalFetch?.status).toBe("DELIVERED");

      const sub1 = await getQcSubmissionDetail("qc-sub-1");
      expect(sub1?.qcStatus).toBe("PARTIALLY_ACCEPTED");
    });
  });
});
