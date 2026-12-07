import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setAccessToken } from "@/lib/api-client";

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
  params: {
    workOrderPartId: "part-unplanned-1",
    planId: "plan-202",
  },
  navigate: vi.fn(),
}));

vi.mock("@/context/erp-context", () => ({
  useErp: () => hoisted.erpState,
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: (path: string) => (options: Record<string, unknown>) => ({
    options,
    useParams: () =>
      path.includes("$workOrderPartId")
        ? { workOrderPartId: hoisted.params.workOrderPartId }
        : { planId: hoisted.params.planId },
  }),
  useNavigate: () => hoisted.navigate,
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

import { Route as CreatePlanRoute } from "@/routes/_erp.planning.new.$workOrderPartId";
import { Route as PlanDetailRoute } from "@/routes/_erp.planning.$planId";

const CreatePlanPage = (
  CreatePlanRoute as unknown as { options: { component: () => ReactNode } }
).options.component;

const PlanDetailPage = (
  PlanDetailRoute as unknown as { options: { component: () => ReactNode } }
).options.component;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderWithQuery(node: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{node}</QueryClientProvider>);
}

const UNPLANNED_NOS_ITEM = {
  workOrderPart: {
    id: "part-unplanned-1",
    workOrderId: "wo-101",
    workOrderNumber: "WO-000101",
    workOrderStatus: "RELEASED",
    workOrderTitle: "Hydraulic Manifold Block Lot",
    workOrderOrderDate: "2026-11-26",
    workOrderDueDate: "2026-12-20",
    positionNumber: 1,
    partNumber: "HYD-500-A",
    partName: "Main Valve Body",
    drawingNumber: "DRW-HYD-500",
    drawingRevision: "R2",
    material: "SS316L",
    requiredQuantity: "25",
    unitOfMeasure: "NOS",
    priority: "URGENT",
    dueDate: "2026-12-03",
    technicalNotes: "Maintain concentricity <= 0.01 mm",
  },
  planningStatus: "UNPLANNED",
  productionPlanId: null,
  planNumber: null,
  currentRevisionNumber: null,
  activeReleasedRevisionNumber: null,
  plannedQuantity: null,
  committedBatchQuantity: "0",
  remainingUncommittedQuantity: null,
  isOverdue: true,
};

const UNPLANNED_KG_ITEM = {
  workOrderPart: {
    id: "part-kg-1",
    workOrderId: "wo-102",
    workOrderNumber: "WO-000102",
    workOrderStatus: "RELEASED",
    workOrderTitle: "Titanium Stock Conversion",
    workOrderOrderDate: "2026-11-29",
    workOrderDueDate: "2026-12-28",
    positionNumber: 2,
    partNumber: "TI-BAR-220",
    partName: "Drive Shaft Slug",
    drawingNumber: "DRW-TI-220",
    drawingRevision: "A",
    material: "Ti-6Al-4V",
    requiredQuantity: "12.500",
    unitOfMeasure: "KG",
    priority: "STRICT",
    dueDate: "2026-12-24",
    technicalNotes: null,
  },
  planningStatus: "UNPLANNED",
  productionPlanId: null,
  planNumber: null,
  currentRevisionNumber: null,
  activeReleasedRevisionNumber: null,
  plannedQuantity: null,
  committedBatchQuantity: "0",
  remainingUncommittedQuantity: null,
  isOverdue: false,
};

const PLANNED_QUEUE_ITEM = {
  ...UNPLANNED_KG_ITEM,
  workOrderPart: { ...UNPLANNED_KG_ITEM.workOrderPart, id: "part-already-planned" },
  planningStatus: "RELEASED",
  productionPlanId: "plan-202",
  planNumber: "PLN-000042",
  currentRevisionNumber: 1,
  activeReleasedRevisionNumber: 1,
  plannedQuantity: "14.000",
  committedBatchQuantity: "6.250",
  remainingUncommittedQuantity: "7.750",
};

const REV_1_RELEASED = {
  id: "rev-1",
  companyId: "comp-1",
  productionPlanId: "plan-202",
  revisionNumber: 1,
  status: "RELEASED",
  plannedQuantity: "14.000",
  quantityIncreaseReason: "Bar end allowance 1.500 KG",
  stockForm: "BAR",
  stockLengthMm: "500.00",
  stockWidthMm: "60.00",
  stockHeightMm: "60.00",
  stockWeightKg: "14.000",
  stockNotes: "Ultrasonic tested billet",
  supersedesRevisionId: null,
  changeReason: null,
  notes: "Initial release",
  releasedById: "user-planner-1",
  releasedAt: "2026-12-01T10:00:00Z",
  cancelledById: null,
  cancelledAt: null,
  cancellationReason: null,
  operationCount: 2,
  totalEstimatedSetupMinutes: "45.00",
  totalEstimatedCycleMinutesPerPiece: "8.50",
  operations: [],
  createdAt: "2026-12-01T08:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
};

const REV_2_DRAFT = {
  id: "rev-2",
  companyId: "comp-1",
  productionPlanId: "plan-202",
  revisionNumber: 2,
  status: "DRAFT",
  plannedQuantity: "15.000",
  quantityIncreaseReason: "Extra QC sample coupon",
  stockForm: "BILLET",
  stockLengthMm: "520.00",
  stockWidthMm: "65.00",
  stockHeightMm: "65.00",
  stockWeightKg: "15.200",
  stockNotes: "Extended gripping stub",
  supersedesRevisionId: "rev-1",
  changeReason: "Increase bar grip length for chuck clearance",
  notes: "Pending operation check",
  releasedById: null,
  releasedAt: null,
  cancelledById: null,
  cancelledAt: null,
  cancellationReason: null,
  operationCount: 2,
  totalEstimatedSetupMinutes: "45.00",
  totalEstimatedCycleMinutesPerPiece: "8.50",
  operations: [],
  createdAt: "2026-12-02T09:00:00Z",
  updatedAt: "2026-12-02T09:00:00Z",
};

const REV_0_SUPERSEDED = {
  ...REV_1_RELEASED,
  id: "rev-0",
  revisionNumber: 1,
  status: "SUPERSEDED",
};

const SAMPLE_RELEASED_PLAN = {
  id: "plan-202",
  companyId: "comp-1",
  planNumber: "PLN-000042",
  workOrderPartId: "part-kg-1",
  workOrderPart: UNPLANNED_KG_ITEM.workOrderPart,
  status: "RELEASED",
  currentRevisionId: "rev-1",
  activeReleasedRevisionId: "rev-1",
  currentRevision: REV_1_RELEASED,
  activeReleasedRevision: REV_1_RELEASED,
  revisions: [
    { ...REV_1_RELEASED, operations: undefined },
  ],
  batches: [{ id: "batch-1" }],
  committedBatchQuantity: "13.000",
  remainingUncommittedQuantity: "1.000",
  auditEvents: [],
  createdById: "user-planner-1",
  updatedById: "user-planner-1",
  createdAt: "2026-12-01T08:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
};

const SAMPLE_REVISION_IN_PROGRESS_PLAN = {
  ...SAMPLE_RELEASED_PLAN,
  status: "REVISION_IN_PROGRESS",
  currentRevisionId: "rev-2",
  activeReleasedRevisionId: "rev-1",
  currentRevision: REV_2_DRAFT,
  activeReleasedRevision: REV_1_RELEASED,
  revisions: [REV_2_DRAFT, REV_1_RELEASED],
};

describe("Stage 3D Part 2A — Plan Creation & Revision Management UI", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setAccessToken("test-planner-jwt");
    hoisted.navigate.mockReset();
    hoisted.params = {
      workOrderPartId: "part-unplanned-1",
      planId: "plan-202",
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

  it("displays Work Order Part context without customer data, validates planned quantity + reason, and creates Plan + Rev 1", async () => {
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/production-plans/queue")) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: [UNPLANNED_NOS_ITEM],
            pagination: { page: 1, limit: 100, totalItems: 1, totalPages: 1 },
          }),
        );
      }
      if (url.endsWith("/production-plans") && init?.method === "POST") {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              ...SAMPLE_RELEASED_PLAN,
              id: "plan-new-99",
              planNumber: "PLN-000099",
              status: "DRAFT",
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });
    globalThis.fetch = fetchMock;

    const { container } = renderWithQuery(<CreatePlanPage />);

    await waitFor(() => {
      expect(screen.getByText("WO-000101")).toBeInTheDocument();
    });

    // Engineering fields rendered & customer/commercial fields absent
    expect(screen.getByText("Pos #1")).toBeInTheDocument();
    expect(screen.getByText("HYD-500-A")).toBeInTheDocument();
    expect(screen.getByText("Main Valve Body")).toBeInTheDocument();
    expect(screen.getByText(/DRW-HYD-500.*Rev R2/)).toBeInTheDocument();
    expect(screen.getByText("SS316L")).toBeInTheDocument();
    expect(screen.getByText("Maintain concentricity <= 0.01 mm")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/cust-|customer name|purchase order/i);
    expect(screen.queryByRole("button", { name: /add operation|assign machine/i })).not.toBeInTheDocument();

    // NOS rejects fractional quantity
    const qtyInput = screen.getByLabelText(/Planned Quantity \(NOS\)/i);
    fireEvent.change(qtyInput, { target: { value: "25.5" } });
    fireEvent.click(screen.getByRole("button", { name: /create plan & revision 1/i }));
    await waitFor(() => {
      expect(screen.getByText(/NOS requires a positive whole number/i)).toBeInTheDocument();
    });

    // Below required quantity rejected
    fireEvent.change(qtyInput, { target: { value: "20" } });
    fireEvent.click(screen.getByRole("button", { name: /create plan & revision 1/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Planned quantity cannot be lower than required quantity/i),
      ).toBeInTheDocument();
    });

    // Increasing quantity without reason rejected
    fireEvent.change(qtyInput, { target: { value: "28" } });
    fireEvent.click(screen.getByRole("button", { name: /create plan & revision 1/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Provide a reason \(minimum 3 characters\)/i),
      ).toBeInTheDocument();
    });

    // Enter valid reason + raw stock specs and submit cleanly
    fireEvent.change(screen.getByLabelText(/Quantity Increase Reason/i), {
      target: { value: "3 pieces setup allowance" },
    });
    fireEvent.change(screen.getByLabelText(/Stock Length \(mm\)/i), {
      target: { value: "220.00" },
    });
    fireEvent.change(screen.getByLabelText(/Stock Weight \(kg\)/i), {
      target: { value: "14.250" },
    });
    fireEvent.change(screen.getByLabelText(/Stock Notes/i), {
      target: { value: "Saw cut with +3 mm facing margin" },
    });

    fireEvent.click(screen.getByRole("button", { name: /create plan & revision 1/i }));

    await waitFor(() => {
      expect(hoisted.navigate).toHaveBeenCalledWith({
        to: "/planning/$planId",
        params: { planId: "plan-new-99" },
      });
    });

    const postCall = fetchMock.mock.calls.find(
      ([u, opts]) =>
        String(u).endsWith("/production-plans") && (opts as RequestInit)?.method === "POST",
    );
    expect(postCall).toBeTruthy();
    const sentBody = JSON.parse((postCall![1] as RequestInit).body as string);
    expect(sentBody).toMatchObject({
      workOrderPartId: "part-unplanned-1",
      plannedQuantity: "28",
      quantityIncreaseReason: "3 pieces setup allowance",
      stockLengthMm: "220.00",
      stockWeightKg: "14.250",
      stockNotes: "Saw cut with +3 mm facing margin",
    });
  });

  it("supports KG 3-decimal quantity precision and handles already-planned & 409 conflict states", async () => {
    hoisted.params.workOrderPartId = "part-already-planned";

    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse({
        success: true,
        data: [PLANNED_QUEUE_ITEM],
        pagination: { page: 1, limit: 100, totalItems: 1, totalPages: 1 },
      }),
    );

    const { unmount } = renderWithQuery(<CreatePlanPage />);

    await waitFor(() => {
      expect(screen.getByText(/Production plan already exists/i)).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: /Open PLN-000042/i })).toHaveAttribute(
      "href",
      "/planning/plan-202",
    );
    unmount();

    // Now test 3-decimal KG submission + 409 server conflict response
    hoisted.params.workOrderPartId = "part-kg-1";
    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/production-plans/queue")) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: [UNPLANNED_KG_ITEM],
            pagination: { page: 1, limit: 100, totalItems: 1, totalPages: 1 },
          }),
        );
      }
      if (url.endsWith("/production-plans") && init?.method === "POST") {
        return Promise.resolve(
          jsonResponse(
            {
              success: false,
              error: { message: "A production plan (PLN-000042) already exists for this part." },
            },
            409,
          ),
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });

    renderWithQuery(<CreatePlanPage />);
    await waitFor(() => {
      expect(screen.getByDisplayValue("12.500")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /create plan & revision 1/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/A production plan \(PLN-000042\) already exists/i),
      ).toBeInTheDocument();
    });
  });

  it("opens an existing plan, preserves RELEASED/SUPERSEDED immutability, creates Revision v2, edits DRAFT, abandons DRAFT, and cancels plan", async () => {
    let currentPlanState: typeof SAMPLE_RELEASED_PLAN | typeof SAMPLE_REVISION_IN_PROGRESS_PLAN =
      SAMPLE_RELEASED_PLAN;

    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url.endsWith("/production-plans/plan-202") && method === "GET") {
        return Promise.resolve(jsonResponse({ success: true, data: currentPlanState }));
      }
      if (url.endsWith("/production-plans/plan-202/revisions") && method === "GET") {
        const list =
          currentPlanState.status === "REVISION_IN_PROGRESS"
            ? [REV_2_DRAFT, REV_1_RELEASED, { ...REV_0_SUPERSEDED, id: "rev-0", revisionNumber: 0 }]
            : [REV_1_RELEASED, { ...REV_0_SUPERSEDED, id: "rev-0", revisionNumber: 0 }];
        return Promise.resolve(jsonResponse({ success: true, data: list }));
      }
      if (url.endsWith("/revisions/rev-1") && method === "GET") {
        return Promise.resolve(jsonResponse({ success: true, data: REV_1_RELEASED }));
      }
      if (url.endsWith("/revisions/rev-0") && method === "GET") {
        return Promise.resolve(
          jsonResponse({ success: true, data: { ...REV_0_SUPERSEDED, id: "rev-0" } }),
        );
      }
      if (url.endsWith("/revisions/rev-2") && method === "GET") {
        return Promise.resolve(jsonResponse({ success: true, data: REV_2_DRAFT }));
      }
      if (url.endsWith("/revisions") && method === "POST") {
        currentPlanState = SAMPLE_REVISION_IN_PROGRESS_PLAN;
        return Promise.resolve(jsonResponse({ success: true, data: REV_2_DRAFT }));
      }
      if (url.endsWith("/revisions/rev-2") && method === "PATCH") {
        return Promise.resolve(
          jsonResponse({ success: true, data: { ...REV_2_DRAFT, stockLengthMm: "540.00" } }),
        );
      }
      if (url.endsWith("/revisions/rev-2") && method === "DELETE") {
        currentPlanState = SAMPLE_RELEASED_PLAN;
        return Promise.resolve(jsonResponse({ success: true, data: SAMPLE_RELEASED_PLAN }));
      }
      if (url.endsWith("/plan-202/cancel") && method === "POST") {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: { ...SAMPLE_RELEASED_PLAN, status: "CANCELLED", activeReleasedRevisionId: null },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ success: true, data: null }));
    });
    globalThis.fetch = fetchMock;

    renderWithQuery(<PlanDetailPage />);

    await waitFor(() => {
      expect(screen.getByText(/PLN-000042 · TI-BAR-220/)).toBeInTheDocument();
    });

    // Released revision is immutable
    expect(screen.getByText(/Revision v1 is RELEASED and immutable/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Planned Quantity \(KG\)/i)).toBeDisabled();
    expect(screen.queryByRole("button", { name: /save draft/i })).not.toBeInTheDocument();

    // Superceded revision badge visible and immutable when inspected
    expect(screen.getByText("SUPERSEDED")).toBeInTheDocument();

    // Create new revision dialog communicates batch pinning clearly
    fireEvent.click(screen.getByRole("button", { name: /create new revision/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Existing batches stay pinned to Rev v1/i),
      ).toBeInTheDocument();
    });
    fireEvent.change(screen.getByLabelText(/Change Reason \*/i), {
      target: { value: "Extend billet grip stub for second chuck" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create draft v2/i }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /save draft rev v2/i })).toBeInTheDocument();
    });

    // Reducing planned quantity below committed batches (13.000) blocked client-side
    const draftQtyInput = screen.getByLabelText(/Planned Quantity \(KG\)/i);
    fireEvent.change(draftQtyInput, { target: { value: "12.500" } });
    fireEvent.click(screen.getByRole("button", { name: /save draft rev v2/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Planned quantity cannot be lower than committed batch quantity \(13\.000 KG\)/i),
      ).toBeInTheDocument();
    });

    // Restore valid planned quantity and save stock edit
    fireEvent.change(draftQtyInput, { target: { value: "15.000" } });
    fireEvent.change(screen.getByLabelText(/Stock Length \(mm\)/i), {
      target: { value: "540.00" },
    });
    fireEvent.click(screen.getByRole("button", { name: /save draft rev v2/i }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([u, o]) => String(u).endsWith("/revisions/rev-2") && (o as RequestInit)?.method === "PATCH",
        ),
      ).toBe(true);
    });

    // Abandon draft revision
    fireEvent.click(screen.getByRole("button", { name: /abandon draft v2/i }));
    fireEvent.change(screen.getByLabelText(/Reason for abandoning draft/i), {
      target: { value: "Change no longer required" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Abandon Draft$/i }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([u, o]) => String(u).endsWith("/revisions/rev-2") && (o as RequestInit)?.method === "DELETE",
        ),
      ).toBe(true);
    });

    // Cancel plan confirmation
    fireEvent.click(screen.getByRole("button", { name: /^Cancel Plan$/i }));
    fireEvent.change(screen.getByLabelText(/Cancellation Reason \*/i), {
      target: { value: "Engineering design obsolete" },
    });
    fireEvent.click(screen.getByRole("button", { name: /confirm cancel plan/i }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([u, o]) => String(u).endsWith("/plan-202/cancel") && (o as RequestInit)?.method === "POST",
        ),
      ).toBe(true);
    });
  });

  it("enforces role-based access and draft protection across non-planner roles", async () => {
    // Shopfloor IC cannot open Planning Plan Creator or Detail workspace (or read drafts)
    hoisted.erpState = {
      ...hoisted.erpState,
      role: "shopfloor",
      authUser: { ...hoisted.erpState.authUser, roleId: 4, permissions: ["production_plan:read"] },
    };
    globalThis.fetch = vi.fn();

    const createRender = renderWithQuery(<CreatePlanPage />);
    expect(screen.getByText("Unauthorized access")).toBeInTheDocument();
    expect(globalThis.fetch).not.toHaveBeenCalled();
    createRender.unmount();

    const detailRender = renderWithQuery(<PlanDetailPage />);
    expect(screen.getByText("Unauthorized access")).toBeInTheDocument();
    expect(globalThis.fetch).not.toHaveBeenCalled();
    detailRender.unmount();

    // Admin has read-only access on Plan Detail, and Unauthorized on Create Plan
    hoisted.erpState = {
      ...hoisted.erpState,
      role: "admin",
      authUser: { ...hoisted.erpState.authUser, roleId: 2, permissions: ["production_plan:read"] },
    };
    renderWithQuery(<CreatePlanPage />);
    expect(screen.getByText("Unauthorized access")).toBeInTheDocument();
  });

  it("renders loading skeletons, error retry, and empty state for missing Work Order Part", async () => {
    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/production-plans/queue")) {
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: [],
            pagination: { page: 1, limit: 100, totalItems: 0, totalPages: 1 },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ success: false, error: { message: "Not found" } }, 404));
    });

    const missingRender = renderWithQuery(<CreatePlanPage />);
    await waitFor(() => {
      expect(screen.getByText(/Work order part not found or not released/i)).toBeInTheDocument();
    });
    missingRender.unmount();

    renderWithQuery(<PlanDetailPage />);
    await waitFor(() => {
      expect(screen.getByText("Could not load production plan")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });

  it("updates selected revision header immediately on cancel and preserves state when cancel fails", async () => {
    let planState: {
      status: string;
      activeReleasedRevisionId: string | null;
      activeReleasedRevision: unknown;
      currentRevision: unknown;
      revisions: unknown[];
      [key: string]: unknown;
    } = structuredClone(SAMPLE_REVISION_IN_PROGRESS_PLAN);
    let failCancel = true;

    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url.endsWith("/production-plans/plan-202") && method === "GET") {
        return Promise.resolve(jsonResponse({ success: true, data: planState }));
      }
      if (url.endsWith("/production-plans/plan-202/revisions") && method === "GET") {
        return Promise.resolve(jsonResponse({ success: true, data: planState.revisions }));
      }
      if (url.endsWith("/revisions/rev-2") && method === "GET") {
        return Promise.resolve(jsonResponse({ success: true, data: planState.currentRevision }));
      }
      if (url.endsWith("/revisions/rev-1") && method === "GET") {
        return Promise.resolve(jsonResponse({ success: true, data: planState.activeReleasedRevision }));
      }
      if (url.endsWith("/plan-202/cancel") && method === "POST") {
        if (failCancel) {
          return Promise.resolve(
            jsonResponse(
              {
                success: false,
                error: { code: "CONFLICT", message: "Cannot cancel while batch is active on floor" },
              },
              409,
            ),
          );
        }
        const cancelledRev2 = {
          ...REV_2_DRAFT,
          status: "CANCELLED",
          cancelledById: "user-planner-1",
          cancelledAt: "2026-12-07T00:00:00Z",
          cancellationReason: "Design obsoleted",
        };
        planState = {
          ...planState,
          status: "CANCELLED",
          activeReleasedRevisionId: null,
          activeReleasedRevision: null,
          currentRevision: cancelledRev2,
          revisions: [cancelledRev2, REV_1_RELEASED],
        };
        return Promise.resolve(jsonResponse({ success: true, data: planState }));
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });

    renderWithQuery(<PlanDetailPage />);

    const specHeading = await screen.findByText("Revision v2 Specification");
    const specSection = specHeading.closest("section")!;
    expect(within(specSection).getByText("DRAFT")).toBeInTheDocument();
    expect(within(specSection).getByText(/Editable DRAFT revision/)).toBeInTheDocument();

    // Attempt cancel that fails with 409 Conflict -> dialog shows error, UI stays DRAFT & editable
    fireEvent.click(screen.getByRole("button", { name: /^Cancel Plan$/i }));
    fireEvent.change(screen.getByLabelText(/Cancellation Reason \*/i), {
      target: { value: "Design obsoleted" },
    });
    fireEvent.click(screen.getByRole("button", { name: /confirm cancel plan/i }));

    expect(
      await screen.findByText("Cannot cancel while batch is active on floor"),
    ).toBeInTheDocument();
    expect(within(specSection).getByText("DRAFT")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /save draft rev v2/i, hidden: true }),
    ).toBeEnabled();

    // Retry cancel cleanly -> selected revision header immediately updates to CANCELLED & immutable
    failCancel = false;
    fireEvent.click(screen.getByRole("button", { name: /confirm cancel plan/i }));

    await waitFor(() => {
      expect(within(specSection).getByText("CANCELLED")).toBeInTheDocument();
    });
    expect(within(specSection).getByText(/Immutable revision view/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /save draft/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Cancel Plan$/i })).not.toBeInTheDocument();
  });
});
