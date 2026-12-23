import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setAccessToken } from "@/lib/api-client";
import type {
  EligibleMachineEvaluationDto,
  EligibleMachinesRequest,
  MaterialMatchStatus,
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
    planId: "plan-iso-1",
    revId: "rev-iso-1",
    operationId: "op-iso-1",
  },
  erpState: {
    isAuthenticated: true,
    role: "planner" as const,
    authUser: {
      id: "user-planner-iso",
      fullName: "Arun Planner",
      email: null,
      companyId: "comp-1",
      roleId: 3 as const,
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

import { Route as EditOperationRoute } from "@/routes/_erp.planning.$planId_.revisions.$revId.operations.$operationId.edit";

const EditOperationPage = (
  EditOperationRoute as unknown as { options: { component: () => ReactNode } }
).options.component;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderEditWorkspace() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <EditOperationPage />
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

const MACHINES: EligibleMachineEvaluationDto[] = [
  {
    machineId: "m-match",
    machineCode: "ISO-FULL-01",
    machineName: "Haas VF-4SS Universal",
    machineSubtype: "VMC",
    manufacturer: "Haas",
    model: "VF-4SS",
    shopFloorBay: "Bay A",
    operationalStatus: "ACTIVE",
    axesConfiguration: "THREE_AXIS",
    xTravelMm: 1000,
    yTravelMm: 500,
    zTravelMm: 500,
    tableLengthMm: 1200,
    tableWidthMm: 500,
    maxWorkpieceWeightKg: 1200,
    maxSpindleRpm: 15000,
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
  },
  {
    machineId: "m-partial",
    machineCode: "ISO-PART-02",
    machineName: "Makino Partial",
    machineSubtype: "VMC",
    manufacturer: "Makino",
    model: "F5",
    shopFloorBay: "Bay A",
    operationalStatus: "ACTIVE",
    axesConfiguration: "THREE_AXIS",
    xTravelMm: 900,
    yTravelMm: 500,
    zTravelMm: 500,
    tableLengthMm: 1000,
    tableWidthMm: 450,
    maxWorkpieceWeightKg: 800,
    maxSpindleRpm: 18000,
    spindlePowerKw: "18.50",
    spindleTaper: "HSK_A63",
    atcCapacity: 30,
    coolantTypes: ["FLOOD", "THROUGH_SPINDLE_TSC"],
    controllerBrand: "FANUC",
    controllerModel: "Pro",
    hourlyRate: "1900",
    eligible: true,
    matchesPreferences: true,
    requiresMaintenanceAcknowledgement: false,
    rotatedOrientationMatched: false,
    failedReasons: [],
    preferenceMismatches: [],
    warnings: [],
  },
  {
    machineId: "m-mismatch",
    machineCode: "ISO-MIS-03",
    machineName: "Legacy Mismatch",
    machineSubtype: "VMC",
    manufacturer: "Mazak",
    model: "FJV",
    shopFloorBay: "Bay B",
    operationalStatus: "ACTIVE",
    axesConfiguration: "THREE_AXIS",
    xTravelMm: 1000,
    yTravelMm: 500,
    zTravelMm: 500,
    tableLengthMm: 1000,
    tableWidthMm: 500,
    maxWorkpieceWeightKg: 1000,
    maxSpindleRpm: 6000,
    spindlePowerKw: "11.00",
    spindleTaper: "BT30",
    atcCapacity: 20,
    coolantTypes: ["MQL_MIST"],
    controllerBrand: "OTHER",
    controllerModel: null,
    hourlyRate: "1200",
    eligible: true,
    matchesPreferences: true,
    requiresMaintenanceAcknowledgement: false,
    rotatedOrientationMatched: false,
    failedReasons: [],
    preferenceMismatches: [],
    warnings: [],
  },
  {
    machineId: "m-unknown",
    machineCode: "ISO-UNK-04",
    machineName: "Unspecified Legacy Mill",
    machineSubtype: "VMC",
    manufacturer: null,
    model: null,
    shopFloorBay: "Bay A",
    operationalStatus: "ACTIVE",
    axesConfiguration: "THREE_AXIS",
    xTravelMm: 1000,
    yTravelMm: 500,
    zTravelMm: 500,
    tableLengthMm: null,
    tableWidthMm: null,
    maxWorkpieceWeightKg: 1000,
    maxSpindleRpm: null,
    spindlePowerKw: null,
    spindleTaper: null,
    atcCapacity: 16,
    coolantTypes: [],
    controllerBrand: null,
    controllerModel: null,
    hourlyRate: "900",
    eligible: true,
    matchesPreferences: true,
    requiresMaintenanceAcknowledgement: false,
    rotatedOrientationMatched: false,
    failedReasons: [],
    preferenceMismatches: [],
    warnings: [],
  },
  {
    machineId: "m-hard-fail",
    machineCode: "ISO-BRK-05",
    machineName: "Breakdown High Spec",
    machineSubtype: "VMC",
    manufacturer: "Haas",
    model: "VF-4SS",
    shopFloorBay: "Bay A",
    operationalStatus: "BREAKDOWN",
    axesConfiguration: "THREE_AXIS",
    xTravelMm: 1000,
    yTravelMm: 500,
    zTravelMm: 500,
    tableLengthMm: 1200,
    tableWidthMm: 500,
    maxWorkpieceWeightKg: 1200,
    maxSpindleRpm: 15000,
    spindlePowerKw: "22.40",
    spindleTaper: "BT40",
    atcCapacity: 30,
    coolantTypes: ["FLOOD", "THROUGH_SPINDLE_TSC", "AIR_BLAST"],
    controllerBrand: "HAAS",
    controllerModel: "NGC",
    hourlyRate: "1800",
    eligible: false,
    matchesPreferences: true,
    requiresMaintenanceAcknowledgement: false,
    rotatedOrientationMatched: false,
    failedReasons: ["Machine is currently in BREAKDOWN status and is blocked from assignment."],
    preferenceMismatches: [],
    warnings: [],
  },
];

function evaluateMockMaterial(
  machine: EligibleMachineEvaluationDto,
  materialGroup: NonNullable<EligibleMachinesRequest["materialGroup"]>,
): EligibleMachineEvaluationDto {
  if (machine.machineCode === "ISO-FULL-01" || machine.machineCode === "ISO-BRK-05") {
    return {
      ...machine,
      materialMatchStatus: "MATCH",
      materialMatchedReasons: [`Preferred specifications satisfied for ${materialGroup}.`],
      materialMismatchedReasons: [],
      materialMissingSpecs: [],
    };
  }
  if (machine.machineCode === "ISO-PART-02") {
    return {
      ...machine,
      materialMatchStatus: "PARTIAL_MATCH",
      materialMatchedReasons: ["High spindle power satisfied (18.50 kW >= 15 kW)."],
      materialMismatchedReasons: [
        `Spindle taper (HSK_A63) differs from ${materialGroup} preferred BT40/BT50 tooling interfaces.`,
      ],
      materialMissingSpecs: [],
    };
  }
  if (machine.machineCode === "ISO-MIS-03") {
    return {
      ...machine,
      materialMatchStatus: "MISMATCH",
      materialMatchedReasons: [],
      materialMismatchedReasons: [`Machine specifications miss ${materialGroup} preferences.`],
      materialMissingSpecs: [],
    };
  }
  return {
    ...machine,
    materialMatchStatus: "INSUFFICIENT_SPECS",
    materialMatchedReasons: [],
    materialMismatchedReasons: [],
    materialMissingSpecs: [
      `Spindle power specification unavailable (kW preference for ${materialGroup}).`,
    ],
  };
}

function makePlan() {
  const op = {
    id: "op-iso-1",
    companyId: "comp-1",
    planRevisionId: "rev-iso-1",
    sequenceOrder: 1,
    operationNumber: "OP-010",
    operationName: "CNC Roughing",
    operationCategory: "CNC_MACHINING" as const,
    description: null,
    technicalInstructions: null,
    assignedMachineId: "m-match",
    assignedMachine: null,
    maintenanceWarningAcknowledged: false,
    maintenanceAckNotes: null,
    workpieceLengthMm: null,
    workpieceWidthMm: null,
    workpieceHeightMm: null,
    workpieceWeightKg: null,
    estimatedSetupMinutes: "15.00",
    estimatedCycleMinutesPerPiece: "5.00",
    cncProgramNumber: "O5100",
    cncProgramRevision: "R1",
    cncProgramReference: null,
    status: "READY" as const,
    toolRequirements: [],
    attachments: [],
    createdAt: "2026-12-09T03:00:00.000Z",
    updatedAt: "2026-12-09T03:00:00.000Z",
  };
  const rev = {
    id: "rev-iso-1",
    companyId: "comp-1",
    productionPlanId: "plan-iso-1",
    revisionNumber: 1,
    status: "DRAFT" as const,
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
    totalEstimatedSetupMinutes: "15.00",
    totalEstimatedCycleMinutesPerPiece: "5.00",
    operations: [op],
    createdAt: "2026-12-09T02:00:00.000Z",
    updatedAt: "2026-12-09T03:00:00.000Z",
  };
  return {
    id: "plan-iso-1",
    companyId: "comp-1",
    planNumber: "PLN-2026-0888",
    workOrderPartId: "wop-888",
    workOrderPart: {
      id: "wop-888",
      workOrderId: "wo-888",
      workOrderNumber: "WO-2026-0888",
      workOrderTitle: "Steel Manifold",
      workOrderStatus: "RELEASED",
      workOrderOrderDate: "2026-12-01",
      workOrderDueDate: "2026-12-30",
      positionNumber: 1,
      partNumber: "STL-888",
      partName: "Steel Manifold",
      drawingNumber: "DRW-888",
      drawingRevision: "A",
      material: "EN24",
      requiredQuantity: "25",
      unitOfMeasure: "NOS",
      priority: "STRICT",
      dueDate: "2026-12-30",
      technicalNotes: null,
    },
    status: "DRAFT",
    currentRevisionId: "rev-iso-1",
    activeReleasedRevisionId: null,
    currentRevision: rev,
    activeReleasedRevision: null,
    revisions: [{ ...rev, operations: undefined }],
    batches: [],
    committedBatchQuantity: "0",
    remainingUncommittedQuantity: null,
    auditEvents: [],
    createdById: "user-planner-iso",
    updatedById: "user-planner-iso",
    createdAt: "2026-12-09T02:00:00.000Z",
    updatedAt: "2026-12-09T03:00:00.000Z",
  };
}

describe("ISO 513 Workpiece Material Filter UI", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setAccessToken("test-planner-jwt");
    hoisted.navigate.mockReset();
  });

  afterEach(() => {
    setAccessToken(null);
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("exposes collapsed-by-default Material Compatibility group with all 6 ISO 513 options, supports FILTER & ANNOTATE modes, and renders status badges, reasons & disclaimer", async () => {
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

        const evaluated = body.materialGroup
          ? MACHINES.map((m) => evaluateMockMaterial(m, body.materialGroup!))
          : MACHINES;
        const filtered =
          body.materialGroup && (body.materialMatchMode ?? "FILTER") === "FILTER"
            ? evaluated.filter((m) => m.materialMatchStatus === "MATCH")
            : evaluated;

        const countStatus = (status: MaterialMatchStatus) =>
          filtered.filter((m) => m.materialMatchStatus === status).length;

        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              workpieceEnvelopeMm: {
                lengthMm: 300,
                widthMm: 200,
                heightMm: 50,
                weightKg: 8.5,
                clearanceXMm: 50,
                clearanceYMm: 50,
                clearanceZMm: 100,
                materialGroup: body.materialGroup ?? null,
                materialMatchMode: body.materialGroup ? body.materialMatchMode ?? "FILTER" : null,
                surfaceFinishRequirement: null,
              },
              items: filtered,
              counts: {
                totalMatching: filtered.length,
                eligibleCount: filtered.filter((m) => m.eligible).length,
                ineligibleCount: filtered.filter((m) => !m.eligible).length,
                maintenanceCount: filtered.filter((m) => m.operationalStatus === "MAINTENANCE").length,
                preferenceMatchCount: filtered.filter((m) => m.eligible && m.matchesPreferences).length,
              },
              materialCounts: body.materialGroup
                ? {
                    matchCount: countStatus("MATCH"),
                    partialMatchCount: countStatus("PARTIAL_MATCH"),
                    mismatchCount: countStatus("MISMATCH"),
                    insufficientSpecsCount: countStatus("INSUFFICIENT_SPECS"),
                  }
                : null,
              pagination: { page: 1, limit: 10, totalItems: filtered.length, totalPages: 1 },
              appliedFilterSetId: null,
              filterWarnings: [],
            },
          }),
        );
      }

      if (url.includes("/revisions/rev-iso-1") && method === "GET") {
        return Promise.resolve(jsonResponse({ success: true, data: makePlan().currentRevision }));
      }

      if (url.includes("/api/v1/production-plans/plan-iso-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: makePlan() }));
      }

      return Promise.resolve(jsonResponse({ success: false, error: { message: "Unexpected URL" } }, 404));
    });

    renderEditWorkspace();

    await waitFor(() => {
      expect(screen.getByTestId("eligible-machine-card-ISO-FULL-01")).toBeInTheDocument();
    });

    // Open Advanced Machine Specifications panel; Material Compatibility starts collapsed
    fireEvent.click(screen.getByRole("button", { name: /Advanced Machine Specifications/i }));
    const matToggle = screen.getByRole("button", { name: /Material Compatibility/i });
    expect(matToggle).toHaveAttribute("aria-expanded", "false");

    // Expand Material Compatibility group and check all 6 ISO 513 options
    fireEvent.click(matToggle);
    expect(matToggle).toHaveAttribute("aria-expanded", "true");

    const matTrigger = screen.getByLabelText(/Workpiece Material \(ISO 513\)/i);
    fireEvent.click(matTrigger);
    expect(screen.getByRole("option", { name: /ISO_P — Carbon & Alloy Steels/i })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /ISO_M — Stainless Steels/i })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /ISO_K — Cast Iron/i })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /ISO_N — Non-Ferrous Alloys/i })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /ISO_S — Heat-Resistant & Titanium/i })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /ISO_H — Hardened Tool Steels/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: /ISO_P — Carbon & Alloy Steels/i }));

    // Disclaimer is shown
    expect(screen.getByText(/Preference-based filtering only/i)).toBeInTheDocument();

    // Click Apply Filters in default FILTER mode
    fireEvent.click(screen.getByRole("button", { name: /^Apply Filters$/i }));

    await waitFor(() => {
      expect(
        sentRequests.some(
          (r) => r.materialGroup === "ISO_P" && r.materialMatchMode === "FILTER",
        ),
      ).toBe(true);
    });

    // In FILTER mode, partial/mismatch/insufficient machines are filtered out while hard-ineligible BREAKDOWN remains blocked
    await waitFor(() => {
      expect(screen.queryByTestId("eligible-machine-card-ISO-PART-02")).not.toBeInTheDocument();
      expect(screen.queryByTestId("eligible-machine-card-ISO-UNK-04")).not.toBeInTheDocument();
    });
    const brkCard = screen.getByTestId("eligible-machine-card-ISO-BRK-05");
    expect(within(brkCard).getByText("Material Match")).toBeInTheDocument();
    expect(within(brkCard).getAllByText("Ineligible").length).toBeGreaterThanOrEqual(1);
    expect(within(brkCard).getByRole("button", { name: /Select ISO-BRK-05/i })).toBeDisabled();

    // Switch to ANNOTATE mode and Apply Filters
    selectOption(/Material Compatibility Mode/i, /ANNOTATE/i);
    fireEvent.click(screen.getByRole("button", { name: /^Apply Filters$/i }));

    await waitFor(() => {
      expect(
        sentRequests.some(
          (r) => r.materialGroup === "ISO_P" && r.materialMatchMode === "ANNOTATE",
        ),
      ).toBe(true);
    });

    await waitFor(() => {
      expect(screen.getByTestId("eligible-machine-card-ISO-PART-02")).toBeInTheDocument();
      expect(screen.getByTestId("eligible-machine-card-ISO-MIS-03")).toBeInTheDocument();
      expect(screen.getByTestId("eligible-machine-card-ISO-UNK-04")).toBeInTheDocument();
    });

    const partialCard = screen.getByTestId("eligible-machine-card-ISO-PART-02");
    expect(within(partialCard).getByText("Partial Match")).toBeInTheDocument();
    expect(within(partialCard).getByText(/High spindle power satisfied/i)).toBeInTheDocument();

    const mismatchCard = screen.getByTestId("eligible-machine-card-ISO-MIS-03");
    expect(within(mismatchCard).getByText("Material Preference Mismatch")).toBeInTheDocument();

    const unknownCard = screen.getByTestId("eligible-machine-card-ISO-UNK-04");
    expect(within(unknownCard).getByText("Insufficient Machine Specifications")).toBeInTheDocument();
    expect(within(unknownCard).getByText(/Spindle power specification unavailable/i)).toBeInTheDocument();

    // Active chip removal clears material filter and restores baseline unfiltered machine evaluation (from React Query cache or refetch)
    fireEvent.click(screen.getByRole("button", { name: /Remove filter Material: ISO P/i }));
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /Remove filter Material: ISO P/i })).not.toBeInTheDocument();
      const fullCard = screen.getByTestId("eligible-machine-card-ISO-FULL-01");
      expect(within(fullCard).queryByText("Material Match")).not.toBeInTheDocument();
    });
  });
});
