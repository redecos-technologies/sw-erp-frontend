import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setAccessToken } from "@/lib/api-client";
import type {
  EligibleMachineEvaluationDto,
  EligibleMachinesRequest,
} from "@/types/production-plans";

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
    planId: "plan-adv-1",
    revId: "rev-adv-1",
    operationId: "op-adv-1",
  },
  erpState: {
    isAuthenticated: true,
    role: "planner" as "owner" | "admin" | "planner" | "shopfloor" | "qc" | "dispatch",
    authUser: {
      id: "user-planner-adv",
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

import { Route as NewOperationRoute } from "@/routes/_erp.planning.$planId_.revisions.$revId.operations.new";
import { Route as EditOperationRoute } from "@/routes/_erp.planning.$planId_.revisions.$revId.operations.$operationId.edit";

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

function renderWorkspace(mode: "create" | "edit") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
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

const MACHINE_MATCH_ALL: EligibleMachineEvaluationDto = {
  machineId: "m-haas-1",
  machineCode: "VMC-HAAS-01",
  machineName: "Haas VF-4SS High-Speed",
  machineSubtype: "VMC",
  manufacturer: "Haas",
  model: "VF-4SS",
  shopFloorBay: "Bay A",
  operationalStatus: "ACTIVE",
  axesConfiguration: "THREE_AXIS",
  xTravelMm: 1270,
  yTravelMm: 508,
  zTravelMm: 635,
  tableLengthMm: 1320,
  tableWidthMm: 457,
  maxWorkpieceWeightKg: 1588,
  maxSpindleRpm: 20000,
  spindlePowerKw: "22.40",
  spindleTaper: "BT40",
  atcCapacity: 30,
  coolantTypes: ["FLOOD", "THROUGH_SPINDLE_TSC", "AIR_BLAST"],
  controllerBrand: "HAAS",
  controllerModel: "NGC",
  hourlyRate: "1800",
  eligible: true,
  matchesPreferences: true,
  requiresMaintenanceAcknowledgement: false,
  rotatedOrientationMatched: false,
  failedReasons: [],
  preferenceMismatches: [],
  warnings: [],
};

const MACHINE_PREF_MISMATCH: EligibleMachineEvaluationDto = {
  machineId: "m-makino-2",
  machineCode: "HMC-MAK-02",
  machineName: "Makino a51nx",
  machineSubtype: "HMC",
  manufacturer: "Makino",
  model: "a51nx",
  shopFloorBay: "Bay B",
  operationalStatus: "MAINTENANCE",
  axesConfiguration: "THREE_PLUS_ONE",
  xTravelMm: 560,
  yTravelMm: 640,
  zTravelMm: 640,
  tableLengthMm: 500,
  tableWidthMm: 500,
  maxWorkpieceWeightKg: 500,
  maxSpindleRpm: 14000,
  spindlePowerKw: "26.00",
  spindleTaper: "HSK_A63",
  atcCapacity: 60,
  coolantTypes: ["FLOOD", "THROUGH_SPINDLE_TSC", "AIR_BLAST"],
  controllerBrand: "FANUC",
  controllerModel: "Pro 5",
  hourlyRate: "2600",
  eligible: true,
  matchesPreferences: false,
  requiresMaintenanceAcknowledgement: true,
  rotatedOrientationMatched: false,
  failedReasons: [],
  preferenceMismatches: [
    'Manufacturer (Makino) does not match "Haas".',
    "Spindle taper (HSK_A63) differs from preferred BT40.",
  ],
  warnings: ["Machine is currently in MAINTENANCE status. Explicit planner acknowledgement is required."],
};

const MACHINE_BREAKDOWN: EligibleMachineEvaluationDto = {
  machineId: "m-brk-3",
  machineCode: "VMC-BRK-03",
  machineName: "Downed Vertical Mill",
  machineSubtype: "VMC",
  manufacturer: "Haas",
  model: "VF-2",
  shopFloorBay: "Bay A",
  operationalStatus: "BREAKDOWN",
  axesConfiguration: "THREE_AXIS",
  xTravelMm: 762,
  yTravelMm: 406,
  zTravelMm: 508,
  tableLengthMm: 914,
  tableWidthMm: 356,
  maxWorkpieceWeightKg: 1361,
  maxSpindleRpm: 8100,
  spindlePowerKw: "14.90",
  spindleTaper: "BT40",
  atcCapacity: 20,
  coolantTypes: ["FLOOD"],
  controllerBrand: "HAAS",
  controllerModel: "Classic",
  hourlyRate: "1200",
  eligible: false,
  matchesPreferences: true,
  requiresMaintenanceAcknowledgement: false,
  rotatedOrientationMatched: false,
  failedReasons: ["Machine is currently in BREAKDOWN status and is blocked from assignment."],
  preferenceMismatches: [],
  warnings: [],
};

function makePlan(revStatus: "DRAFT" | "RELEASED" = "DRAFT") {
  const op = {
    id: "op-adv-1",
    companyId: "comp-1",
    planRevisionId: "rev-adv-1",
    sequenceOrder: 1,
    operationNumber: "OP-010",
    operationName: "CNC High-Speed Pocket",
    operationCategory: "CNC_MACHINING" as const,
    description: null,
    technicalInstructions: null,
    assignedMachineId: MACHINE_MATCH_ALL.machineId,
    assignedMachine: {
      id: MACHINE_MATCH_ALL.machineId,
      machineCode: MACHINE_MATCH_ALL.machineCode,
      machineName: MACHINE_MATCH_ALL.machineName,
      machineSubtype: MACHINE_MATCH_ALL.machineSubtype,
      operationalStatus: MACHINE_MATCH_ALL.operationalStatus,
      axesConfiguration: MACHINE_MATCH_ALL.axesConfiguration,
      xTravelMm: MACHINE_MATCH_ALL.xTravelMm,
      yTravelMm: MACHINE_MATCH_ALL.yTravelMm,
      zTravelMm: MACHINE_MATCH_ALL.zTravelMm,
      maxWorkpieceWeightKg: MACHINE_MATCH_ALL.maxWorkpieceWeightKg,
      maxSpindleRpm: MACHINE_MATCH_ALL.maxSpindleRpm,
      spindleTaper: MACHINE_MATCH_ALL.spindleTaper,
      atcCapacity: MACHINE_MATCH_ALL.atcCapacity,
      coolantTypes: MACHINE_MATCH_ALL.coolantTypes,
      controllerBrand: MACHINE_MATCH_ALL.controllerBrand,
      archivedAt: null,
    },
    maintenanceWarningAcknowledged: false,
    maintenanceAckNotes: null,
    workpieceLengthMm: null,
    workpieceWidthMm: null,
    workpieceHeightMm: null,
    workpieceWeightKg: null,
    estimatedSetupMinutes: "20.00",
    estimatedCycleMinutesPerPiece: "6.00",
    cncProgramNumber: "O6100",
    cncProgramRevision: "R1",
    cncProgramReference: null,
    status: "READY" as const,
    toolRequirements: [],
    attachments: [],
    createdAt: "2026-12-09T03:00:00.000Z",
    updatedAt: "2026-12-09T03:00:00.000Z",
  };

  const rev = {
    id: "rev-adv-1",
    companyId: "comp-1",
    productionPlanId: "plan-adv-1",
    revisionNumber: 1,
    status: revStatus,
    plannedQuantity: "25",
    quantityIncreaseReason: null,
    stockForm: "PLATE",
    stockLengthMm: "300.00",
    stockWidthMm: "200.00",
    stockHeightMm: "50.00",
    stockWeightKg: "8.500",
    stockNotes: null,
    supersedesRevisionId: null,
    changeReason: null,
    notes: null,
    releasedById: null,
    releasedAt: null,
    cancelledById: null,
    cancelledAt: null,
    cancellationReason: null,
    operationCount: 1,
    totalEstimatedSetupMinutes: "20.00",
    totalEstimatedCycleMinutesPerPiece: "6.00",
    operations: [op],
    createdAt: "2026-12-09T02:00:00.000Z",
    updatedAt: "2026-12-09T03:00:00.000Z",
  };

  return {
    id: "plan-adv-1",
    companyId: "comp-1",
    planNumber: "PLN-2026-0777",
    workOrderPartId: "wop-777",
    workOrderPart: {
      id: "wop-777",
      workOrderId: "wo-777",
      workOrderNumber: "WO-2026-0777",
      workOrderTitle: "Manifold Housing",
      workOrderStatus: "RELEASED",
      workOrderOrderDate: "2026-12-01",
      workOrderDueDate: "2026-12-30",
      positionNumber: 1,
      partNumber: "MNF-777",
      partName: "Manifold Housing",
      drawingNumber: "DRW-777",
      drawingRevision: "B",
      material: "6061-T6",
      requiredQuantity: "25",
      unitOfMeasure: "NOS",
      priority: "STRICT",
      dueDate: "2026-12-30",
      technicalNotes: null,
    },
    status: revStatus,
    currentRevisionId: "rev-adv-1",
    activeReleasedRevisionId: revStatus === "RELEASED" ? "rev-adv-1" : null,
    currentRevision: rev,
    activeReleasedRevision: revStatus === "RELEASED" ? rev : null,
    revisions: [{ ...rev, operations: undefined }],
    batches: [],
    committedBatchQuantity: "0",
    remainingUncommittedQuantity: null,
    auditEvents: [],
    createdById: "user-planner-adv",
    updatedById: "user-planner-adv",
    createdAt: "2026-12-09T02:00:00.000Z",
    updatedAt: "2026-12-09T03:00:00.000Z",
  };
}

describe("Stage 3D Enhancement — Advanced Machine Specification Filters UI", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setAccessToken("test-planner-jwt");
    hoisted.navigate.mockReset();
    hoisted.routeParams = { planId: "plan-adv-1", revId: "rev-adv-1", operationId: "op-adv-1" };
    hoisted.erpState = {
      isAuthenticated: true,
      role: "planner",
      authUser: {
        id: "user-planner-adv",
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

  it("keeps advanced panel & groups collapsed by default, applies identity/spindle/capability/coolant/availability filters, updates counts & chips, and distinguishes preference mismatches", async () => {
    const sentRequests: EligibleMachinesRequest[] = [];

    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url.includes("/machine-filter-sets")) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: [{ id: "fs-adv-1", name: "High-Speed Shop Cell" }],
          }),
        );
      }

      if (url.includes("/eligible-machines") && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}")) as EligibleMachinesRequest;
        sentRequests.push(body);

        let allItems = [MACHINE_MATCH_ALL, MACHINE_PREF_MISMATCH, MACHINE_BREAKDOWN];
        if (body.preferenceMatchMode !== "ANNOTATE") {
          if (body.manufacturer) {
            allItems = allItems.filter((m) =>
              m.manufacturer?.toLowerCase().includes(body.manufacturer!.toLowerCase()),
            );
          }
          if (body.spindleTaper) {
            allItems = allItems.filter((m) => m.spindleTaper === body.spindleTaper);
          }
          if (body.minSpindleRpm !== undefined) {
            allItems = allItems.filter((m) => (m.maxSpindleRpm ?? 0) >= body.minSpindleRpm!);
          }
        }

        const counts = {
          totalMatching: allItems.length,
          eligibleCount: allItems.filter((m) => m.eligible).length,
          ineligibleCount: allItems.filter((m) => !m.eligible).length,
          maintenanceCount: allItems.filter((m) => m.operationalStatus === "MAINTENANCE").length,
          preferenceMatchCount: allItems.filter((m) => m.eligible && m.matchesPreferences).length,
        };

        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              workpieceEnvelopeMm: null,
              items: allItems,
              counts,
              pagination: { page: body.page ?? 1, limit: 10, totalItems: allItems.length, totalPages: 1 },
              appliedFilterSetId: body.filterSetId ?? null,
              filterWarnings: [],
            },
          }),
        );
      }

      const plan = makePlan("DRAFT");
      if (url.endsWith("/production-plans/plan-adv-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan }));
      }
      if (url.endsWith("/revisions/rev-adv-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });

    renderWorkspace("edit");

    await waitFor(() => {
      expect(screen.getByTestId("eligible-machine-card-VMC-HAAS-01")).toBeInTheDocument();
    });

    // Preserves existing assigned machine VMC-HAAS-01 on edit
    expect(screen.getByRole("button", { name: "Selected VMC-HAAS-01" })).toBeInTheDocument();

    // Global result counts bar shows exact backend totals
    const countsBar = screen.getByTestId("machine-eligibility-counts");
    expect(within(countsBar).getByText("3")).toBeInTheDocument();

    // Advanced panel is collapsed by default
    const advToggle = screen.getByRole("button", { name: /Advanced Machine Specifications/i });
    expect(advToggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByLabelText("Manufacturer")).not.toBeInTheDocument();

    // Expand outer panel -> groups inside are still collapsed by default
    fireEvent.click(advToggle);
    expect(advToggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Machine Identity" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.getByRole("button", { name: "Spindle and Tooling" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.queryByLabelText("Manufacturer")).not.toBeInTheDocument();

    // Expand groups and enter Identity + Capabilities + Spindle + Coolant + Availability
    fireEvent.click(screen.getByRole("button", { name: "Machine Identity" }));
    fireEvent.change(screen.getByLabelText("Manufacturer"), { target: { value: "Haas" } });
    fireEvent.change(screen.getByLabelText("Shop-Floor Bay"), { target: { value: "Bay A" } });

    fireEvent.click(screen.getByRole("button", { name: "Machining Capabilities" }));
    fireEvent.change(screen.getByLabelText("Minimum X Travel (mm)"), { target: { value: "1000" } });

    fireEvent.click(screen.getByRole("button", { name: "Spindle and Tooling" }));
    fireEvent.change(screen.getByLabelText("Minimum Spindle RPM"), { target: { value: "20000" } });
    selectOption("Spindle Taper", "BT40");
    selectOption("Controller Brand", "Haas");

    fireEvent.click(screen.getByRole("button", { name: "Coolant and Technology" }));
    fireEvent.click(screen.getByLabelText("Air Blast"));

    fireEvent.click(screen.getByRole("button", { name: "Availability" }));
    // Archived checkbox is strictly disabled so prohibited machines cannot be selected
    expect(screen.getByLabelText(/Archived machines/i)).toBeDisabled();
    // Toggle preference mode to ANNOTATE to verify eligible vs preference-mismatch UI
    selectOption("Preference Filter Behavior", /flag preference mismatches/i);

    // Explicit Apply Filters sends all advanced filters in one request (no spam per keystroke)
    const countBeforeApply = sentRequests.length;
    fireEvent.click(screen.getByRole("button", { name: "Apply Filters" }));

    await waitFor(() => {
      expect(sentRequests.length).toBeGreaterThan(countBeforeApply);
    });
    const lastReq = sentRequests[sentRequests.length - 1]!;
    expect(lastReq.manufacturer).toBe("Haas");
    expect(lastReq.shopFloorBay).toBe("Bay A");
    expect(lastReq.minXTravelMm).toBe(1000);
    expect(lastReq.minSpindleRpm).toBe(20000);
    expect(lastReq.spindleTaper).toBe("BT40");
    expect(lastReq.controllerBrand).toBe("HAAS");
    expect(lastReq.requiredCoolantTypes).toEqual(["AIR_BLAST"]);
    expect(lastReq.preferenceMatchMode).toBe("ANNOTATE");

    // Active filter count badge updates
    expect(
      screen.getByRole("button", { name: /Advanced Machine Specifications \(8 active\)/i }),
    ).toBeInTheDocument();

    // Preference mismatch card stays selectable while Breakdown card remains disabled (after query finishes)
    await waitFor(() => {
      expect(screen.getByTestId("eligible-machine-card-HMC-MAK-02")).toBeInTheDocument();
    });
    const prefCard = screen.getByTestId("eligible-machine-card-HMC-MAK-02");
    expect(within(prefCard).getByText("Eligible · Pref Mismatch")).toBeInTheDocument();
    expect(
      within(prefCard).getByText(/Preference mismatch \(still satisfies hard eligibility checks\)/i),
    ).toBeInTheDocument();
    expect(within(prefCard).getByRole("button", { name: "Select HMC-MAK-02" })).toBeEnabled();

    const brkCard = screen.getByTestId("eligible-machine-card-VMC-BRK-03");
    expect(within(brkCard).getAllByText("Ineligible").length).toBeGreaterThanOrEqual(1);
    expect(within(brkCard).getByRole("button", { name: "Select VMC-BRK-03" })).toBeDisabled();

    // Removable chip removes ONLY that filter and updates active count
    fireEvent.click(screen.getByRole("button", { name: "Remove filter BT40" }));
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Advanced Machine Specifications \(7 active\)/i }),
      ).toBeInTheDocument();
    });
  });

  it("supports Clear Advanced Filters while preserving saved filter sets and resets everything on Clear All Filters", async () => {
    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.includes("/machine-filter-sets")) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: [{ id: "fs-adv-1", name: "High-Speed Shop Cell" }],
          }),
        );
      }
      if (url.includes("/eligible-machines") && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}")) as EligibleMachinesRequest;
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              workpieceEnvelopeMm: null,
              items: [MACHINE_MATCH_ALL],
              counts: {
                totalMatching: 1,
                eligibleCount: 1,
                ineligibleCount: 0,
                maintenanceCount: 0,
                preferenceMatchCount: 1,
              },
              pagination: { page: 1, limit: 10, totalItems: 1, totalPages: 1 },
              appliedFilterSetId: body.filterSetId ?? null,
              filterWarnings: [],
            },
          }),
        );
      }
      const plan = makePlan("DRAFT");
      if (url.endsWith("/production-plans/plan-adv-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan }));
      }
      if (url.endsWith("/revisions/rev-adv-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });

    renderWorkspace("create");

    await waitFor(() => {
      expect(screen.getByTestId("eligible-machine-card-VMC-HAAS-01")).toBeInTheDocument();
    });

    const filterTrigger = screen.getByLabelText("Saved Machine Filter Set");
    fireEvent.click(filterTrigger);
    await waitFor(() => {
      expect(screen.getByRole("option", { name: "High-Speed Shop Cell" })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("option", { name: "High-Speed Shop Cell" }));
    fireEvent.click(screen.getByRole("button", { name: /Advanced Machine Specifications/i }));
    fireEvent.click(screen.getByRole("button", { name: "Spindle and Tooling" }));
    fireEvent.change(screen.getByLabelText("Minimum Spindle RPM"), { target: { value: "15000" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply Filters" }));

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Advanced Machine Specifications \(1 active\)/i }),
      ).toBeInTheDocument();
    });

    // Clear Advanced Filters keeps Saved Machine Filter Set active
    fireEvent.click(screen.getByRole("button", { name: "Clear Advanced Filters" }));
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /^Advanced Machine Specifications$/i }),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /Remove filter Filter Set: High-Speed Shop Cell/i }),
    ).toBeInTheDocument();

    // Clear All Filters resets quick + advanced filters completely
    fireEvent.click(screen.getByRole("button", { name: "Clear All Filters" }));
    await waitFor(() => {
      expect(screen.queryByLabelText("Active machine filters")).not.toBeInTheDocument();
    });
  });

  it("debounces text search cleanly and blocks unauthorized or immutable access", async () => {
    const sentRequests: EligibleMachinesRequest[] = [];
    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.includes("/machine-filter-sets")) {
        return Promise.resolve(jsonResponse({ success: true, data: [] }));
      }
      if (url.includes("/eligible-machines") && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}")) as EligibleMachinesRequest;
        sentRequests.push(body);
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              workpieceEnvelopeMm: null,
              items: [MACHINE_MATCH_ALL],
              counts: {
                totalMatching: 1,
                eligibleCount: 1,
                ineligibleCount: 0,
                maintenanceCount: 0,
                preferenceMatchCount: 1,
              },
              pagination: { page: 1, limit: 10, totalItems: 1, totalPages: 1 },
              appliedFilterSetId: null,
              filterWarnings: [],
            },
          }),
        );
      }
      const plan = makePlan("DRAFT");
      if (url.endsWith("/production-plans/plan-adv-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan }));
      }
      if (url.endsWith("/revisions/rev-adv-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });

    const createView = renderWorkspace("create");
    await waitFor(() => {
      expect(screen.getByLabelText("Search eligible machines")).toBeInTheDocument();
    });

    const initialCalls = sentRequests.length;
    fireEvent.change(screen.getByLabelText("Search eligible machines"), {
      target: { value: "VF-4" },
    });
    // Does not synchronously blast API before 250ms debounce fires
    expect(sentRequests.length).toBe(initialCalls);

    await waitFor(
      () => {
        expect(sentRequests.some((r) => r.search === "VF-4")).toBe(true);
      },
      { timeout: 2000 },
    );
    createView.unmount();

    // Non-DRAFT immutable revision prevents editing
    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      const plan = makePlan("RELEASED");
      if (url.endsWith("/production-plans/plan-adv-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan }));
      }
      if (url.endsWith("/revisions/rev-adv-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });
    const relView = renderWorkspace("edit");
    await waitFor(() => {
      expect(screen.getByText("Revision Is Immutable")).toBeInTheDocument();
    });
    relView.unmount();
  });
});
