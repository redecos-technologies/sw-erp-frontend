import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setAccessToken } from "@/lib/api-client";
import type { EligibleMachineEvaluationDto, EligibleMachinesRequest } from "@/types/production-plans";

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
  navigate: vi.fn(),
  routeParams: {
    planId: "plan-elig-1",
    revId: "rev-elig-1",
    operationId: "op-existing-1",
  },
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
    useParams: () => hoisted.routeParams,
  }),
  useNavigate: () => hoisted.navigate,
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));

import { Route as PlanDetailRoute } from "@/routes/_erp.planning.$planId";
import { Route as NewOperationRoute } from "@/routes/_erp.planning.$planId_.revisions.$revId.operations.new";
import { Route as EditOperationRoute } from "@/routes/_erp.planning.$planId_.revisions.$revId.operations.$operationId.edit";

const PlanDetailPage = (
  PlanDetailRoute as unknown as { options: { component: () => ReactNode } }
).options.component;
const NewOperationPage = (
  NewOperationRoute as unknown as { options: { component: () => ReactNode } }
).options.component;
const EditOperationPage = (
  EditOperationRoute as unknown as { options: { component: () => ReactNode } }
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

function renderOperationWorkspace(mode: "create" | "edit") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      {mode === "create" ? <NewOperationPage /> : <EditOperationPage />}
    </QueryClientProvider>,
  );
}

const EVAL_VMC_ELIGIBLE: EligibleMachineEvaluationDto = {
  machineId: "m-vmc-1",
  machineCode: "VMC-10",
  machineName: "DMG Mori CMX 1100V",
  machineSubtype: "VMC",
  operationalStatus: "ACTIVE",
  axesConfiguration: "THREE_AXIS",
  xTravelMm: 1100,
  yTravelMm: 560,
  zTravelMm: 510,
  tableLengthMm: 1400,
  tableWidthMm: 560,
  maxWorkpieceWeightKg: 1000,
  maxSpindleRpm: 12000,
  spindlePowerKw: "18.5",
  spindleTaper: "BT40",
  atcCapacity: 30,
  coolantTypes: ["FLOOD", "THROUGH_SPINDLE_TSC"],
  controllerBrand: "FANUC",
  controllerModel: "0i-MF Plus",
  hourlyRate: "2100",
  eligible: true,
  requiresMaintenanceAcknowledgement: false,
  rotatedOrientationMatched: true,
  failedReasons: [],
  warnings: ["Fits machine XY envelope only when workpiece is rotated 90 degrees."],
};

const EVAL_MAINT: EligibleMachineEvaluationDto = {
  machineId: "m-hmc-2",
  machineCode: "HMC-20",
  machineName: "Makino a51nx",
  machineSubtype: "HMC",
  operationalStatus: "MAINTENANCE",
  axesConfiguration: "THREE_PLUS_ONE",
  xTravelMm: 560,
  yTravelMm: 640,
  zTravelMm: 640,
  tableLengthMm: 500,
  tableWidthMm: 500,
  maxWorkpieceWeightKg: 500,
  maxSpindleRpm: 14000,
  spindlePowerKw: "24.0",
  spindleTaper: "HSK_A63",
  atcCapacity: 60,
  coolantTypes: ["FLOOD", "THROUGH_SPINDLE_TSC"],
  controllerBrand: "FANUC",
  controllerModel: "Pro 5",
  hourlyRate: "2800",
  eligible: true,
  requiresMaintenanceAcknowledgement: true,
  rotatedOrientationMatched: false,
  failedReasons: [],
  warnings: [
    "Machine is currently in MAINTENANCE status. Explicit planner acknowledgement is required.",
  ],
};

const EVAL_INELIGIBLE_SMALL: EligibleMachineEvaluationDto = {
  machineId: "m-vmc-3",
  machineCode: "VMC-30",
  machineName: "MiniMill Benchtop",
  machineSubtype: "VMC",
  operationalStatus: "ACTIVE",
  axesConfiguration: "THREE_AXIS",
  xTravelMm: 300,
  yTravelMm: 200,
  zTravelMm: 250,
  tableLengthMm: 350,
  tableWidthMm: 220,
  maxWorkpieceWeightKg: 100,
  maxSpindleRpm: 8000,
  spindlePowerKw: "7.5",
  spindleTaper: "BT30",
  atcCapacity: 10,
  coolantTypes: ["FLOOD"],
  controllerBrand: "HAAS",
  controllerModel: "Mini",
  hourlyRate: "950",
  eligible: false,
  requiresMaintenanceAcknowledgement: false,
  rotatedOrientationMatched: false,
  failedReasons: [
    "Workpiece XY dimensions with clearances (550 x 300 mm) exceed machine X/Y travel (300 x 200 mm).",
    "Machine does not support Through-Spindle Coolant (THROUGH_SPINDLE_TSC).",
  ],
  warnings: [],
};

const EVAL_BREAKDOWN: EligibleMachineEvaluationDto = {
  machineId: "m-brk-4",
  machineCode: "BRK-40",
  machineName: "Broken Lathe 40",
  machineSubtype: "VMC",
  operationalStatus: "BREAKDOWN",
  axesConfiguration: "THREE_AXIS",
  xTravelMm: 800,
  yTravelMm: 600,
  zTravelMm: 600,
  tableLengthMm: 900,
  tableWidthMm: 500,
  maxWorkpieceWeightKg: 900,
  maxSpindleRpm: 10000,
  spindlePowerKw: "15.0",
  spindleTaper: "BT40",
  atcCapacity: 24,
  coolantTypes: ["FLOOD"],
  controllerBrand: "SIEMENS",
  controllerModel: "828D",
  hourlyRate: "1500",
  eligible: false,
  requiresMaintenanceAcknowledgement: false,
  rotatedOrientationMatched: false,
  failedReasons: ["Machine is currently in BREAKDOWN status and is blocked from assignment."],
  warnings: [],
};

const SAVED_FILTER_SETS = [
  {
    id: "fs-1",
    companyId: "comp-1",
    name: "5-Axis / High-RPM TSC Cell",
    description: "Machines with TSC and >= 12000 RPM",
    isShared: true,
    createdById: "user-planner-1",
    filterConfig: { conditions: [] },
    warnings: [],
    createdAt: "2026-11-20T08:00:00Z",
    updatedAt: "2026-11-20T08:00:00Z",
  },
];

const EXISTING_OP = {
  id: "op-existing-1",
  companyId: "comp-1",
  planRevisionId: "rev-elig-1",
  sequenceOrder: 1,
  operationNumber: "OP-010",
  operationName: "CNC Face & Pocket",
  operationCategory: "CNC_MACHINING" as const,
  description: "Rough & finish pockets",
  technicalInstructions: "Use TSC coolant",
  assignedMachineId: "m-vmc-1",
  assignedMachine: {
    id: "m-vmc-1",
    machineCode: "VMC-10",
    machineName: "DMG Mori CMX 1100V",
    machineSubtype: "VMC" as const,
    operationalStatus: "ACTIVE" as const,
    axesConfiguration: "THREE_AXIS" as const,
    xTravelMm: 1100,
    yTravelMm: 560,
    zTravelMm: 510,
    maxWorkpieceWeightKg: 1000,
    maxSpindleRpm: 12000,
    spindleTaper: "BT40" as const,
    atcCapacity: 30,
    coolantTypes: ["FLOOD", "THROUGH_SPINDLE_TSC"] as const,
    controllerBrand: "FANUC" as const,
    archivedAt: null,
  },
  maintenanceWarningAcknowledged: false,
  maintenanceAckNotes: null,
  workpieceLengthMm: "500.00",
  workpieceWidthMm: "250.00",
  workpieceHeightMm: "120.00",
  workpieceWeightKg: "45.000",
  estimatedSetupMinutes: "20.00",
  estimatedCycleMinutesPerPiece: "8.50",
  cncProgramNumber: "O7100",
  cncProgramRevision: "A",
  cncProgramReference: null,
  status: "READY" as const,
  toolRequirements: [],
  attachments: [],
  createdAt: "2026-12-01T09:00:00Z",
  updatedAt: "2026-12-01T09:00:00Z",
};

function makePlan(revStatus: "DRAFT" | "RELEASED", ops = [EXISTING_OP]) {
  const rev = {
    id: "rev-elig-1",
    companyId: "comp-1",
    productionPlanId: "plan-elig-1",
    revisionNumber: 1,
    status: revStatus,
    plannedQuantity: "15",
    quantityIncreaseReason: null,
    stockForm: "BILLET",
    stockLengthMm: "500.00",
    stockWidthMm: "250.00",
    stockHeightMm: "120.00",
    stockWeightKg: "45.000",
    stockNotes: null,
    supersedesRevisionId: null,
    changeReason: null,
    notes: null,
    releasedById: revStatus === "RELEASED" ? "user-planner-1" : null,
    releasedAt: revStatus === "RELEASED" ? "2026-12-02T10:00:00Z" : null,
    cancelledById: null,
    cancelledAt: null,
    cancellationReason: null,
    operationCount: ops.length,
    totalEstimatedSetupMinutes: "20.00",
    totalEstimatedCycleMinutesPerPiece: "8.50",
    operations: ops,
    createdAt: "2026-12-01T08:00:00Z",
    updatedAt: "2026-12-01T09:00:00Z",
  };

  return {
    id: "plan-elig-1",
    companyId: "comp-1",
    planNumber: "PLN-000710",
    workOrderPartId: "part-710",
    workOrderPart: {
      id: "part-710",
      workOrderId: "wo-710",
      workOrderNumber: "WO-000710",
      workOrderStatus: "RELEASED",
      workOrderTitle: "Manifold Baseplate",
      workOrderOrderDate: "2026-11-30",
      workOrderDueDate: "2026-12-29",
      positionNumber: 1,
      partNumber: "MNF-710",
      partName: "Baseplate",
      drawingNumber: "DRW-MNF-710",
      drawingRevision: "C",
      material: "EN24",
      requiredQuantity: "15",
      unitOfMeasure: "NOS",
      priority: "URGENT",
      dueDate: "2026-12-20",
      technicalNotes: null,
    },
    status: revStatus,
    currentRevisionId: "rev-elig-1",
    activeReleasedRevisionId: revStatus === "RELEASED" ? "rev-elig-1" : null,
    currentRevision: rev,
    activeReleasedRevision: revStatus === "RELEASED" ? rev : null,
    revisions: [{ ...rev, operations: undefined }],
    batches: [],
    committedBatchQuantity: "0",
    remainingUncommittedQuantity: revStatus === "RELEASED" ? "15" : null,
    auditEvents: [],
    createdById: "user-planner-1",
    updatedById: "user-planner-1",
    createdAt: "2026-12-01T08:00:00Z",
    updatedAt: "2026-12-01T09:00:00Z",
  };
}

describe("Stage 3D Part 2C — Machine Eligibility & Assignment Picker", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setAccessToken("test-planner-jwt");
    hoisted.navigate.mockReset();
    hoisted.routeParams = {
      planId: "plan-elig-1",
      revId: "rev-elig-1",
      operationId: "op-existing-1",
    };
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

  it("renders eligible specs, blocks ineligible & breakdown machines, handles maintenance warnings/ack, preserves edits, and refreshes on envelope & filter-set changes", async () => {
    const eligibilityRequests: EligibleMachinesRequest[] = [];
    let forceIneligibleExisting = false;

    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url.includes("/machine-filter-sets")) {
        return Promise.resolve(jsonResponse({ success: true, data: SAVED_FILTER_SETS }));
      }
      if (url.includes("/eligible-machines") && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}")) as EligibleMachinesRequest;
        eligibilityRequests.push(body);

        const lengthNum = body.workpieceLengthMm ? Number(body.workpieceLengthMm) : 500;
        const vmcResult: EligibleMachineEvaluationDto =
          forceIneligibleExisting || lengthNum > 1500
            ? {
                ...EVAL_VMC_ELIGIBLE,
                eligible: false,
                failedReasons: [
                  `Workpiece XY dimensions exceed VMC-10 X/Y travel (${lengthNum} mm).`,
                ],
                warnings: [],
              }
            : EVAL_VMC_ELIGIBLE;

        const items = body.filterSetId
          ? [EVAL_VMC_ELIGIBLE]
          : [vmcResult, EVAL_MAINT, EVAL_INELIGIBLE_SMALL, EVAL_BREAKDOWN];

        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              workpieceEnvelopeMm: {
                lengthMm: lengthNum,
                widthMm: 250,
                heightMm: 120,
                weightKg: 45,
                clearanceXMm: body.clearanceXMm ?? 50,
                clearanceYMm: body.clearanceYMm ?? 50,
                clearanceZMm: body.clearanceZMm ?? 100,
                materialGroup: null,
                surfaceFinishRequirement: null,
              },
              items,
              pagination: { page: 1, limit: 10, totalItems: items.length, totalPages: 1 },
              appliedFilterSetId: body.filterSetId ?? null,
              filterWarnings: body.filterSetId
                ? [
                    {
                      source: "SAVED_FILTER_SET",
                      field: "legacyFixtureFlag",
                      label: "Legacy Fixture",
                      reason: "INACTIVE_ATTRIBUTE",
                      message: "Filter condition references an inactive custom attribute.",
                    },
                  ]
                : [],
            },
          }),
        );
      }
      if (url.endsWith("/production-plans/plan-elig-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: makePlan("DRAFT") }));
      }
      if (url.endsWith("/revisions")) {
        const plan = makePlan("DRAFT");
        return Promise.resolve(jsonResponse({ success: true, data: plan.revisions }));
      }
      if (url.endsWith("/revisions/rev-elig-1")) {
        const plan = makePlan("DRAFT");
        return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });
    globalThis.fetch = fetchMock;

    const planView = renderPlanDetailPage();

    await waitFor(() => {
      expect(screen.getByText("CNC Face & Pocket")).toBeInTheDocument();
    });

    // Clicking Edit navigates to full-page edit operation route
    fireEvent.click(screen.getByRole("button", { name: "Edit OP-010" }));
    expect(hoisted.navigate).toHaveBeenCalledWith({
      to: "/planning/$planId/revisions/$revId/operations/$operationId/edit",
      params: { planId: "plan-elig-1", revId: "rev-elig-1", operationId: "op-existing-1" },
    });
    planView.unmount();

    // Render full-page edit workspace -> loads existing machine VMC-10 and evaluates eligibility with operationId
    renderOperationWorkspace("edit");

    await waitFor(() => {
      expect(screen.getByTestId("eligible-machine-card-VMC-10")).toBeInTheDocument();
    });

    // No unsupported Material Group / Surface Finish fake filters
    expect(screen.queryByLabelText(/material group|surface finish/i)).not.toBeInTheDocument();

    // Verify technical specs & backend explanations render accurately
    const vmcCard = screen.getByTestId("eligible-machine-card-VMC-10");
    expect(within(vmcCard).getByText(/DMG Mori CMX 1100V/)).toBeInTheDocument();
    expect(within(vmcCard).getByText(/1100 × 560 × 510 mm/)).toBeInTheDocument();
    expect(within(vmcCard).getByText(/12000 RPM · 18.5 kW · BT40/)).toBeInTheDocument();
    expect(within(vmcCard).getByText(/ATC: 30 tools/)).toBeInTheDocument();
    expect(within(vmcCard).getByText(/90° XY Rotation Fit/)).toBeInTheDocument();
    expect(
      within(vmcCard).getByText(/Fits machine XY envelope only when workpiece is rotated 90 degrees/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Selected VMC-10" })).toBeInTheDocument();

    // Ineligible & BREAKDOWN machines cannot be selected and explain exact reasons
    expect(screen.getByRole("button", { name: "Select VMC-30" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Select BRK-40" })).toBeDisabled();
    expect(
      screen.getByText(/Workpiece XY dimensions with clearances \(550 x 300 mm\) exceed machine/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Machine is currently in BREAKDOWN status and is blocked from assignment/),
    ).toBeInTheDocument();

    // Saved filter set integration applies filterSetId and shows backend filterWarnings
    const filterTrigger = screen.getByLabelText("Saved Machine Filter Set");
    fireEvent.click(filterTrigger);
    if (!screen.queryByRole("option", { name: /5-Axis \/ High-RPM TSC Cell/ })) {
      fireEvent.keyDown(filterTrigger, { key: "ArrowDown" });
    }
    fireEvent.click(screen.getByRole("option", { name: /5-Axis \/ High-RPM TSC Cell/ }));

    await waitFor(() => {
      expect(eligibilityRequests.some((r) => r.filterSetId === "fs-1")).toBe(true);
      expect(
        screen.getByText(/Filter condition references an inactive custom attribute/),
      ).toBeInTheDocument();
    });

    // Reset filter set to inspect Maintenance & Workpiece override refresh
    fireEvent.click(screen.getByRole("button", { name: /reset filters/i }));
    await waitFor(() => {
      expect(screen.getByTestId("eligible-machine-card-HMC-20")).toBeInTheDocument();
    });

    // Changing workpiece length override triggers fresh eligibility query and marks oversized assignment ineligible
    forceIneligibleExisting = true;
    fireEvent.change(screen.getByLabelText("Length (mm)"), {
      target: { value: "2000.00" },
    });

    await waitFor(() => {
      expect(eligibilityRequests.some((r) => r.workpieceLengthMm === "2000.00")).toBe(true);
      expect(
        screen.getAllByText(/Workpiece XY dimensions exceed VMC-10 X\/Y travel \(2000 mm\)/).length,
      ).toBeGreaterThan(0);
    });

    // Trying to submit while assigned machine is ineligible blocks submit cleanly
    fireEvent.click(screen.getByRole("button", { name: /save operation/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Selected machine cannot be saved/i),
      ).toBeInTheDocument();
    });

    // Switching to HMC-20 (MAINTENANCE) requires checkbox + non-empty acknowledgement notes
    fireEvent.click(screen.getByRole("button", { name: "Select HMC-20" }));
    await waitFor(() => {
      expect(
        screen.getByLabelText(/Acknowledge maintenance warning and confirm scheduling suitability/i),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /save operation/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Explicit acknowledgement is required before assigning a machine in MAINTENANCE status/i),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Provide non-empty acknowledgement notes/i),
      ).toBeInTheDocument();
    });
  });

  it("handles eligibility API error with Retry and 409 conflicts on operation save", async () => {
    let failEligibility = true;

    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url.includes("/machine-filter-sets")) {
        return Promise.resolve(jsonResponse({ success: true, data: [] }));
      }
      if (url.includes("/eligible-machines") && method === "POST") {
        if (failEligibility) {
          return Promise.resolve(
            jsonResponse(
              { success: false, error: { message: "Eligibility evaluation timed out" } },
              500,
            ),
          );
        }
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              workpieceEnvelopeMm: {
                lengthMm: 500,
                widthMm: 250,
                heightMm: 120,
                weightKg: 45,
                clearanceXMm: 50,
                clearanceYMm: 50,
                clearanceZMm: 100,
                materialGroup: null,
                surfaceFinishRequirement: null,
              },
              items: [EVAL_VMC_ELIGIBLE],
              pagination: { page: 1, limit: 10, totalItems: 1, totalPages: 1 },
              appliedFilterSetId: null,
              filterWarnings: [],
            },
          }),
        );
      }
      if (url.endsWith("/operations") && method === "POST") {
        return Promise.resolve(
          jsonResponse(
            {
              success: false,
              error: {
                message: 'Machine "VMC-10" transitioned to BREAKDOWN and cannot be assigned.',
              },
            },
            409,
          ),
        );
      }
      if (url.endsWith("/production-plans/plan-elig-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: makePlan("DRAFT", []) }));
      }
      if (url.endsWith("/revisions")) {
        const plan = makePlan("DRAFT", []);
        return Promise.resolve(jsonResponse({ success: true, data: plan.revisions }));
      }
      if (url.endsWith("/revisions/rev-elig-1")) {
        const plan = makePlan("DRAFT", []);
        return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });

    const planView = renderPlanDetailPage();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /add first operation/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /add first operation/i }));
    expect(hoisted.navigate).toHaveBeenCalledWith({
      to: "/planning/$planId/revisions/$revId/operations/new",
      params: { planId: "plan-elig-1", revId: "rev-elig-1" },
    });
    planView.unmount();

    renderOperationWorkspace("create");

    await waitFor(
      () => {
        expect(screen.getByText("Could not evaluate eligible machines")).toBeInTheDocument();
      },
      { timeout: 6000 },
    );

    failEligibility = false;
    fireEvent.click(screen.getByRole("button", { name: /^Retry$/i }));

    await waitFor(() => {
      expect(screen.getByTestId("eligible-machine-card-VMC-10")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Operation Name \*/i), {
      target: { value: "CNC Test Conflict" },
    });
    fireEvent.change(screen.getByLabelText(/Cycle Minutes per Piece \*/i), {
      target: { value: "5.0" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Select VMC-10" }));
    fireEvent.click(screen.getByRole("button", { name: /^add operation$/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Machine "VMC-10" transitioned to BREAKDOWN and cannot be assigned/i),
      ).toBeInTheDocument();
    });
  });

  it("enforces DRAFT-only assignment, Owner/Admin read-only oversight, and blocks Shop Floor / QC / Dispatch roles", async () => {
    // 1. RELEASED revision stays strictly read-only
    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      const plan = makePlan("RELEASED");
      if (url.endsWith("/production-plans/plan-elig-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan }));
      }
      if (url.endsWith("/revisions")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan.revisions }));
      }
      if (url.endsWith("/revisions/rev-elig-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });

    const relView = renderPlanDetailPage();
    await waitFor(() => {
      expect(screen.getByText("CNC Face & Pocket")).toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: /add operation|edit op-010/i })).not.toBeInTheDocument();
    relView.unmount();

    // 2. Owner/Admin has read-only access on DRAFT plans without opening assignment form
    hoisted.erpState = {
      ...hoisted.erpState,
      role: "owner",
      authUser: { ...hoisted.erpState.authUser, roleId: 1, permissions: ["production_plan:read"] },
    };
    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      const plan = makePlan("DRAFT");
      if (url.endsWith("/production-plans/plan-elig-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan }));
      }
      if (url.endsWith("/revisions")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan.revisions }));
      }
      if (url.endsWith("/revisions/rev-elig-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });
    const ownerView = renderPlanDetailPage();
    await waitFor(() => {
      expect(screen.getByText("CNC Face & Pocket")).toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: /add operation|edit op-010/i })).not.toBeInTheDocument();
    ownerView.unmount();

    // 3. Shop Floor, QC, and Dispatch remain blocked via Unauthorized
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
