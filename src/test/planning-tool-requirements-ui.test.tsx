import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setAccessToken } from "@/lib/api-client";

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
if (typeof HTMLElement !== "undefined") {
  if (!HTMLElement.prototype.scrollIntoView) {
    HTMLElement.prototype.scrollIntoView = () => {};
  }
  if (!HTMLElement.prototype.hasPointerCapture) {
    HTMLElement.prototype.hasPointerCapture = () => false;
  }
}

const hoisted = vi.hoisted(() => ({
  erpState: {
    isAuthenticated: true,
    role: "planner" as "owner" | "admin" | "planner" | "shopfloor" | "qc" | "dispatch",
    authUser: {
      id: "user-planner-1",
      fullName: "Arun Planner",
      email: null,
      companyId: "comp-1",
      roleId: 3 as 1 | 2 | 3 | 4 | 5 | 6,
      permissions: ["production_plan:read", "work_order:plan"],
      deviceId: "dev-1",
      sessionId: "sess-1",
    },
  },
}));

vi.mock("@/context/erp-context", () => ({
  useErp: () => hoisted.erpState,
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({
    options,
    useParams: () => ({ planId: "plan-tool-1" }),
  }),
  useNavigate: () => vi.fn(),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));

import { Route as PlanDetailRoute } from "@/routes/_erp.planning.$planId";

const PlanDetailPage = (
  PlanDetailRoute as unknown as { options: { component: () => ReactNode } }
).options.component;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderPlanDetailPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <PlanDetailPage />
    </QueryClientProvider>,
  );
}

function selectOption(triggerLabel: RegExp | string, optionMatcher: RegExp | string) {
  const trigger = screen.getByLabelText(triggerLabel);
  fireEvent.click(trigger);
  if (!screen.queryByRole("option", { name: optionMatcher })) {
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
  }
  fireEvent.click(screen.getByRole("option", { name: optionMatcher }));
}

const TOOL_AVAILABLE = {
  id: "tool-1",
  toolCode: "EM-12-4F",
  toolName: "12mm 4F AlTiN End Mill",
  subType: "END_MILL",
  d1Mm: "12.000",
  lReachMm: "40.000",
  remainingLifeHours: "18.50",
  lifeStatus: "HEALTHY",
  toolCondition: "NEW",
  status: "AVAILABLE",
  archivedAt: null,
};

const TOOL_IN_USE = {
  id: "tool-2",
  toolCode: "EM-10-INUSE",
  toolName: "10mm Solid Carbide Mill",
  subType: "END_MILL",
  d1Mm: "10.000",
  lReachMm: "35.000",
  remainingLifeHours: "0.00",
  lifeStatus: "EXHAUSTED",
  toolCondition: "USED",
  status: "IN_USE",
  archivedAt: null,
};

const TOOL_RETIRED = {
  ...TOOL_AVAILABLE,
  id: "tool-3",
  toolCode: "EM-OLD",
  toolName: "Retired End Mill",
  status: "RETIRED",
};

function makeToolRequirement(overrides: Record<string, unknown> = {}) {
  return {
    id: "req-1",
    companyId: "comp-1",
    productionOperationId: "op-1",
    sequenceOrder: 1,
    pocketNumber: "T01",
    isRequired: true,
    toolSubType: "END_MILL",
    d1Mm: "12.000",
    rMm: "0.500",
    flutes: 4,
    minApMaxMm: "26.000",
    minLReachMm: "38.000",
    d2ShankMm: "12.000",
    minOalMm: "83.000",
    substrate: "CARBIDE",
    coating: "ALTIN",
    coolant: "THROUGH_SPINDLE",
    isoGroups: ["P", "M"],
    estimatedCuttingMinutes: "4.50",
    technicalNotes: "Use hydraulic chuck",
    preferredToolId: "tool-1",
    preferredTool: TOOL_AVAILABLE,
    availableMatchingToolsCount: 3,
    createdAt: "2026-12-03T10:00:00Z",
    updatedAt: "2026-12-03T10:00:00Z",
    ...overrides,
  };
}

function makePlanWithReqs(
  revStatus: "DRAFT" | "RELEASED" | "SUPERSEDED" | "CANCELLED",
  reqs: ReturnType<typeof makeToolRequirement>[],
) {
  const op = {
    id: "op-1",
    companyId: "comp-1",
    planRevisionId: "rev-tool-1",
    sequenceOrder: 1,
    operationNumber: "OP-010",
    operationName: "CNC Rough & Finish Pocket",
    operationCategory: "CNC_MACHINING",
    description: null,
    technicalInstructions: null,
    assignedMachineId: null,
    assignedMachine: null,
    maintenanceWarningAcknowledged: false,
    maintenanceAckNotes: null,
    workpieceLengthMm: null,
    workpieceWidthMm: null,
    workpieceHeightMm: null,
    workpieceWeightKg: null,
    estimatedSetupMinutes: "15.00",
    estimatedCycleMinutesPerPiece: "7.50",
    cncProgramNumber: "O3010",
    cncProgramRevision: "A",
    cncProgramReference: null,
    status: "DRAFT",
    toolRequirements: reqs,
    attachments: [],
    createdAt: "2026-12-03T09:00:00Z",
    updatedAt: "2026-12-03T09:00:00Z",
  };

  const rev = {
    id: "rev-tool-1",
    companyId: "comp-1",
    productionPlanId: "plan-tool-1",
    revisionNumber: 1,
    status: revStatus,
    plannedQuantity: "25",
    quantityIncreaseReason: null,
    stockForm: "BILLET",
    stockLengthMm: "220.00",
    stockWidthMm: "160.00",
    stockHeightMm: "80.00",
    stockWeightKg: "7.500",
    stockNotes: null,
    supersedesRevisionId: null,
    changeReason: null,
    notes: null,
    releasedById: revStatus === "RELEASED" ? "user-planner-1" : null,
    releasedAt: revStatus === "RELEASED" ? "2026-12-03T12:00:00Z" : null,
    cancelledById: null,
    cancelledAt: null,
    cancellationReason: revStatus === "CANCELLED" ? "Superseded design" : null,
    operationCount: 1,
    totalEstimatedSetupMinutes: "15.00",
    totalEstimatedCycleMinutesPerPiece: "7.50",
    operations: [op],
    createdAt: "2026-12-03T09:00:00Z",
    updatedAt: "2026-12-03T09:00:00Z",
  };

  return {
    id: "plan-tool-1",
    companyId: "comp-1",
    planNumber: "PLN-000880",
    workOrderPartId: "part-880",
    workOrderPart: {
      id: "part-880",
      workOrderId: "wo-880",
      workOrderNumber: "WO-000880",
      workOrderStatus: "RELEASED",
      workOrderTitle: "Servo Bracket Assembly",
      workOrderOrderDate: "2026-12-01",
      workOrderDueDate: "2026-12-30",
      positionNumber: 1,
      partNumber: "SRV-880",
      partName: "Servo Bracket",
      drawingNumber: "DRW-SRV-880",
      drawingRevision: "A",
      material: "SS316L",
      requiredQuantity: "25",
      unitOfMeasure: "NOS",
      priority: "STRICT",
      dueDate: "2026-12-24",
      technicalNotes: null,
    },
    status: revStatus === "CANCELLED" ? "CANCELLED" : revStatus === "RELEASED" ? "RELEASED" : "DRAFT",
    currentRevisionId: "rev-tool-1",
    activeReleasedRevisionId: revStatus === "RELEASED" ? "rev-tool-1" : null,
    currentRevision: rev,
    activeReleasedRevision: revStatus === "RELEASED" ? rev : null,
    revisions: [{ ...rev, operations: undefined }],
    batches: [],
    committedBatchQuantity: "0",
    remainingUncommittedQuantity: revStatus === "RELEASED" ? "25" : null,
    auditEvents: [],
    createdById: "user-planner-1",
    updatedById: "user-planner-1",
    createdAt: "2026-12-03T09:00:00Z",
    updatedAt: "2026-12-03T09:00:00Z",
  };
}

describe("Stage 3D Part 2D — Operation Tool Requirements Builder", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setAccessToken("test-planner-jwt");
    hoisted.erpState = {
      isAuthenticated: true,
      role: "planner",
      authUser: {
        id: "user-planner-1",
        fullName: "Arun Planner",
        email: null,
        companyId: "comp-1",
        roleId: 3,
        permissions: ["production_plan:read", "work_order:plan"],
        deviceId: "dev-1",
        sessionId: "sess-1",
      },
    };
  });

  afterEach(() => {
    setAccessToken(null);
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("renders empty state, enforces numeric/cross-field geometry validation & controlled enums, looks up preferred tool without allocating inventory, and displays backend crib matching warnings", async () => {
    let reqsState: Array<ReturnType<typeof makeToolRequirement>> = [];

    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url.includes("/tools")) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: [TOOL_AVAILABLE, TOOL_IN_USE, TOOL_RETIRED],
            pagination: { page: 1, limit: 100, totalItems: 3, totalPages: 1 },
          }),
        );
      }
      if (url.endsWith("/tool-requirements") && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}"));
        const created = makeToolRequirement({
          id: `req-${reqsState.length + 1}`,
          sequenceOrder: reqsState.length + 1,
          ...body,
          preferredTool:
            body.preferredToolId === TOOL_IN_USE.id
              ? TOOL_IN_USE
              : body.preferredToolId === TOOL_AVAILABLE.id
                ? TOOL_AVAILABLE
                : null,
          availableMatchingToolsCount: 0,
        });
        reqsState = [...reqsState, created];
        return Promise.resolve(jsonResponse({ success: true, data: created }, 201));
      }
      if (url.endsWith("/production-plans/plan-tool-1") && method === "GET") {
        return Promise.resolve(jsonResponse({ success: true, data: makePlanWithReqs("DRAFT", reqsState) }));
      }
      if (url.endsWith("/revisions") && method === "GET") {
        const plan = makePlanWithReqs("DRAFT", reqsState);
        return Promise.resolve(jsonResponse({ success: true, data: plan.revisions }));
      }
      if (url.endsWith("/revisions/rev-tool-1") && method === "GET") {
        const plan = makePlanWithReqs("DRAFT", reqsState);
        return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });
    globalThis.fetch = fetchMock;

    renderPlanDetailPage();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Manage tool requirements for OP-010/i })).toBeInTheDocument();
    });

    // Expand tool requirements panel for OP-010
    fireEvent.click(screen.getByRole("button", { name: /Manage tool requirements for OP-010/i }));
    expect(screen.getByText(/No tool requirements for OP-010/i)).toBeInTheDocument();

    // Open Add Tool Requirement modal
    fireEvent.click(screen.getAllByRole("button", { name: /^Add Tool Requirement$/i })[0]!);

    // Verify BORING_BAR disables flutes (non-fluted type)
    selectOption(/Tool Sub-Type \*/i, /Boring Bar/i);
    expect(screen.getByLabelText(/Flutes/i)).toBeDisabled();

    // Switch back to End Mill
    selectOption(/Tool Sub-Type \*/i, /End Mill/i);
    expect(screen.getByLabelText(/Flutes/i)).not.toBeDisabled();

    // Reject precision >3 decimals and cross-field constraint minApMaxMm > minLReachMm
    fireEvent.change(screen.getByLabelText(/Cutting Diameter D1/i), {
      target: { value: "12.1234" },
    });
    fireEvent.change(screen.getByLabelText(/Min ap_max \/ Flute Len/i), {
      target: { value: "45.000" },
    });
    fireEvent.change(screen.getByLabelText(/Min Reach L_reach/i), {
      target: { value: "30.000" },
    });
    fireEvent.change(screen.getByLabelText(/Min Overall Length OAL/i), {
      target: { value: "25.000" },
    });

    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: /^Add Tool Requirement$/i }),
    );
    await waitFor(() => {
      expect(
        screen.getByText(/Cutting diameter \(D1\) must be greater than zero with up to 3 decimal places/i),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Min reach \(L_reach\) cannot exceed min overall length \(OAL\)/i),
      ).toBeInTheDocument();
    });

    // Enter valid mm dimensions, enums, ISO groups & IN_USE preferred tool (blocks RETIRED option)
    fireEvent.change(screen.getByLabelText(/Pocket \/ Tool Station/i), {
      target: { value: "T04" },
    });
    fireEvent.change(screen.getByLabelText(/Cutting Diameter D1/i), {
      target: { value: "10.000" },
    });
    fireEvent.change(screen.getByLabelText(/Corner Radius R/i), {
      target: { value: "0.500" },
    });
    fireEvent.change(screen.getByLabelText(/Flutes/i), {
      target: { value: "4" },
    });
    fireEvent.change(screen.getByLabelText(/Min ap_max \/ Flute Len/i), {
      target: { value: "20.000" },
    });
    fireEvent.change(screen.getByLabelText(/Min Reach L_reach/i), {
      target: { value: "35.000" },
    });
    fireEvent.change(screen.getByLabelText(/Min Overall Length OAL/i), {
      target: { value: "80.000" },
    });

    selectOption(/Substrate/i, /Solid Carbide/i);
    selectOption(/Coating/i, /AlTiN/i);
    selectOption(/Required Coolant/i, /Through Spindle \(TSC\)/i);
    fireEvent.click(screen.getByLabelText(/ISO P Steel/i));
    fireEvent.click(screen.getByLabelText(/ISO M Stainless/i));

    // Verify RETIRED tool option is disabled in Preferred Tool dropdown and select IN_USE tool to verify warning
    const prefTrigger = screen.getByLabelText("Preferred Tool");
    fireEvent.click(prefTrigger);
    if (!screen.queryByRole("option", { name: /EM-OLD/ })) {
      fireEvent.keyDown(prefTrigger, { key: "ArrowDown" });
    }
    expect(screen.getByRole("option", { name: /EM-OLD/ })).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(screen.getByRole("option", { name: /EM-10-INUSE/ }));

    expect(screen.getByText(/currently has status/i)).toBeInTheDocument();

    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: /^Add Tool Requirement$/i }),
    );

    await waitFor(() => {
      expect(screen.getByTestId("tool-req-card-1")).toBeInTheDocument();
    });

    const card = screen.getByTestId("tool-req-card-1");
    expect(within(card).getByText(/Pocket T04/)).toBeInTheDocument();
    expect(within(card).getByText(/D1 10\.000mm/)).toBeInTheDocument();
    expect(within(card).getByText(/ISO: P, M/)).toBeInTheDocument();
    expect(within(card).getByText(/0 AVAILABLE crib matches/)).toBeInTheDocument();
    expect(within(card).getByText(/Unavailable\/low-life/)).toBeInTheDocument();

    // Confirm ZERO physical tool allocation / inventory mutation calls were ever issued
    const calledUrls = fetchMock.mock.calls.map(([u]) => String(u));
    expect(
      calledUrls.some((u) => u.includes("allocat") || u.includes("consume-life") || u.includes("status")),
    ).toBe(false);
  });

  it("supports viewing details, editing, removing/archiving with confirmation, and handles API 409 conflicts", async () => {
    let reqsState = [makeToolRequirement()];
    let failNextDelete = true;

    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url.includes("/tools")) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: [TOOL_AVAILABLE],
            pagination: { page: 1, limit: 100, totalItems: 1, totalPages: 1 },
          }),
        );
      }
      if (url.endsWith("/tool-requirements/req-1") && method === "PATCH") {
        const body = JSON.parse(String(init?.body ?? "{}"));
        reqsState = [{ ...reqsState[0]!, ...body }];
        return Promise.resolve(jsonResponse({ success: true, data: reqsState[0] }));
      }
      if (url.endsWith("/tool-requirements/req-1") && method === "DELETE") {
        if (failNextDelete) {
          failNextDelete = false;
          return Promise.resolve(
            jsonResponse(
              { success: false, error: { message: "Revision locked concurrently." } },
              409,
            ),
          );
        }
        reqsState = [];
        return Promise.resolve(
          jsonResponse({ success: true, data: { removedToolRequirementId: "req-1", remainingCount: 0 } }),
        );
      }
      if (url.endsWith("/production-plans/plan-tool-1") && method === "GET") {
        return Promise.resolve(jsonResponse({ success: true, data: makePlanWithReqs("DRAFT", reqsState) }));
      }
      if (url.endsWith("/revisions") && method === "GET") {
        const plan = makePlanWithReqs("DRAFT", reqsState);
        return Promise.resolve(jsonResponse({ success: true, data: plan.revisions }));
      }
      if (url.endsWith("/revisions/rev-tool-1") && method === "GET") {
        const plan = makePlanWithReqs("DRAFT", reqsState);
        return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });
    globalThis.fetch = fetchMock;

    renderPlanDetailPage();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Manage tool requirements for OP-010/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /Manage tool requirements for OP-010/i }));

    // View details modal
    fireEvent.click(screen.getByRole("button", { name: "View tool requirement #1" }));
    await waitFor(() => {
      const dialog = screen.getByRole("dialog");
      expect(within(dialog).getByText(/3 AVAILABLE matching tools in crib/i)).toBeInTheDocument();
      expect(within(dialog).getByText("Use hydraulic chuck")).toBeInTheDocument();
    });
    fireEvent.click(screen.getAllByRole("button", { name: /^Close$/i })[0]!);

    // Edit requirement -> toggle Optional & save
    fireEvent.click(screen.getByRole("button", { name: "Edit tool requirement #1" }));
    fireEvent.change(screen.getByLabelText(/Pocket \/ Tool Station/i), {
      target: { value: "T09" },
    });
    fireEvent.click(screen.getByLabelText(/Mandatory requirement/i));
    fireEvent.click(screen.getByRole("button", { name: /^Save Tool Requirement$/i }));

    await waitFor(() => {
      expect(screen.getByText(/Pocket T09/)).toBeInTheDocument();
      expect(screen.getByText("Optional")).toBeInTheDocument();
    });

    // Remove confirmation -> first attempt triggers 409 error inline, retry succeeds cleanly
    fireEvent.click(screen.getByRole("button", { name: "Remove tool requirement #1" }));
    fireEvent.click(screen.getByRole("button", { name: /Confirm Remove/i }));
    await waitFor(() => {
      expect(screen.getByText("Revision locked concurrently.")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Confirm Remove/i }));
    await waitFor(() => {
      expect(screen.getByText(/No tool requirements for OP-010/i)).toBeInTheDocument();
    });
  });

  it("enforces DRAFT-only editing across RELEASED/SUPERSEDED/CANCELLED revisions, Owner/Admin read-only access, and blocks unauthorized roles", async () => {
    const req = makeToolRequirement();

    for (const status of ["RELEASED", "SUPERSEDED", "CANCELLED"] as const) {
      globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
        const url = String(input);
        const plan = makePlanWithReqs(status, [req]);
        if (url.endsWith("/production-plans/plan-tool-1")) {
          return Promise.resolve(jsonResponse({ success: true, data: plan }));
        }
        if (url.endsWith("/revisions")) {
          return Promise.resolve(jsonResponse({ success: true, data: plan.revisions }));
        }
        if (url.endsWith("/revisions/rev-tool-1")) {
          return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
        }
        return Promise.resolve(jsonResponse({ success: true, data: null }));
      });

      const { unmount } = renderPlanDetailPage();
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Manage tool requirements for OP-010/i }),
        ).toBeInTheDocument();
      });
      fireEvent.click(screen.getByRole("button", { name: /Manage tool requirements for OP-010/i }));

      expect(
        screen.getByText(new RegExp(`Tool requirements are locked because this revision is ${status}`, "i")),
      ).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Add Tool Requirement/i })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Edit tool requirement/i })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Remove tool requirement/i })).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "View tool requirement #1" })).toBeInTheDocument();
      unmount();
    }

    // Owner/Admin has read-only access even on DRAFT revision
    hoisted.erpState = {
      ...hoisted.erpState,
      role: "admin",
      authUser: { ...hoisted.erpState.authUser, roleId: 2, permissions: ["production_plan:read"] },
    };
    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      const plan = makePlanWithReqs("DRAFT", [req]);
      if (url.endsWith("/production-plans/plan-tool-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan }));
      }
      if (url.endsWith("/revisions")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan.revisions }));
      }
      if (url.endsWith("/revisions/rev-tool-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });
    const adminView = renderPlanDetailPage();
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Manage tool requirements for OP-010/i }),
      ).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /Manage tool requirements for OP-010/i }));
    expect(screen.queryByRole("button", { name: /Add Tool Requirement/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Edit tool requirement/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Remove tool requirement/i })).not.toBeInTheDocument();
    adminView.unmount();

    // Shop Floor, QC, and Dispatch remain blocked via Unauthorized
    for (const deniedRole of ["shopfloor", "qc", "dispatch"] as const) {
      hoisted.erpState = {
        ...hoisted.erpState,
        role: deniedRole,
        authUser: { ...hoisted.erpState.authUser, roleId: 4, permissions: ["production_plan:read"] },
      };
      const deniedView = renderPlanDetailPage();
      expect(screen.getByText("Unauthorized access")).toBeInTheDocument();
      deniedView.unmount();
    }
  });
});
