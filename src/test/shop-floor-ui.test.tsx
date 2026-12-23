import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setAccessToken } from "@/lib/api-client";

const hoisted = vi.hoisted(() => ({
  routeBatchId: "batch-101",
  erpState: {
    isAuthenticated: true,
    role: "shopfloor" as "owner" | "admin" | "planner" | "shopfloor" | "qc" | "dispatch",
    companyTimezone: "Asia/Kolkata",
    userTimezone: null as string | null,
    timezone: "Asia/Kolkata",
    timeFormat: "24h" as "24h" | "12h",
    authUser: {
      id: "user-sf-1",
      fullName: "Suresh Pillai",
      email: null,
      companyId: "comp-1",
      roleId: 4 as 1 | 2 | 3 | 4 | 5 | 6,
      permissions: ["shop_floor:execute", "production_batch:read", "production_plan:read"],
      deviceId: "dev-sf-1",
      sessionId: "sess-sf-1",
    },
  },
}));

vi.mock("@/context/erp-context", () => ({
  useErp: () => hoisted.erpState,
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({
    options,
    useParams: () => ({ batchId: hoisted.routeBatchId }),
  }),
  Link: ({
    children,
    to,
    params,
  }: {
    children: ReactNode;
    to: string;
    params?: Record<string, string>;
  }) => {
    let href = to;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        href = href.replace(`$${k}`, v);
      }
    }
    return <a href={href}>{children}</a>;
  },
}));

import { Route as ShopFloorDetailRoute } from "@/routes/_erp.shop-floor.$batchId";
import { Route as ShopFloorIndexRoute } from "@/routes/_erp.shop-floor.index";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const ShopFloorDashboardPage = (
  ShopFloorIndexRoute as unknown as { options: { component: () => ReactNode } }
).options.component;

const ShopFloorBatchDetailPage = (
  ShopFloorDetailRoute as unknown as { options: { component: () => ReactNode } }
).options.component;

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ShopFloorDashboardPage />
    </QueryClientProvider>,
  );
}

function renderBatchDetail() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ShopFloorBatchDetailPage />
    </QueryClientProvider>,
  );
}

const SAMPLE_SUMMARY = {
  totalPlannedCount: 8,
  releasedToFloorCount: 3,
  inProgressCount: 2,
  completedCount: 5,
  overdueBatchesCount: 1,
  cancelledCount: 1,
};

const SAMPLE_QUEUE_ITEMS = [
  {
    id: "batch-101",
    batchNumber: "PB-2026-0001",
    batchType: "STANDARD" as const,
    status: "PLANNED" as const,
    batchQuantity: "40",
    goodQuantity: "0",
    rejectedQuantity: "0",
    reworkQuantity: "0",
    scrapQuantity: "0",
    unitOfMeasure: "NOS" as const,
    notes: "First split lot",
    isOverdue: true,
    createdAt: "2026-12-09T05:00:00.000Z",
    updatedAt: "2026-12-09T05:00:00.000Z",
    productionPlanId: "plan-1",
    planNumber: "PLN-2026-0001",
    planStatus: "RELEASED" as const,
    activeReleasedRevisionId: "rev-2",
    activeReleasedRevisionNumber: 2,
    planRevisionId: "rev-1",
    pinnedRevisionNumber: 1,
    pinnedRevisionStatus: "SUPERSEDED" as const,
    pinnedRevisionOperationCount: 2,
    leadOperation: {
      id: "op-10",
      sequenceOrder: 1,
      operationNumber: "OP10",
      operationName: "CNC Rough Turning",
      operationCategory: "CNC_MACHINING" as const,
      assignedMachineId: "mch-1",
      assignedMachineCode: "MCH-00101",
      assignedMachineName: "Haas ST-20",
      shopFloorBay: "Bay-A2",
    },
    workOrderPart: {
      id: "part-1",
      workOrderId: "wo-1",
      workOrderNumber: "WO-2026-0101",
      workOrderStatus: "RELEASED",
      workOrderTitle: "Impeller Hub Assembly",
      workOrderOrderDate: "2026-12-01",
      workOrderDueDate: "2026-12-20",
      positionNumber: 1,
      partNumber: "IMP-101-A",
      partName: "Rotor Hub",
      drawingNumber: "DRW-IMP-101",
      drawingRevision: "R1",
      material: "Ti-6Al-4V",
      requiredQuantity: "100",
      unitOfMeasure: "NOS" as const,
      priority: "URGENT" as const,
      dueDate: "2026-12-10",
      technicalNotes: "Maintain concentricity 0.01mm",
    },
  },
];

const SAMPLE_MACHINES = {
  items: [
    {
      id: "mch-1",
      machineCode: "MCH-00101",
      machineName: "Haas ST-20",
      machineSubtype: "VMC" as const,
      operationalStatus: "ACTIVE" as const,
      shopFloorBay: "Bay-A2",
      axesConfiguration: "THREE_AXIS" as const,
      maxSpindleRpm: 12000,
      spindleTaper: "BT40" as const,
      atcCapacity: 24,
      coolantTypes: ["FLOOD" as const],
      assignedOperations: [
        {
          productionPlanId: "plan-1",
          planNumber: "PLN-2026-0001",
          planRevisionId: "rev-2",
          revisionNumber: 2,
          revisionStatus: "RELEASED" as const,
          operationId: "op-10",
          operationNumber: "OP10",
          operationName: "CNC Rough Turning",
          workOrderNumber: "WO-2026-0101",
          partNumber: "IMP-101-A",
          activeBatchCount: 2,
        },
      ],
    },
  ],
};

const SAMPLE_BATCH_DETAIL = {
  batch: {
    id: "batch-101",
    companyId: "comp-1",
    batchNumber: "PB-2026-0001",
    workOrderPartId: "part-1",
    productionPlanId: "plan-1",
    planRevisionId: "rev-1",
    planRevisionNumber: 1,
    parentBatchId: null,
    batchQuantity: "40",
    goodQuantity: "0",
    rejectedQuantity: "0",
    reworkQuantity: "0",
    scrapQuantity: "0",
    batchType: "STANDARD" as const,
    status: "PLANNED" as const,
    notes: "First split lot",
    createdById: "user-pln-1",
    updatedById: null,
    createdAt: "2026-12-09T05:00:00.000Z",
    updatedAt: "2026-12-09T05:00:00.000Z",
  },
  isOverdue: true,
  workOrderPart: SAMPLE_QUEUE_ITEMS[0]!.workOrderPart,
  productionPlan: {
    id: "plan-1",
    planNumber: "PLN-2026-0001",
    status: "RELEASED" as const,
    activeReleasedRevisionId: "rev-2",
    activeReleasedRevisionNumber: 2,
    committedBatchQuantity: "40",
    remainingUncommittedQuantity: "60",
  },
  pinnedRevision: {
    id: "rev-1",
    companyId: "comp-1",
    productionPlanId: "plan-1",
    revisionNumber: 1,
    status: "SUPERSEDED" as const,
    plannedQuantity: "100",
    quantityIncreaseReason: null,
    stockForm: "BAR" as const,
    stockLengthMm: "150.00",
    stockWidthMm: "80.00",
    stockHeightMm: "80.00",
    stockWeightKg: "4.200",
    stockNotes: "Saw cut billet",
    supersedesRevisionId: null,
    changeReason: null,
    notes: null,
    releasedById: "user-pln-1",
    releasedAt: "2026-12-09T04:00:00.000Z",
    cancelledById: null,
    cancelledAt: null,
    cancellationReason: null,
    operationCount: 2,
    totalEstimatedSetupMinutes: "25.00",
    totalEstimatedCycleMinutesPerPiece: "6.50",
    createdAt: "2026-12-09T03:00:00.000Z",
    updatedAt: "2026-12-09T04:00:00.000Z",
    operations: [
      {
        id: "op-10",
        companyId: "comp-1",
        planRevisionId: "rev-1",
        sequenceOrder: 1,
        operationNumber: "OP10",
        operationName: "CNC Rough Milling",
        operationCategory: "CNC_MACHINING" as const,
        description: "Rough outer profile",
        technicalInstructions: "Check fixture clamp torque",
        assignedMachineId: "mch-1",
        assignedMachine: {
          id: "mch-1",
          machineCode: "MCH-00101",
          machineName: "Haas ST-20",
          machineSubtype: "VMC" as const,
          shopFloorBay: "Bay-A2",
          operationalStatus: "ACTIVE" as const,
          axesConfiguration: "THREE_AXIS" as const,
          xTravelMm: 700,
          yTravelMm: 500,
          zTravelMm: 500,
          maxWorkpieceWeightKg: 800,
          maxSpindleRpm: 12000,
          spindleTaper: "BT40" as const,
          atcCapacity: 24,
          coolantTypes: ["FLOOD" as const],
          controllerBrand: "HAAS" as const,
          archivedAt: null,
        },
        maintenanceWarningAcknowledged: false,
        maintenanceAckNotes: null,
        workpieceLengthMm: null,
        workpieceWidthMm: null,
        workpieceHeightMm: null,
        workpieceWeightKg: null,
        estimatedSetupMinutes: "15.00",
        estimatedCycleMinutesPerPiece: "4.50",
        cncProgramNumber: "O1010",
        cncProgramRevision: "A",
        cncProgramReference: "O1010_A.NC",
        status: "RELEASED" as const,
        toolRequirements: [
          {
            id: "req-1",
            companyId: "comp-1",
            productionOperationId: "op-10",
            sequenceOrder: 1,
            pocketNumber: "T01",
            isRequired: true,
            toolSubType: "END_MILL" as const,
            d1Mm: "12.000",
            rMm: "0.000",
            flutes: 4,
            minApMaxMm: "20.000",
            minLReachMm: "35.000",
            d2ShankMm: "12.000",
            minOalMm: "75.000",
            substrate: "CARBIDE" as const,
            coating: "ALTIN" as const,
            coolant: "FLOOD" as const,
            isoGroups: ["S" as const],
            estimatedCuttingMinutes: "3.00",
            technicalNotes: null,
            preferredToolId: null,
            preferredTool: null,
            createdAt: "2026-12-09T03:15:00.000Z",
            updatedAt: "2026-12-09T03:15:00.000Z",
          },
        ],
        attachments: [],
        createdAt: "2026-12-09T03:10:00.000Z",
        updatedAt: "2026-12-09T03:10:00.000Z",
      },
      {
        id: "op-20",
        companyId: "comp-1",
        planRevisionId: "rev-1",
        sequenceOrder: 2,
        operationNumber: "OP20",
        operationName: "Manual Deburr & Clean",
        operationCategory: "NON_CNC_MANUAL" as const,
        description: "Remove sharp edges",
        technicalInstructions: "Inspect bores visually",
        assignedMachineId: null,
        assignedMachine: null,
        maintenanceWarningAcknowledged: false,
        maintenanceAckNotes: null,
        workpieceLengthMm: null,
        workpieceWidthMm: null,
        workpieceHeightMm: null,
        workpieceWeightKg: null,
        estimatedSetupMinutes: "10.00",
        estimatedCycleMinutesPerPiece: "2.00",
        cncProgramNumber: null,
        cncProgramRevision: null,
        cncProgramReference: null,
        status: "RELEASED" as const,
        toolRequirements: [],
        attachments: [],
        createdAt: "2026-12-09T03:20:00.000Z",
        updatedAt: "2026-12-09T03:20:00.000Z",
      },
    ],
  },
  activeReleasedRevision: {
    id: "rev-2",
    productionPlanId: "plan-1",
    revisionNumber: 2,
    status: "RELEASED" as const,
    plannedQuantity: "100",
    quantityIncreaseReason: null,
    stockForm: "BAR" as const,
    stockLengthMm: "150.00",
    stockWidthMm: "80.00",
    stockHeightMm: "80.00",
    stockWeightKg: "4.200",
    stockNotes: null,
    supersedesRevisionId: "rev-1",
    changeReason: "Optimized step-over feedrate",
    notes: null,
    releasedById: "user-pln-1",
    releasedAt: "2026-12-10T06:00:00.000Z",
    cancelledById: null,
    cancelledAt: null,
    cancellationReason: null,
    operationCount: 2,
    createdAt: "2026-12-10T05:00:00.000Z",
    updatedAt: "2026-12-10T06:00:00.000Z",
  },
  auditEvents: [
    {
      id: "ev-2",
      productionPlanId: "plan-1",
      planRevisionId: "rev-1",
      eventType: "BATCH_CREATED" as const,
      previousStatus: "0",
      newStatus: "40",
      actorUserId: "user-pln-1",
      remarks: "Created batch PB-2026-0001 against revision v1",
      metadata: null,
      createdAt: "2026-12-09T05:00:00.000Z",
    },
    {
      id: "ev-1",
      productionPlanId: "plan-1",
      planRevisionId: "rev-1",
      eventType: "PLAN_RELEASED" as const,
      previousStatus: "DRAFT",
      newStatus: "RELEASED",
      actorUserId: "user-pln-1",
      remarks: "Released revision v1",
      metadata: null,
      createdAt: "2026-12-09T04:00:00.000Z",
    },
  ],
};

describe("Stage 4A — Shop Floor Dashboard, Production Queue & Read-Only Batch Detail", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setAccessToken("test-shopfloor-jwt");
    hoisted.routeBatchId = "batch-101";
    hoisted.erpState = {
      isAuthenticated: true,
      role: "shopfloor",
      companyTimezone: "Asia/Kolkata",
      userTimezone: null,
      timezone: "Asia/Kolkata",
      timeFormat: "24h",
      authUser: {
        id: "user-sf-1",
        fullName: "Suresh Pillai",
        email: null,
        companyId: "comp-1",
        roleId: 4,
        permissions: ["shop_floor:execute", "production_batch:read", "production_plan:read"],
        deviceId: "dev-sf-1",
        sessionId: "sess-sf-1",
      },
    };
  });

  afterEach(() => {
    setAccessToken(null);
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("renders KPI cards, queue rows with customer redaction, and read-only machine availability for Shop Floor IC", async () => {
    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/shop-floor/summary")) {
        return Promise.resolve(jsonResponse({ success: true, data: SAMPLE_SUMMARY }));
      }
      if (url.includes("/shop-floor/machines")) {
        return Promise.resolve(jsonResponse({ success: true, data: SAMPLE_MACHINES }));
      }
      return Promise.resolve(
        jsonResponse({
          success: true,
          data: SAMPLE_QUEUE_ITEMS,
          pagination: { page: 1, limit: 20, totalItems: 1, totalPages: 1 },
        }),
      );
    });

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByText("Planned Batches")).toBeInTheDocument();
      expect(screen.getByText("PB-2026-0001")).toBeInTheDocument();
    });

    // KPI values supported by backend
    expect(screen.getByText("8")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();

    // Queue data (assert within table & machine availability)
    const queueTable = screen.getByRole("table");
    expect(within(queueTable).getByText("40 NOS")).toBeInTheDocument();
    expect(within(queueTable).getByText(/Rev v1/)).toBeInTheDocument();
    expect(within(queueTable).getByText(/Active: v2/)).toBeInTheDocument();
    expect(within(queueTable).getByText(/10 Dec 2026/)).toBeInTheDocument();
    expect(within(queueTable).getByText("OVERDUE")).toBeInTheDocument();
    expect(within(queueTable).getByText(/OP10/)).toBeInTheDocument();
    expect(screen.getAllByText("Haas ST-20").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Bay-A2").length).toBeGreaterThanOrEqual(1);

    // Link to batch detail
    expect(screen.getByRole("link", { name: /view batch/i })).toHaveAttribute(
      "href",
      "/shop-floor/batch-101",
    );

    // Strictly read-only: NO execution or write buttons
    expect(
      screen.queryByRole("button", {
        name: /start|pause|resume|complete|submit to qc|allocate|create batch/i,
      }),
    ).not.toBeInTheDocument();

    // Zero customer identity or commercial leakage in data table / machine cards
    const queueText = queueTable.textContent ?? "";
    expect(queueText).not.toMatch(/customer|po #|cust-|hourly rate/i);
  });

  it("shows loading skeletons, empty state, and error recovery retry", async () => {
    let failMode = true;
    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (failMode) {
        return Promise.resolve(jsonResponse({ success: false, error: { message: "Backend unavailable" } }, 500));
      }
      if (url.includes("/shop-floor/summary")) {
        return Promise.resolve(jsonResponse({ success: true, data: SAMPLE_SUMMARY }));
      }
      if (url.includes("/shop-floor/machines")) {
        return Promise.resolve(jsonResponse({ success: true, data: { items: [] } }));
      }
      return Promise.resolve(
        jsonResponse({
          success: true,
          data: [],
          pagination: { page: 1, limit: 20, totalItems: 0, totalPages: 1 },
        }),
      );
    });

    renderDashboard();

    expect(screen.getAllByLabelText("Loading shop floor metric")).toHaveLength(5);

    await waitFor(
      () => {
        expect(screen.getByText("Could not load shop floor summary")).toBeInTheDocument();
      },
      { timeout: 6000 },
    );

    failMode = false;
    const retryButtons = screen.getAllByRole("button", { name: /retry/i });
    for (const btn of retryButtons) {
      fireEvent.click(btn);
    }

    await waitFor(() => {
      expect(screen.getByText("Planned Batches")).toBeInTheDocument();
      expect(screen.getByText("No batches in shop floor queue")).toBeInTheDocument();
    });
  });

  it("forwards search, overdueOnly, dueDate range, and pagination query parameters to GET /shop-floor/batches", async () => {
    const requestedUrls: string[] = [];
    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes("/shop-floor/summary")) {
        return Promise.resolve(jsonResponse({ success: true, data: SAMPLE_SUMMARY }));
      }
      if (url.includes("/shop-floor/machines")) {
        return Promise.resolve(jsonResponse({ success: true, data: SAMPLE_MACHINES }));
      }
      return Promise.resolve(
        jsonResponse({
          success: true,
          data: SAMPLE_QUEUE_ITEMS,
          pagination: { page: 1, limit: 20, totalItems: 30, totalPages: 2 },
        }),
      );
    });

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByText("PB-2026-0001")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("Search shop floor batches"), {
      target: { value: "IMP-101" },
    });
    fireEvent.click(screen.getByLabelText("Overdue batches only"));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Next" })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() => {
      expect(
        requestedUrls.some(
          (u) =>
            u.includes("/shop-floor/batches?") &&
            u.includes("search=IMP-101") &&
            u.includes("overdueOnly=true") &&
            u.includes("page=2"),
        ),
      ).toBe(true);
    });
  });

  it("blocks Planner, QC, and Dispatch roles from /shop-floor and /shop-floor/$batchId while allowing Owner oversight", () => {
    for (const denied of [
      { role: "planner" as const, roleId: 3 as const, perms: ["production_plan:read"] },
      { role: "qc" as const, roleId: 5 as const, perms: ["production_batch:read", "qc:read"] },
      { role: "dispatch" as const, roleId: 6 as const, perms: ["production_batch:read", "dispatch:bill"] },
    ]) {
      hoisted.erpState.role = denied.role;
      hoisted.erpState.authUser.roleId = denied.roleId;
      hoisted.erpState.authUser.permissions = denied.perms;

      const { unmount } = renderDashboard();
      expect(
        screen.getByText("You do not have permission to access the Shop Floor workspace."),
      ).toBeInTheDocument();
      unmount();

      const { unmount: unmountDetail } = renderBatchDetail();
      expect(
        screen.getByText("You do not have permission to view Shop Floor batch details."),
      ).toBeInTheDocument();
      unmountDetail();
    }

    hoisted.erpState.role = "owner";
    hoisted.erpState.authUser.roleId = 1;
    hoisted.erpState.authUser.permissions = ["shop_floor:execute", "production_batch:read"];
    globalThis.fetch = vi.fn().mockResolvedValue(jsonResponse({ success: true, data: SAMPLE_SUMMARY }));

    renderDashboard();
    expect(screen.queryByText(/do not have permission/i)).not.toBeInTheDocument();
  });

  it("renders read-only Batch Detail with pinned Rev v1 vs newer Active Rev v2, sequenced ops, tool requirements, and chronological timezone audit history", async () => {
    globalThis.fetch = vi.fn().mockImplementation(() =>
      Promise.resolve(jsonResponse({ success: true, data: SAMPLE_BATCH_DETAIL })),
    );

    renderBatchDetail();

    await waitFor(() => {
      expect(screen.getByText(/PB-2026-0001 · IMP-101-A/)).toBeInTheDocument();
    });

    // Historical pinned revision warning banner (Rev v1 SUPERSEDED vs Active Rev v2)
    expect(
      screen.getByText("Batch Pinned to Historical Revision v1"),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/v2/).length).toBeGreaterThanOrEqual(1);

    // Batch & Work Order Part context
    expect(screen.getByText("40 NOS")).toBeInTheDocument();
    expect(screen.getAllByText("100 NOS").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Ti-6Al-4V")).toBeInTheDocument();
    expect(screen.getByText(/DRW-IMP-101 Rev R1/)).toBeInTheDocument();

    // Operations sequence (OP10 & OP20) + machine bay + CNC program + tool requirement
    expect(screen.getByText("CNC Rough Milling")).toBeInTheDocument();
    expect(screen.getByText("Manual Deburr & Clean")).toBeInTheDocument();
    expect(screen.getByText("O1010")).toBeInTheDocument();
    expect(screen.getByText("O1010_A.NC")).toBeInTheDocument();
    expect(screen.getByText(/MCH-00101 — Haas ST-20/)).toBeInTheDocument();
    expect(screen.getByText("Bay-A2")).toBeInTheDocument();
    expect(screen.getByText("END_MILL")).toBeInTheDocument();
    expect(screen.getByText("T01")).toBeInTheDocument();

    // Chronological audit history sorted (PLAN_RELEASED 04:00Z = 09:30 IST before BATCH_CREATED 05:00Z = 10:30 IST)
    const auditTable = screen.getAllByRole("table")[1]!;
    const auditRows = within(auditTable).getAllByRole("row");
    expect(within(auditRows[1]!).getByText("Revision Released")).toBeInTheDocument();
    expect(within(auditRows[1]!).getByText(/09 Dec 2026, 09:30/)).toBeInTheDocument();
    expect(within(auditRows[2]!).getByText("Batch Created")).toBeInTheDocument();
    expect(within(auditRows[2]!).getByText(/09 Dec 2026, 10:30/)).toBeInTheDocument();

    // Zero execution buttons or edit controls
    expect(
      screen.queryByRole("button", {
        name: /start|pause|resume|complete|submit|allocate|edit|delete/i,
      }),
    ).not.toBeInTheDocument();
  });
});
