import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setAccessToken } from "@/lib/api-client";

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() { }
    unobserve() { }
    disconnect() { }
  };
}
if (typeof HTMLElement !== "undefined") {
  if (!HTMLElement.prototype.scrollIntoView) {
    HTMLElement.prototype.scrollIntoView = () => { };
  }
  if (!HTMLElement.prototype.hasPointerCapture) {
    HTMLElement.prototype.hasPointerCapture = () => false;
  }
}

const hoisted = vi.hoisted(() => ({
  navigate: vi.fn(),
  routeParams: {
    planId: "plan-ops-1",
    revId: "rev-draft-1",
    operationId: "op-1",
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

function selectOption(triggerLabel: RegExp | string, optionMatcher: RegExp | string) {
  const trigger = screen.getByLabelText(triggerLabel);
  fireEvent.click(trigger);
  if (!screen.queryByRole("option", { name: optionMatcher })) {
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
  }
  fireEvent.click(screen.getByRole("option", { name: optionMatcher }));
}

const MACHINE_IDLE = {
  id: "mach-1",
  machineCode: "VMC-01",
  machineName: "Haas VF-4 Vertical Mill",
  machineSubtype: "VMC",
  operationalStatus: "ACTIVE",
  axesConfiguration: "THREE_AXIS",
  xTravelMm: 1270,
  yTravelMm: 660,
  zTravelMm: 635,
  maxWorkpieceWeightKg: 1500,
  maxSpindleRpm: 12000,
  spindleTaper: "BT40",
  atcCapacity: 24,
  coolantTypes: ["FLOOD", "THROUGH_SPINDLE_TSC"],
  controllerBrand: "HAAS",
  archivedAt: null,
};

const MACHINE_MAINT = {
  ...MACHINE_IDLE,
  id: "mach-maint",
  machineCode: "HMC-02",
  machineName: "Makino a51nx Maintenance",
  operationalStatus: "MAINTENANCE",
};

const MACHINE_BREAKDOWN = {
  ...MACHINE_IDLE,
  id: "mach-brk",
  machineCode: "LATHE-99",
  machineName: "TurnMaster Breakdown",
  operationalStatus: "BREAKDOWN",
};

function makeEligibleResult(machines: Array<typeof MACHINE_IDLE>) {
  return {
    workpieceEnvelopeMm: {
      lengthMm: 200,
      widthMm: 150,
      heightMm: 80,
      weightKg: 6.5,
      clearanceXMm: 50,
      clearanceYMm: 50,
      clearanceZMm: 100,
      materialGroup: null,
      surfaceFinishRequirement: null,
    },
    items: machines.map((m) => ({
      machineId: m.id,
      machineCode: m.machineCode,
      machineName: m.machineName,
      machineSubtype: m.machineSubtype,
      operationalStatus: m.operationalStatus,
      axesConfiguration: m.axesConfiguration,
      xTravelMm: m.xTravelMm,
      yTravelMm: m.yTravelMm,
      zTravelMm: m.zTravelMm,
      tableLengthMm: 1200,
      tableWidthMm: 600,
      maxWorkpieceWeightKg: m.maxWorkpieceWeightKg,
      maxSpindleRpm: m.maxSpindleRpm,
      spindlePowerKw: "22.4",
      spindleTaper: m.spindleTaper,
      atcCapacity: m.atcCapacity,
      coolantTypes: m.coolantTypes,
      controllerBrand: m.controllerBrand,
      controllerModel: "NGC",
      hourlyRate: "1800",
      eligible: m.operationalStatus !== "BREAKDOWN",
      requiresMaintenanceAcknowledgement: m.operationalStatus === "MAINTENANCE",
      rotatedOrientationMatched: false,
      failedReasons:
        m.operationalStatus === "BREAKDOWN"
          ? ["Machine is currently in BREAKDOWN status and is blocked from assignment."]
          : [],
      warnings:
        m.operationalStatus === "MAINTENANCE"
          ? ["Machine is currently in MAINTENANCE status. Explicit planner acknowledgement is required."]
          : [],
    })),
    pagination: { page: 1, limit: 10, totalItems: machines.length, totalPages: 1 },
    appliedFilterSetId: null,
    filterWarnings: [],
  };
}

const SAMPLE_PART = {
  id: "part-ops-1",
  workOrderId: "wo-ops-1",
  workOrderNumber: "WO-000501",
  workOrderStatus: "RELEASED",
  workOrderTitle: "Precision Actuator Block",
  workOrderOrderDate: "2026-12-01",
  workOrderDueDate: "2026-12-30",
  positionNumber: 1,
  partNumber: "ACT-900",
  partName: "Actuator Block",
  drawingNumber: "DRW-ACT-900",
  drawingRevision: "B",
  material: "Al 7075-T6",
  requiredQuantity: "20",
  unitOfMeasure: "NOS",
  priority: "STRICT",
  dueDate: "2026-12-22",
  technicalNotes: null,
};

function makeOperation(overrides: Record<string, unknown>) {
  return {
    id: "op-1",
    companyId: "comp-1",
    planRevisionId: "rev-draft-1",
    sequenceOrder: 1,
    operationNumber: "OP-010",
    operationName: "CNC Rough Mill",
    operationCategory: "CNC_MACHINING",
    description: "Rough exterior envelope",
    technicalInstructions: "Probe datum G54",
    assignedMachineId: "mach-1",
    assignedMachine: MACHINE_IDLE,
    maintenanceWarningAcknowledged: false,
    maintenanceAckNotes: null,
    workpieceLengthMm: null,
    workpieceWidthMm: null,
    workpieceHeightMm: null,
    workpieceWeightKg: null,
    estimatedSetupMinutes: "25.00",
    estimatedCycleMinutesPerPiece: "12.50",
    cncProgramNumber: "O5101",
    cncProgramRevision: "R1",
    cncProgramReference: "CAM/ACT900/OP10.nc",
    status: "READY",
    toolRequirements: [],
    attachments: [],
    createdAt: "2026-12-02T09:00:00Z",
    updatedAt: "2026-12-02T09:00:00Z",
    ...overrides,
  };
}

function makePlanDetail(revStatus: "DRAFT" | "RELEASED" | "SUPERSEDED" | "CANCELLED", ops: unknown[]) {
  const rev = {
    id: "rev-draft-1",
    companyId: "comp-1",
    productionPlanId: "plan-ops-1",
    revisionNumber: 1,
    status: revStatus,
    plannedQuantity: "20",
    quantityIncreaseReason: null,
    stockForm: "BLOCK",
    stockLengthMm: "200.00",
    stockWidthMm: "150.00",
    stockHeightMm: "80.00",
    stockWeightKg: "6.500",
    stockNotes: null,
    supersedesRevisionId: null,
    changeReason: null,
    notes: null,
    releasedById: revStatus === "RELEASED" ? "user-planner-1" : null,
    releasedAt: revStatus === "RELEASED" ? "2026-12-02T11:00:00Z" : null,
    cancelledById: null,
    cancelledAt: null,
    cancellationReason: revStatus === "CANCELLED" ? "Obsolete plan" : null,
    operationCount: ops.length,
    totalEstimatedSetupMinutes: "25.00",
    totalEstimatedCycleMinutesPerPiece: "12.50",
    operations: ops,
    createdAt: "2026-12-02T09:00:00Z",
    updatedAt: "2026-12-02T09:00:00Z",
  };

  return {
    id: "plan-ops-1",
    companyId: "comp-1",
    planNumber: "PLN-000501",
    workOrderPartId: "part-ops-1",
    workOrderPart: SAMPLE_PART,
    status: revStatus === "CANCELLED" ? "CANCELLED" : revStatus === "RELEASED" ? "RELEASED" : "DRAFT",
    currentRevisionId: "rev-draft-1",
    activeReleasedRevisionId: revStatus === "RELEASED" ? "rev-draft-1" : null,
    currentRevision: rev,
    activeReleasedRevision: revStatus === "RELEASED" ? rev : null,
    revisions: [{ ...rev, operations: undefined }],
    batches: [],
    committedBatchQuantity: "0",
    remainingUncommittedQuantity: revStatus === "RELEASED" ? "20" : null,
    auditEvents: [],
    createdById: "user-planner-1",
    updatedById: "user-planner-1",
    createdAt: "2026-12-02T09:00:00Z",
    updatedAt: "2026-12-02T09:00:00Z",
  };
}

describe("Stage 3D Part 2B — Production Operation Builder UI", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setAccessToken("test-planner-jwt");
    hoisted.navigate.mockReset();
    hoisted.routeParams = { planId: "plan-ops-1", revId: "rev-draft-1", operationId: "op-1" };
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

  it("renders empty operation state and supports creating CNC_MACHINING and NON_CNC_MANUAL operations with machine safety & validation", async () => {
    let opsState: Array<ReturnType<typeof makeOperation>> = [];

    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url.includes("/machine-filter-sets")) {
        return Promise.resolve(jsonResponse({ success: true, data: [] }));
      }
      if (url.includes("/eligible-machines") && method === "POST") {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: makeEligibleResult([MACHINE_IDLE, MACHINE_MAINT, MACHINE_BREAKDOWN]),
          }),
        );
      }
      if (url.endsWith("/production-plans/plan-ops-1") && method === "GET") {
        return Promise.resolve(jsonResponse({ success: true, data: makePlanDetail("DRAFT", opsState) }));
      }
      if (url.endsWith("/production-plans/plan-ops-1/revisions") && method === "GET") {
        const plan = makePlanDetail("DRAFT", opsState);
        return Promise.resolve(jsonResponse({ success: true, data: plan.revisions }));
      }
      if (url.endsWith("/revisions/rev-draft-1") && method === "GET") {
        const plan = makePlanDetail("DRAFT", opsState);
        return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
      }
      if (url.endsWith("/operations") && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}"));
        const nextSeq = opsState.length + 1;
        const created = makeOperation({
          id: `op-${nextSeq}`,
          sequenceOrder: nextSeq,
          operationNumber: body.operationNumber || `OP-0${nextSeq}0`,
          operationName: body.operationName,
          operationCategory: body.operationCategory,
          description: body.description,
          technicalInstructions: body.technicalInstructions,
          assignedMachineId: body.assignedMachineId,
          assignedMachine:
            body.assignedMachineId === MACHINE_IDLE.id
              ? MACHINE_IDLE
              : body.assignedMachineId === MACHINE_MAINT.id
                ? MACHINE_MAINT
                : null,
          maintenanceWarningAcknowledged: Boolean(body.maintenanceWarningAcknowledged),
          maintenanceAckNotes: body.maintenanceAckNotes ?? null,
          estimatedSetupMinutes: body.estimatedSetupMinutes,
          estimatedCycleMinutesPerPiece: body.estimatedCycleMinutesPerPiece,
          cncProgramNumber: body.cncProgramNumber ?? null,
          cncProgramRevision: body.cncProgramRevision ?? null,
          cncProgramReference: body.cncProgramReference ?? null,
          status:
            body.assignedMachineId &&
              (body.operationCategory === "NON_CNC_MANUAL" || body.cncProgramNumber)
              ? "READY"
              : "DRAFT",
        });
        opsState = [...opsState, created];
        return Promise.resolve(jsonResponse({ success: true, data: created }, 201));
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });
    globalThis.fetch = fetchMock;

    const planRender = renderPlanDetailPage();

    await waitFor(() => {
      expect(screen.getByText("No operations defined")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /^Release Revision$/i })).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: /create batch|reserve batch/i }),
    ).not.toBeInTheDocument();

    // Clicking Add First Operation navigates to the dedicated full-page new operation route
    fireEvent.click(screen.getByRole("button", { name: /add first operation/i }));
    expect(hoisted.navigate).toHaveBeenCalledWith({
      to: "/planning/$planId/revisions/$revId/operations/new",
      params: { planId: "plan-ops-1", revId: "rev-draft-1" },
    });
    planRender.unmount();

    // Mount dedicated Add Operation workspace & verify client validation errors
    const createView = renderOperationWorkspace("create");
    await waitFor(() => {
      expect(screen.getByLabelText(/Operation Name \*/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /^add operation$/i }));
    await waitFor(() => {
      expect(screen.getByText("Operation name is required.")).toBeInTheDocument();
      expect(screen.getByText("Cycle time per piece is required.")).toBeInTheDocument();
    });

    // Verify BREAKDOWN machine is disabled in Eligible Machine Picker and MAINTENANCE requires ack + notes
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Select LATHE-99" })).toBeDisabled();
    });
    fireEvent.click(screen.getByRole("button", { name: "Select HMC-02" }));
    fireEvent.change(screen.getByLabelText(/Operation Name \*/i), {
      target: { value: "CNC Finish Bore" },
    });
    fireEvent.change(screen.getByLabelText(/Estimated Setup Minutes \*/i), {
      target: { value: "30" },
    });
    fireEvent.change(screen.getByLabelText(/Cycle Minutes per Piece \*/i), {
      target: { value: "9.25" },
    });
    fireEvent.change(screen.getByLabelText(/Program Number/i), {
      target: { value: "O5102" },
    });

    // Submitting MAINTENANCE machine without acknowledgement fails cleanly
    fireEvent.click(screen.getByRole("button", { name: /^add operation$/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Explicit acknowledgement is required before assigning a machine in MAINTENANCE status/i),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Provide non-empty acknowledgement notes/i),
      ).toBeInTheDocument();
    });

    // Acknowledge maintenance warning + notes and create CNC operation
    fireEvent.click(screen.getByLabelText(/Acknowledge maintenance warning/i));
    fireEvent.change(screen.getByLabelText(/Maintenance Acknowledgement Notes \*/i), {
      target: { value: "Spindle alignment checked" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^add operation$/i }));

    await waitFor(() => {
      expect(hoisted.navigate).toHaveBeenCalledWith({
        to: "/planning/$planId",
        params: { planId: "plan-ops-1" },
      });
    });
    createView.unmount();

    // Now add a NON_CNC_MANUAL operation without CNC program number
    const manualCreateView = renderOperationWorkspace("create");
    await waitFor(() => {
      expect(screen.getByLabelText(/Operation Category \*/i)).toBeInTheDocument();
    });
    selectOption(/Operation Category \*/i, /Manual \/ Non-CNC/i);
    fireEvent.change(screen.getByLabelText(/Operation Name \*/i), {
      target: { value: "Hand Deburr & Edge Break" },
    });
    fireEvent.change(screen.getByLabelText(/Cycle Minutes per Piece \*/i), {
      target: { value: "3.00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Select VMC-01" }));
    fireEvent.click(screen.getByRole("button", { name: /^add operation$/i }));

    await waitFor(() => {
      expect(opsState.some((o) => o.operationName === "Hand Deburr & Edge Break")).toBe(true);
    });
    manualCreateView.unmount();

    // Returning to Plan Detail displays both created operations cleanly
    renderPlanDetailPage();
    await waitFor(() => {
      expect(screen.getByText("CNC Finish Bore")).toBeInTheDocument();
      expect(screen.getByText("Hand Deburr & Edge Break")).toBeInTheDocument();
    });
    expect(screen.getAllByText("READY")).toHaveLength(2);
    expect(screen.getByText("Non-CNC Manual")).toBeInTheDocument();
  });

  it("supports editing, atomic reordering (with persistence & conflict handling), viewing details, and deleting operations", async () => {
    let opsState = [
      makeOperation({ id: "op-1", sequenceOrder: 1, operationNumber: "OP-010", operationName: "Rough Mill" }),
      makeOperation({ id: "op-2", sequenceOrder: 2, operationNumber: "OP-020", operationName: "Deburr Bench", operationCategory: "NON_CNC_MANUAL", cncProgramNumber: null }),
    ];
    let failNextReorder = true;

    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url.includes("/machine-filter-sets")) {
        return Promise.resolve(jsonResponse({ success: true, data: [] }));
      }
      if (url.includes("/eligible-machines") && method === "POST") {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: makeEligibleResult([MACHINE_IDLE]),
          }),
        );
      }
      if (url.endsWith("/production-plans/plan-ops-1") && method === "GET") {
        return Promise.resolve(jsonResponse({ success: true, data: makePlanDetail("DRAFT", opsState) }));
      }
      if (url.endsWith("/production-plans/plan-ops-1/revisions") && method === "GET") {
        const plan = makePlanDetail("DRAFT", opsState);
        return Promise.resolve(jsonResponse({ success: true, data: plan.revisions }));
      }
      if (url.endsWith("/revisions/rev-draft-1") && method === "GET") {
        const plan = makePlanDetail("DRAFT", opsState);
        return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
      }
      if (url.endsWith("/operations/op-1") && method === "PATCH") {
        const body = JSON.parse(String(init?.body ?? "{}"));
        opsState = opsState.map((o) => (o.id === "op-1" ? { ...o, ...body } : o));
        return Promise.resolve(jsonResponse({ success: true, data: opsState[0] }));
      }
      if (url.endsWith("/operations/reorder") && method === "PATCH") {
        if (failNextReorder) {
          failNextReorder = false;
          return Promise.resolve(
            jsonResponse(
              { success: false, error: { message: "Concurrent sequence modification detected." } },
              409,
            ),
          );
        }
        const body = JSON.parse(String(init?.body ?? "{}"));
        const ids: string[] = body.orderedOperationIds;
        opsState = ids.map((id, idx) => {
          const match = opsState.find((o) => o.id === id)!;
          return { ...match, sequenceOrder: idx + 1 };
        });
        return Promise.resolve(jsonResponse({ success: true, data: opsState }));
      }
      if (url.endsWith("/operations/op-2") && method === "DELETE") {
        opsState = opsState
          .filter((o) => o.id !== "op-2")
          .map((o, idx) => ({ ...o, sequenceOrder: idx + 1 }));
        return Promise.resolve(
          jsonResponse({ success: true, data: { removedOperationId: "op-2", remainingCount: 1 } }),
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });
    globalThis.fetch = fetchMock;

    const planRender = renderPlanDetailPage();

    await waitFor(() => {
      expect(screen.getByText("Rough Mill")).toBeInTheDocument();
      expect(screen.getByText("Deburr Bench")).toBeInTheDocument();
    });

    // View detail modal works
    fireEvent.click(screen.getByRole("button", { name: "View OP-010 details" }));
    await waitFor(() => {
      expect(screen.getByText("Probe datum G54")).toBeInTheDocument();
    });
    fireEvent.click(screen.getAllByRole("button", { name: /^Close$/i })[0]!);

    // Edit OP-010 navigates to full-page edit route
    fireEvent.click(screen.getByRole("button", { name: "Edit OP-010" }));
    expect(hoisted.navigate).toHaveBeenCalledWith({
      to: "/planning/$planId/revisions/$revId/operations/$operationId/edit",
      params: { planId: "plan-ops-1", revId: "rev-draft-1", operationId: "op-1" },
    });
    planRender.unmount();

    const editView = renderOperationWorkspace("edit");
    await waitFor(() => {
      expect(screen.getByDisplayValue("Rough Mill")).toBeInTheDocument();
    });
    fireEvent.change(screen.getByLabelText(/Operation Name \*/i), {
      target: { value: "Rough & Semi-Finish Mill" },
    });
    fireEvent.click(screen.getByRole("button", { name: /save operation/i }));
    await waitFor(() => {
      expect(opsState[0]!.operationName).toBe("Rough & Semi-Finish Mill");
    });
    editView.unmount();

    // Render Plan Detail again and confirm refreshed operation + reorder + delete
    renderPlanDetailPage();
    await waitFor(() => {
      expect(screen.getByText("Rough & Semi-Finish Mill")).toBeInTheDocument();
    });

    // First reorder triggers 409 conflict banner cleanly
    fireEvent.click(screen.getByRole("button", { name: "Move OP-020 up" }));
    await waitFor(() => {
      expect(
        screen.getByText("Concurrent sequence modification detected."),
      ).toBeInTheDocument();
    });

    // Retry reorder persists ["op-2", "op-1"] and refreshes order cleanly
    fireEvent.click(screen.getByRole("button", { name: "Move OP-020 up" }));
    await waitFor(() => {
      const reorderCall = fetchMock.mock.calls.filter(
        ([u, o]) => String(u).endsWith("/operations/reorder") && (o as RequestInit)?.method === "PATCH",
      )[1];
      expect(reorderCall).toBeTruthy();
      expect(JSON.parse(String((reorderCall![1] as RequestInit).body))).toEqual({
        orderedOperationIds: ["op-2", "op-1"],
      });
    });

    // Delete OP-020 with confirmation dialog
    fireEvent.click(screen.getByRole("button", { name: "Delete OP-020" }));
    fireEvent.click(screen.getByRole("button", { name: /confirm delete/i }));
    await waitFor(() => {
      expect(screen.queryByText("Deburr Bench")).not.toBeInTheDocument();
    });
  });

  it("enforces read-only operations on RELEASED, SUPERSEDED, CANCELLED revisions and for non-planner permissions", async () => {
    const sampleOp = makeOperation({});

    for (const status of ["RELEASED", "SUPERSEDED", "CANCELLED"] as const) {
      globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
        const url = String(input);
        const plan = makePlanDetail(status, [sampleOp]);
        if (url.endsWith("/production-plans/plan-ops-1")) {
          return Promise.resolve(jsonResponse({ success: true, data: plan }));
        }
        if (url.endsWith("/revisions")) {
          return Promise.resolve(jsonResponse({ success: true, data: plan.revisions }));
        }
        if (url.endsWith("/revisions/rev-draft-1")) {
          return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
        }
        return Promise.resolve(jsonResponse({ success: true, data: null }));
      });

      const { unmount } = renderPlanDetailPage();

      await waitFor(() => {
        expect(screen.getByText("CNC Rough Mill")).toBeInTheDocument();
      });

      expect(
        screen.getByText(new RegExp(`Revision v1 is ${status}\\.`, "i")),
      ).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /add operation/i })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /edit op-010/i })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /delete op-010/i })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /move op-010/i })).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "View OP-010 details" })).toBeInTheDocument();
      unmount();
    }

    // Owner/Admin read-only view cannot add/edit/delete even on a DRAFT revision
    hoisted.erpState = {
      ...hoisted.erpState,
      role: "admin",
      authUser: { ...hoisted.erpState.authUser, roleId: 2, permissions: ["production_plan:read"] },
    };
    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      const plan = makePlanDetail("DRAFT", [sampleOp]);
      if (url.endsWith("/production-plans/plan-ops-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan }));
      }
      if (url.endsWith("/revisions")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan.revisions }));
      }
      if (url.endsWith("/revisions/rev-draft-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });

    const adminRender = renderPlanDetailPage();
    await waitFor(() => {
      expect(screen.getByText("CNC Rough Mill")).toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: /add operation/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /edit op-010/i })).not.toBeInTheDocument();
    adminRender.unmount();

    // Shop Floor IC is blocked from Plan Detail editor
    hoisted.erpState = {
      ...hoisted.erpState,
      role: "shopfloor",
      authUser: { ...hoisted.erpState.authUser, roleId: 4, permissions: ["production_plan:read"] },
    };
    renderPlanDetailPage();
    expect(screen.getByText("Unauthorized access")).toBeInTheDocument();
  });
});
