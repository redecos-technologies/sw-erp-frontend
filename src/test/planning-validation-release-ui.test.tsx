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
    useParams: () => ({ planId: "plan-rel-1" }),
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

const SAMPLE_REQ = {
  id: "req-nav-1",
  companyId: "comp-1",
  productionOperationId: "op-nav-1",
  sequenceOrder: 1,
  pocketNumber: "T01",
  isRequired: true,
  toolSubType: "END_MILL",
  d1Mm: "12.000",
  rMm: "0.500",
  flutes: 4,
  minApMaxMm: "24.000",
  minLReachMm: "36.000",
  d2ShankMm: "12.000",
  minOalMm: "80.000",
  substrate: "CARBIDE",
  coating: "TIALN",
  coolant: "FLOOD",
  isoGroups: ["P"],
  estimatedCuttingMinutes: "4.00",
  technicalNotes: null,
  preferredToolId: null,
  preferredTool: null,
  availableMatchingToolsCount: 0,
  createdAt: "2026-12-04T09:00:00Z",
  updatedAt: "2026-12-04T09:00:00Z",
};

const SAMPLE_OP = {
  id: "op-nav-1",
  companyId: "comp-1",
  planRevisionId: "rev-2-draft",
  sequenceOrder: 1,
  operationNumber: "OP-010",
  operationName: "CNC Rough & Finish Profile",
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
  estimatedSetupMinutes: "20.00",
  estimatedCycleMinutesPerPiece: "10.00",
  cncProgramNumber: null,
  cncProgramRevision: null,
  cncProgramReference: null,
  status: "DRAFT",
  toolRequirements: [SAMPLE_REQ],
  attachments: [],
  createdAt: "2026-12-04T09:00:00Z",
  updatedAt: "2026-12-04T09:00:00Z",
};

const REV_1_ACTIVE = {
  id: "rev-1-rel",
  companyId: "comp-1",
  productionPlanId: "plan-rel-1",
  revisionNumber: 1,
  status: "RELEASED" as const,
  plannedQuantity: "30",
  quantityIncreaseReason: null,
  stockForm: "BILLET" as const,
  stockLengthMm: "240.00",
  stockWidthMm: "160.00",
  stockHeightMm: "70.00",
  stockWeightKg: "8.200",
  stockNotes: null,
  supersedesRevisionId: null,
  changeReason: null,
  notes: "Initial release",
  releasedById: "user-planner-1",
  releasedAt: "2026-12-01T10:00:00Z",
  cancelledById: null,
  cancelledAt: null,
  cancellationReason: null,
  operationCount: 1,
  totalEstimatedSetupMinutes: "20.00",
  totalEstimatedCycleMinutesPerPiece: "10.00",
  operations: [{ ...SAMPLE_OP, id: "op-r1", planRevisionId: "rev-1-rel", status: "RELEASED" }],
  createdAt: "2026-12-01T08:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
};

const REV_2_DRAFT = {
  ...REV_1_ACTIVE,
  id: "rev-2-draft",
  revisionNumber: 2,
  status: "DRAFT" as const,
  plannedQuantity: "32",
  quantityIncreaseReason: "2 pcs first-article setup",
  supersedesRevisionId: "rev-1-rel",
  changeReason: "Update profile cutter reach",
  releasedById: null,
  releasedAt: null,
  operations: [SAMPLE_OP],
};

function makePlanState(options: {
  released: boolean;
  draftStockNotes?: string | null;
}) {
  const rev1Status = options.released ? ("SUPERSEDED" as const) : ("RELEASED" as const);
  const rev1 = { ...REV_1_ACTIVE, status: rev1Status };
  const rev2 = options.released
    ? {
        ...REV_2_DRAFT,
        status: "RELEASED" as const,
        releasedById: "user-planner-1",
        releasedAt: "2026-12-05T14:30:00Z",
        stockNotes: options.draftStockNotes ?? null,
        operations: [{ ...SAMPLE_OP, status: "RELEASED" }],
      }
    : { ...REV_2_DRAFT, stockNotes: options.draftStockNotes ?? null };

  return {
    id: "plan-rel-1",
    companyId: "comp-1",
    planNumber: "PLN-000950",
    workOrderPartId: "part-950",
    workOrderPart: {
      id: "part-950",
      workOrderId: "wo-950",
      workOrderNumber: "WO-000950",
      workOrderStatus: "RELEASED",
      workOrderTitle: "Spindle Collar",
      workOrderOrderDate: "2026-11-30",
      workOrderDueDate: "2026-12-30",
      positionNumber: 1,
      partNumber: "CLR-950",
      partName: "Precision Collar",
      drawingNumber: "DRW-CLR-950",
      drawingRevision: "R3",
      material: "EN24",
      requiredQuantity: "30",
      unitOfMeasure: "NOS",
      priority: "URGENT",
      dueDate: "2026-12-26",
      technicalNotes: null,
    },
    status: options.released ? "RELEASED" : "REVISION_IN_PROGRESS",
    currentRevisionId: "rev-2-draft",
    activeReleasedRevisionId: options.released ? "rev-2-draft" : "rev-1-rel",
    currentRevision: rev2,
    activeReleasedRevision: options.released ? rev2 : rev1,
    revisions: [
      { ...rev2, operations: undefined },
      { ...rev1, operations: undefined },
    ],
    batches: [],
    committedBatchQuantity: "10",
    remainingUncommittedQuantity: options.released ? "22" : "20",
    auditEvents: options.released
      ? [
          {
            id: "aud-4",
            productionPlanId: "plan-rel-1",
            planRevisionId: "rev-2-draft",
            eventType: "PLAN_RELEASED",
            previousStatus: "REVISION_IN_PROGRESS",
            newStatus: "RELEASED",
            actorUserId: "user-planner-1",
            remarks: "Approved for shop floor batching",
            metadata: { revisionNumber: 2, warningCount: 1 },
            createdAt: "2026-12-05T14:30:00Z",
          },
          {
            id: "aud-3",
            productionPlanId: "plan-rel-1",
            planRevisionId: "rev-1-rel",
            eventType: "REVISION_SUPERSEDED",
            previousStatus: "RELEASED",
            newStatus: "SUPERSEDED",
            actorUserId: "user-planner-1",
            remarks: "Superseded by revision v2",
            metadata: { revisionNumber: 1 },
            createdAt: "2026-12-05T14:30:00Z",
          },
          {
            id: "aud-2",
            productionPlanId: "plan-rel-1",
            planRevisionId: "rev-2-draft",
            eventType: "REVISION_CREATED",
            previousStatus: "RELEASED",
            newStatus: "REVISION_IN_PROGRESS",
            actorUserId: "user-planner-1",
            remarks: "Update profile cutter reach",
            metadata: { revisionNumber: 2 },
            createdAt: "2026-12-04T09:00:00Z",
          },
        ]
      : [
          {
            id: "aud-2",
            productionPlanId: "plan-rel-1",
            planRevisionId: "rev-2-draft",
            eventType: "REVISION_CREATED",
            previousStatus: "RELEASED",
            newStatus: "REVISION_IN_PROGRESS",
            actorUserId: "user-planner-1",
            remarks: "Update profile cutter reach",
            metadata: { revisionNumber: 2 },
            createdAt: "2026-12-04T09:00:00Z",
          },
        ],
    createdById: "user-planner-1",
    updatedById: "user-planner-1",
    createdAt: "2026-12-01T08:00:00Z",
    updatedAt: "2026-12-05T14:30:00Z",
  };
}

describe("Stage 3D Part 2E — Revision Validation & Release Workflow UI", () => {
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

  it("displays DRAFT readiness, blocking validation errors, navigates to operation/tool issues, invalidates stale validation after edits, handles warnings & release 409 conflict, then releases cleanly without creating batches", async () => {
    let released = false;
    let draftStockNotes: string | null = null;
    let validateStep = 0; // 0 = blocking errors, 1+ = valid with warnings
    let failFirstRelease409 = true;

    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url.endsWith("/production-plans/plan-rel-1") && method === "GET") {
        return Promise.resolve(
          jsonResponse({ success: true, data: makePlanState({ released, draftStockNotes }) }),
        );
      }
      if (url.endsWith("/production-plans/plan-rel-1/revisions") && method === "GET") {
        const p = makePlanState({ released, draftStockNotes });
        return Promise.resolve(jsonResponse({ success: true, data: p.revisions }));
      }
      if (url.endsWith("/revisions/rev-2-draft") && method === "GET") {
        const p = makePlanState({ released, draftStockNotes });
        return Promise.resolve(jsonResponse({ success: true, data: p.currentRevision }));
      }
      if (url.endsWith("/revisions/rev-1-rel") && method === "GET") {
        const p = makePlanState({ released, draftStockNotes });
        return Promise.resolve(jsonResponse({ success: true, data: p.revisions[1] }));
      }
      if (url.endsWith("/revisions/rev-2-draft") && method === "PATCH") {
        const body = JSON.parse(String(init?.body ?? "{}"));
        draftStockNotes = body.stockNotes ?? draftStockNotes;
        const p = makePlanState({ released, draftStockNotes });
        return Promise.resolve(jsonResponse({ success: true, data: p.currentRevision }));
      }
      if (url.endsWith("/revisions/rev-2-draft/validate") && method === "POST") {
        if (validateStep === 0) {
          validateStep = 1;
          return Promise.resolve(
            jsonResponse({
              success: true,
              data: {
                valid: false,
                planId: "plan-rel-1",
                revisionId: "rev-2-draft",
                revisionNumber: 2,
                errors: [
                  {
                    code: "OPERATION_MACHINE_REQUIRED",
                    severity: "ERROR",
                    scope: "OPERATION",
                    operationId: "op-nav-1",
                    operationNumber: "OP-010",
                    message: "Operation OP-010 must have an assigned machine.",
                  },
                ],
                warnings: [
                  {
                    code: "NO_AVAILABLE_MATCHING_TOOL",
                    severity: "WARNING",
                    scope: "TOOL",
                    operationId: "op-nav-1",
                    operationNumber: "OP-010",
                    toolRequirementId: "req-nav-1",
                    message: "Operation OP-010 tool #1 (END_MILL): 0 AVAILABLE tools match.",
                  },
                ],
              },
            }),
          );
        }
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              valid: true,
              planId: "plan-rel-1",
              revisionId: "rev-2-draft",
              revisionNumber: 2,
              errors: [],
              warnings: [
                {
                  code: "RAW_STOCK_INCOMPLETE",
                  severity: "WARNING",
                  scope: "REVISION",
                  message: "Raw stock notes review advised before release.",
                },
              ],
            },
          }),
        );
      }
      if (url.endsWith("/revisions/rev-2-draft/release") && method === "POST") {
        if (failFirstRelease409) {
          failFirstRelease409 = false;
          return Promise.resolve(
            jsonResponse(
              {
                success: false,
                error: {
                  message: 'Operation OP-010: machine "VMC-01" transitioned to BREAKDOWN.',
                  details: {
                    errors: [
                      {
                        code: "MACHINE_IN_BREAKDOWN",
                        severity: "ERROR",
                        scope: "MACHINE",
                        operationId: "op-nav-1",
                        operationNumber: "OP-010",
                        message: 'Operation OP-010: machine "VMC-01" is in BREAKDOWN status.',
                      },
                    ],
                    warnings: [],
                  },
                },
              },
              409,
            ),
          );
        }
        released = true;
        return Promise.resolve(
          jsonResponse({ success: true, data: makePlanState({ released: true, draftStockNotes }) }),
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });
    globalThis.fetch = fetchMock;

    renderPlanDetailPage();

    await waitFor(() => {
      expect(screen.getByText(/Revision Readiness & Release · Rev v2/)).toBeInTheDocument();
    });

    // 1. Initial DRAFT readiness state
    expect(screen.getAllByText("Not Validated").length).toBeGreaterThan(0);
    expect(screen.getByText(/0 assigned · 1 unassigned/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Release Revision$/i })).toBeDisabled();

    // 2. Run validation -> receives blocking error + non-blocking tool warning
    fireEvent.click(screen.getByRole("button", { name: /Run Validation/i }));
    await waitFor(() => {
      expect(screen.getByText("Blocking Issues")).toBeInTheDocument();
    });
    expect(screen.getByText("Operation OP-010 must have an assigned machine.")).toBeInTheDocument();
    expect(screen.getByText(/0 AVAILABLE tools match/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Release Revision$/i })).toBeDisabled();

    // 3. Navigate from validation warning directly to Tool Requirement (expands OP-010 tool panel & highlights card)
    fireEvent.click(screen.getByRole("button", { name: /Go to Tool Req/i }));
    await waitFor(() => {
      expect(screen.getByTestId("op-tool-reqs-OP-010")).toBeInTheDocument();
    });

    // Navigate from blocking operation error to OP-010 row
    fireEvent.click(screen.getByRole("button", { name: /Go to OP-010/i }));

    // 4. Re-run validation -> succeeds with warning ("Warnings" + Release enabled)
    fireEvent.click(screen.getByRole("button", { name: /Run Validation/i }));
    await waitFor(() => {
      expect(screen.getByText("Warnings")).toBeInTheDocument();
      expect(screen.getByText(/Ready for Release/i)).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /^Release Revision$/i })).not.toBeDisabled();

    // 5. Mutating draft revision (PATCH stockNotes) immediately marks previous validation STALE ("Validation Required") & disables Release
    fireEvent.change(screen.getByLabelText(/Stock Notes/i), {
      target: { value: "Added facing allowance notes" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save Draft Rev v2/i }));

    await waitFor(() => {
      expect(screen.getByText("Validation Required")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /^Release Revision$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Re-run Validation/i })).toBeInTheDocument();

    // 6. Re-validate cleanly, open Release confirmation dialog, and hit 409 conflict first
    fireEvent.click(screen.getByRole("button", { name: /Re-run Validation/i }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /^Release Revision$/i })).not.toBeDisabled();
    });

    fireEvent.click(screen.getByRole("button", { name: /^Release Revision$/i }));
    await waitFor(() => {
      const dialog = screen.getByRole("dialog");
      expect(within(dialog).getByText(/SUPERSEDED/)).toBeInTheDocument();
      expect(within(dialog).getByText(/Non-Blocking Warnings \(1\)/)).toBeInTheDocument();
      expect(dialog.textContent).toMatch(/does not create production batches/i);
    });

    fireEvent.change(screen.getByLabelText(/Release Audit Remarks/i), {
      target: { value: "Approved for shop floor batching" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Confirm Release Rev v2/i }));

    // 409 failure surfaces exact error & blocks stale release
    await waitFor(() => {
      expect(
        screen.getAllByText(/Operation OP-010: machine "VMC-01" is in BREAKDOWN status/i).length,
      ).toBeGreaterThan(0);
    });

    // Close modal -> stale/invalidated status shown -> re-validate -> release succeeds
    fireEvent.click(screen.getByRole("button", { name: /^Cancel$/i }));
    fireEvent.click(screen.getByRole("button", { name: /Run Validation/i }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /^Release Revision$/i })).not.toBeDisabled();
    });

    fireEvent.click(screen.getByRole("button", { name: /^Release Revision$/i }));
    fireEvent.click(screen.getByRole("button", { name: /Confirm Release Rev v2/i }));

    // 7. After release: Rev v2 is RELEASED (immutable), Rev v1 is SUPERSEDED, Audit History displays backend events, zero batch calls
    await waitFor(() => {
      expect(screen.getByText("Revision v2 is Released")).toBeInTheDocument();
    });
    expect(screen.getAllByText("SUPERSEDED").length).toBeGreaterThan(0);
    expect(screen.getByText("Revision Released")).toBeInTheDocument();
    expect(screen.getByText("Revision Superseded")).toBeInTheDocument();
    expect(screen.getByText("Approved for shop floor batching")).toBeInTheDocument();

    // Released revision cannot be edited or re-released
    expect(screen.queryByRole("button", { name: /Run Validation|Release Revision|Save Draft/i })).not.toBeInTheDocument();

    const calledUrls = fetchMock.mock.calls.map(([u]) => String(u));
    expect(calledUrls.some((u) => u.includes("/batches") && fetchMock.mock.calls.some(([bu, bo]) => String(bu).includes("/batches") && (bo as RequestInit)?.method === "POST"))).toBe(false);
  });

  it("enforces Owner/Admin read-only mode on validation/release and blocks unauthorized roles", async () => {
    hoisted.erpState = {
      ...hoisted.erpState,
      role: "owner",
      authUser: { ...hoisted.erpState.authUser, roleId: 1, permissions: ["production_plan:read"] },
    };
    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      const p = makePlanState({ released: false });
      if (url.endsWith("/production-plans/plan-rel-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: p }));
      }
      if (url.endsWith("/revisions")) {
        return Promise.resolve(jsonResponse({ success: true, data: p.revisions }));
      }
      if (url.endsWith("/revisions/rev-2-draft")) {
        return Promise.resolve(jsonResponse({ success: true, data: p.currentRevision }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });

    const ownerView = renderPlanDetailPage();
    await waitFor(() => {
      expect(screen.getByText(/Revision Readiness & Release · Rev v2/)).toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: /Run Validation|Release Revision/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Revision Created/)).toBeInTheDocument();
    ownerView.unmount();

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
