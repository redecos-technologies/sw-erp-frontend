import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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
  navigate: vi.fn(),
  routeParams: {
    planId: "plan-ws-1",
    revId: "rev-ws-1",
    operationId: "op-ws-1",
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

const SAMPLE_OPERATION = {
  id: "op-ws-1",
  companyId: "comp-1",
  planRevisionId: "rev-ws-1",
  sequenceOrder: 1,
  operationNumber: "OP-010",
  operationName: "CNC Contour Finish",
  operationCategory: "CNC_MACHINING" as const,
  description: "Finish bore & contour",
  technicalInstructions: "Probe G54 before roughing",
  assignedMachineId: "mach-1",
  assignedMachine: {
    id: "mach-1",
    machineCode: "VMC-01",
    machineName: "Haas VF-4",
    machineSubtype: "VMC" as const,
    operationalStatus: "ACTIVE" as const,
    axesConfiguration: "THREE_AXIS" as const,
    xTravelMm: 1270,
    yTravelMm: 660,
    zTravelMm: 635,
    maxWorkpieceWeightKg: 1500,
    maxSpindleRpm: 12000,
    spindleTaper: "BT40" as const,
    atcCapacity: 24,
    coolantTypes: ["FLOOD"] as const,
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
  estimatedCycleMinutesPerPiece: "8.00",
  cncProgramNumber: "O4102",
  cncProgramRevision: "R1",
  cncProgramReference: "CAM/SHAFT/OP10.nc",
  status: "READY" as const,
  toolRequirements: [],
  attachments: [],
  createdAt: "2026-12-09T03:00:00.000Z",
  updatedAt: "2026-12-09T03:00:00.000Z",
};

function makePlan(revStatus: "DRAFT" | "RELEASED" | "SUPERSEDED" | "CANCELLED") {
  const rev = {
    id: "rev-ws-1",
    companyId: "comp-1",
    productionPlanId: "plan-ws-1",
    revisionNumber: 1,
    status: revStatus,
    plannedQuantity: "50",
    quantityIncreaseReason: null,
    stockForm: "BILLET",
    stockLengthMm: "220.00",
    stockWidthMm: "140.00",
    stockHeightMm: "60.00",
    stockWeightKg: "4.500",
    stockNotes: null,
    supersedesRevisionId: null,
    changeReason: null,
    notes: null,
    releasedById: revStatus === "RELEASED" ? "user-planner-1" : null,
    releasedAt: revStatus === "RELEASED" ? "2026-12-09T04:00:00.000Z" : null,
    cancelledById: null,
    cancelledAt: null,
    cancellationReason: null,
    operationCount: 1,
    totalEstimatedSetupMinutes: "15.00",
    totalEstimatedCycleMinutesPerPiece: "8.00",
    operations: [SAMPLE_OPERATION],
    createdAt: "2026-12-09T02:00:00.000Z",
    updatedAt: "2026-12-09T03:00:00.000Z",
  };

  return {
    id: "plan-ws-1",
    companyId: "comp-1",
    planNumber: "PLN-2026-0901",
    workOrderPartId: "wop-901",
    workOrderPart: {
      id: "wop-901",
      workOrderId: "wo-901",
      workOrderNumber: "WO-2026-0901",
      workOrderTitle: "Spindle Flange",
      workOrderStatus: "RELEASED",
      workOrderOrderDate: "2026-12-01",
      workOrderDueDate: "2026-12-28",
      positionNumber: 1,
      partNumber: "FLG-901",
      partName: "Spindle Flange",
      drawingNumber: "DRW-FLG-901",
      drawingRevision: "A",
      material: "SS316L",
      requiredQuantity: "50",
      unitOfMeasure: "NOS",
      priority: "STRICT",
      dueDate: "2026-12-28",
      technicalNotes: null,
    },
    status: revStatus === "CANCELLED" ? "CANCELLED" : revStatus === "RELEASED" ? "RELEASED" : "DRAFT",
    currentRevisionId: "rev-ws-1",
    activeReleasedRevisionId: revStatus === "RELEASED" ? "rev-ws-1" : null,
    currentRevision: rev,
    activeReleasedRevision: revStatus === "RELEASED" ? rev : null,
    revisions: [{ ...rev, operations: undefined }],
    batches: [],
    committedBatchQuantity: "0",
    remainingUncommittedQuantity: revStatus === "RELEASED" ? "50" : null,
    auditEvents: [],
    createdById: "user-planner-1",
    updatedById: "user-planner-1",
    createdAt: "2026-12-09T02:00:00.000Z",
    updatedAt: "2026-12-09T03:00:00.000Z",
  };
}

describe("Full-Page Operation Workspace Routes & Navigation", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setAccessToken("test-planner-jwt");
    hoisted.navigate.mockReset();
    hoisted.routeParams = { planId: "plan-ws-1", revId: "rev-ws-1", operationId: "op-ws-1" };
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

  it("renders full-page New Operation workspace with breadcrumbs, stock fallback, and clean Cancel navigation", async () => {
    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.includes("/machine-filter-sets")) {
        return Promise.resolve(jsonResponse({ success: true, data: [] }));
      }
      if (url.includes("/eligible-machines") && method === "POST") {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              workpieceEnvelopeMm: null,
              items: [],
              pagination: { page: 1, limit: 10, totalItems: 0, totalPages: 1 },
              appliedFilterSetId: null,
              filterWarnings: [],
            },
          }),
        );
      }
      const plan = makePlan("DRAFT");
      if (url.endsWith("/production-plans/plan-ws-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan }));
      }
      if (url.endsWith("/revisions/rev-ws-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });

    renderWorkspace("create");

    await waitFor(() => {
      expect(screen.getByLabelText(/Operation Name \*/i)).toBeInTheDocument();
    });
    expect(screen.getByText("Add Production Operation")).toBeInTheDocument();
    expect(screen.getByText("Production Planning")).toBeInTheDocument();
    expect(screen.getByText("PLN-2026-0901")).toBeInTheDocument();
    expect(screen.getByText("Rev v1")).toBeInTheDocument();
    expect(screen.getByText(/220\.00 × 140\.00 × 60\.00 mm/)).toBeInTheDocument();

    // Clean Cancel (no unsaved edits) returns directly without confirmation modal
    fireEvent.click(screen.getByRole("button", { name: /^Cancel$/i }));
    expect(screen.queryByText(/Discard unsaved operation changes/i)).not.toBeInTheDocument();
    expect(hoisted.navigate).toHaveBeenCalledWith({
      to: "/planning/$planId",
      params: { planId: "plan-ws-1" },
    });
  });

  it("loads Edit Operation workspace and protects against accidental loss of unsaved changes", async () => {
    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.includes("/machine-filter-sets")) {
        return Promise.resolve(jsonResponse({ success: true, data: [] }));
      }
      if (url.includes("/eligible-machines") && method === "POST") {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              workpieceEnvelopeMm: null,
              items: [],
              pagination: { page: 1, limit: 10, totalItems: 0, totalPages: 1 },
              appliedFilterSetId: null,
              filterWarnings: [],
            },
          }),
        );
      }
      const plan = makePlan("DRAFT");
      if (url.endsWith("/production-plans/plan-ws-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan }));
      }
      if (url.endsWith("/revisions/rev-ws-1")) {
        return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });

    renderWorkspace("edit");

    await waitFor(() => {
      expect(screen.getByDisplayValue("CNC Contour Finish")).toBeInTheDocument();
      expect(screen.getByDisplayValue("O4102")).toBeInTheDocument();
    });
    expect(screen.getByText("Edit Production Operation")).toBeInTheDocument();

    // Modify field -> dirty indicator appears
    fireEvent.change(screen.getByLabelText(/Operation Name \*/i), {
      target: { value: "Modified Operation Name" },
    });
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();

    // Clicking Back to Plan while dirty prompts confirmation dialog
    fireEvent.click(screen.getByRole("button", { name: /Back to Plan/i }));
    await waitFor(() => {
      expect(screen.getByText("Discard unsaved operation changes?")).toBeInTheDocument();
    });
    expect(hoisted.navigate).not.toHaveBeenCalled();

    // Keep Editing closes dialog and keeps edits
    fireEvent.click(screen.getByRole("button", { name: /Keep Editing/i }));
    await waitFor(() => {
      expect(screen.queryByText("Discard unsaved operation changes?")).not.toBeInTheDocument();
    });
    expect(screen.getByDisplayValue("Modified Operation Name")).toBeInTheDocument();

    // Cancel -> Discard & Return to Plan navigates back without saving
    fireEvent.click(screen.getByRole("button", { name: /^Cancel$/i }));
    fireEvent.click(screen.getByRole("button", { name: /Discard & Return to Plan/i }));
    expect(hoisted.navigate).toHaveBeenCalledWith({
      to: "/planning/$planId",
      params: { planId: "plan-ws-1" },
    });
  });

  it("blocks non-DRAFT revisions and enforces Planner-only write access", async () => {
    for (const status of ["RELEASED", "SUPERSEDED", "CANCELLED"] as const) {
      globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
        const url = String(input);
        const plan = makePlan(status);
        if (url.endsWith("/production-plans/plan-ws-1")) {
          return Promise.resolve(jsonResponse({ success: true, data: plan }));
        }
        if (url.endsWith("/revisions/rev-ws-1")) {
          return Promise.resolve(jsonResponse({ success: true, data: plan.currentRevision }));
        }
        return Promise.resolve(jsonResponse({ success: true, data: null }));
      });

      const view = renderWorkspace("edit");
      await waitFor(() => {
        expect(screen.getByText("Revision Is Immutable")).toBeInTheDocument();
      });
      expect(screen.queryByRole("button", { name: /Save Operation/i })).not.toBeInTheDocument();
      view.unmount();
    }

    // Owner/Admin remain read-only
    hoisted.erpState = {
      ...hoisted.erpState,
      role: "owner",
      authUser: { ...hoisted.erpState.authUser, roleId: 1, permissions: ["production_plan:read"] },
    };
    const ownerView = renderWorkspace("create");
    expect(screen.getByText("Unauthorized access")).toBeInTheDocument();
    ownerView.unmount();

    // Shop Floor IC, QC, and Dispatch remain blocked
    for (const deniedRole of ["shopfloor", "qc", "dispatch"] as const) {
      hoisted.erpState = {
        ...hoisted.erpState,
        role: deniedRole,
        authUser: { ...hoisted.erpState.authUser, roleId: 4, permissions: ["production_plan:read"] },
      };
      const deniedView = renderWorkspace("create");
      expect(screen.getByText("Unauthorized access")).toBeInTheDocument();
      deniedView.unmount();
    }
  });
});
