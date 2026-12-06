import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { CurrentShiftBanner } from "@/components/qc/current-shift-banner";
import { QcPieceInspector } from "@/components/qc/qc-piece-inspector";
import { resetDemoGstShiftStore } from "@/services/demo-gst-shift-service";
import { resetQcDispatchMockData } from "@/services/qc-dispatch-store";
import { getQcSubmissionDetail, inspectQcPiece } from "@/services/qc-service";
import type { QcInspectionOutcome, QcSubmissionDetail } from "@/types/qc-dispatch";

function LiveHarness({ initial }: { initial: QcSubmissionDetail }) {
  const [submission, setSubmission] = useState(initial);
  const [isPending, setIsPending] = useState(false);

  async function handleInspect(payload: {
    qcPieceId: string;
    outcome: QcInspectionOutcome;
    remarks?: string | undefined;
  }) {
    setIsPending(true);
    try {
      const updated = await inspectQcPiece({
        ...payload,
        inspectedBy: "Deepa Varghese",
      });
      setSubmission(updated);
      return updated;
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div>
      <div data-testid="aggregates">
        {`Total:${submission.submittedQuantity}|Inspected:${submission.inspectedQuantity}|Pending:${submission.pendingQuantity}|Accepted:${submission.acceptedQuantity}|Rejected:${submission.rejectedQuantity}|Rework:${submission.reworkQuantity}`}
      </div>
      <QcPieceInspector
        submission={submission}
        canInspect
        isPending={isPending}
        onInspectPiece={handleInspect}
      />
    </div>
  );
}

describe("QcPieceInspector UI — Individual Piece Workflow", () => {
  beforeEach(() => {
    resetQcDispatchMockData();
  });

  it("inspects pieces 001..004 individually, auto-advances to next pending piece, and reinspects rework piece", async () => {
    const initial = (await getQcSubmissionDetail("qc-sub-2"))!;
    expect(initial.pieces).toHaveLength(5);

    render(<LiveHarness initial={initial} />);

    // Initially selects first pending piece SAS-BRK-77-001
    expect(screen.getByTestId("selected-piece-code")).toHaveTextContent("SAS-BRK-77-001");

    // 1. Accept piece 001 -> auto-advances to SAS-BRK-77-002
    fireEvent.click(screen.getByRole("button", { name: /^Accept$/i }));
    fireEvent.change(screen.getByLabelText(/Remarks/i), {
      target: { value: "Piece 1 CMM pass" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Submit inspection result for SAS-BRK-77-001/i }));

    await waitFor(() => {
      expect(screen.getByTestId("selected-piece-code")).toHaveTextContent("SAS-BRK-77-002");
    });

    // 2. Reject piece 002 -> auto-advances to SAS-BRK-77-003
    fireEvent.click(screen.getByRole("button", { name: /^Reject$/i }));
    fireEvent.click(screen.getByRole("button", { name: /Submit inspection result for SAS-BRK-77-002/i }));

    await waitFor(() => {
      expect(screen.getByTestId("selected-piece-code")).toHaveTextContent("SAS-BRK-77-003");
    });

    // 3. Rework piece 003 -> auto-advances to SAS-BRK-77-004
    fireEvent.click(screen.getByRole("button", { name: /^Rework$/i }));
    fireEvent.change(screen.getByLabelText(/Remarks/i), {
      target: { value: "Deburr bracket hole" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Submit inspection result for SAS-BRK-77-003/i }));

    await waitFor(() => {
      expect(screen.getByTestId("selected-piece-code")).toHaveTextContent("SAS-BRK-77-004");
    });

    // Verify aggregate summary updated automatically
    expect(screen.getByTestId("aggregates")).toHaveTextContent(
      "Total:5|Inspected:3|Pending:2|Accepted:1|Rejected:1|Rework:1",
    );

    // Click Next Pending button -> moves from 004 to 005
    fireEvent.click(screen.getByRole("button", { name: /Next Pending/i }));
    expect(screen.getByTestId("selected-piece-code")).toHaveTextContent("SAS-BRK-77-005");

    // Click Next Rework button -> opens SAS-BRK-77-003 for reinspection Cycle 2
    fireEvent.click(screen.getByRole("button", { name: /Next Rework/i }));
    expect(screen.getByTestId("selected-piece-code")).toHaveTextContent("SAS-BRK-77-003");
    expect(screen.getByText(/Rework cycle #2/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Accept$/i }));
    fireEvent.change(screen.getByLabelText(/Remarks/i), {
      target: { value: "Rework chamfer verified" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Submit inspection result for SAS-BRK-77-003/i }));

    await waitFor(() => {
      expect(screen.getByTestId("aggregates")).toHaveTextContent(
        "Total:5|Inspected:3|Pending:2|Accepted:2|Rejected:1|Rework:0",
      );
    });

    // Viewing finalized piece 001 shows read-only lock banner (no submit button)
    const p1Row = screen.getByTestId("qc-piece-row-SAS-BRK-77-001");
    fireEvent.click(p1Row.querySelector("button")!);
    expect(screen.getByTestId("selected-piece-code")).toHaveTextContent("SAS-BRK-77-001");
    expect(screen.getByText(/Duplicate inspection is prevented/i)).toBeInTheDocument();
  });

  it("displays active scheduled shift, timing, and colour on QC pages and Unscheduled when none configured", async () => {
    resetDemoGstShiftStore("2026-12-03");
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <CurrentShiftBanner nowOverride={new Date(2026, 11, 3, 10, 30, 0)} />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("qc-current-shift-banner")).toHaveTextContent("Morning Shift");
    });
    expect(screen.getByTestId("qc-current-shift-banner")).toHaveTextContent("06:00 – 14:00");
    expect(screen.getByTestId("qc-current-shift-banner")).toHaveTextContent("#2563EB");
    expect(screen.getByTestId("qc-shift-color-swatch")).toHaveStyle({
      backgroundColor: "#2563EB",
    });

    // Sunday 2026-12-06 has no scheduled shifts -> must display Unscheduled
    rerender(
      <QueryClientProvider client={queryClient}>
        <CurrentShiftBanner nowOverride={new Date(2026, 11, 6, 10, 30, 0)} />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("qc-current-shift-banner")).toHaveTextContent("UNSCHEDULED");
    });
    expect(screen.getByTestId("qc-current-shift-banner")).toHaveTextContent("Unscheduled today");
  });
});
