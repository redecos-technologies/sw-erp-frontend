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
      permissions: [
        "production_plan:read",
        "work_order:plan",
        "production_batch:read",
        "production_batch:create",
      ],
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
    useParams: () => ({ planId: "plan-batch-1" }),
  }),
  useNavigate: () => vi.fn(),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));

import { Route as PlanDetailRoute } from "@/routes/_erp.planning.$planId";
import type {
  OperationToolRequirementDto,
  PlanBatchListResult,
  PlanRevisionDetailDto,
  PlanRevisionSummaryDto,
  ProductionBatchDto,
  ProductionOperationDto,
  ProductionPlanDetailDto,
} from "@/types/production-plans";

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

const BASE_TOOL_REQ: OperationToolRequirementDto = {
  id: "req-b-1",
  companyId: "comp-1",
  productionOperationId: "op-b-1",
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
  createdAt: "2026-12-01T09:00:00Z",
  updatedAt: "2026-12-01T09:00:00Z",
};

const BASE_OP: ProductionOperationDto = {
  id: "op-b-1",
  companyId: "comp-1",
  planRevisionId: "rev-1",
  sequenceOrder: 1,
  operationNumber: "OP-010",
  operationName: "Turn OD & Face",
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
  estimatedCycleMinutesPerPiece: "6.00",
  cncProgramNumber: null,
  cncProgramRevision: null,
  cncProgramReference: null,
  status: "RELEASED",
  toolRequirements: [BASE_TOOL_REQ],
  attachments: [],
  createdAt: "2026-12-01T09:00:00Z",
  updatedAt: "2026-12-01T09:00:00Z",
};

function makeRev(overrides: Partial<PlanRevisionDetailDto> = {}): PlanRevisionDetailDto {
  return {
    id: "rev-1",
    companyId: "comp-1",
    productionPlanId: "plan-batch-1",
    revisionNumber: 1,
    status: "RELEASED",
    plannedQuantity: "100",
    quantityIncreaseReason: null,
    stockForm: "BAR",
    stockLengthMm: "150.00",
    stockWidthMm: null,
    stockHeightMm: null,
    stockWeightKg: "4.500",
    stockNotes: null,
    supersedesRevisionId: null,
    changeReason: null,
    notes: "Released baseline",
    releasedById: "user-planner-1",
    releasedAt: "2026-12-01T10:00:00Z",
    cancelledById: null,
    cancelledAt: null,
    cancellationReason: null,
    operationCount: 1,
    totalEstimatedSetupMinutes: "15.00",
    totalEstimatedCycleMinutesPerPiece: "6.00",
    operations: [BASE_OP],
    createdAt: "2026-12-01T08:00:00Z",
    updatedAt: "2026-12-01T10:00:00Z",
    ...overrides,
  };
}

function toRevSummary(rev: PlanRevisionDetailDto): PlanRevisionSummaryDto {
  const { operations: _ops, ...summary } = rev;
  return summary;
}

function makeBatch(overrides: Partial<ProductionBatchDto> = {}): ProductionBatchDto {
  return {
    id: "batch-1",
    companyId: "comp-1",
    batchNumber: "BN-000101",
    workOrderPartId: "part-batch-1",
    productionPlanId: "plan-batch-1",
    planRevisionId: "rev-1",
    planRevisionNumber: 1,
    parentBatchId: null,
    batchQuantity: "40",
    goodQuantity: "0",
    rejectedQuantity: "0",
    reworkQuantity: "0",
    scrapQuantity: "0",
    batchType: "STANDARD",
    status: "PLANNED",
    notes: null,
    createdById: "user-planner-1",
    updatedById: "user-planner-1",
    createdAt: "2026-12-06T09:00:00Z",
    updatedAt: "2026-12-06T09:00:00Z",
    ...overrides,
  };
}

function makePlanDetail(overrides: Partial<ProductionPlanDetailDto> = {}): ProductionPlanDetailDto {
  const rev1 = makeRev();
  const base: ProductionPlanDetailDto = {
    id: "plan-batch-1",
    companyId: "comp-1",
    planNumber: "PLN-001010",
    workOrderPartId: "part-batch-1",
    workOrderPart: {
      id: "part-batch-1",
      workOrderId: "wo-1010",
      workOrderNumber: "WO-001010",
      workOrderStatus: "RELEASED",
      workOrderTitle: "Flange Shaft Assembly",
      workOrderOrderDate: "2026-11-30",
      workOrderDueDate: "2026-12-30",
      positionNumber: 2,
      partNumber: "FLG-204",
      partName: "Drive Flange",
      drawingNumber: "DRW-FLG-204",
      drawingRevision: "R2",
      material: "SS316L",
      requiredQuantity: "100",
      unitOfMeasure: "NOS",
      priority: "URGENT",
      dueDate: "2026-12-28",
      technicalNotes: null,
    },
    status: "RELEASED",
    currentRevisionId: "rev-1",
    activeReleasedRevisionId: "rev-1",
    currentRevision: rev1,
    activeReleasedRevision: rev1,
    revisions: [toRevSummary(rev1)],
    batches: [],
    committedBatchQuantity: "0",
    remainingUncommittedQuantity: "100",
    auditEvents: [],
    createdById: "user-planner-1",
    updatedById: "user-planner-1",
    createdAt: "2026-12-01T08:00:00Z",
    updatedAt: "2026-12-01T10:00:00Z",
  };
  return { ...base, ...overrides };
}

function createApiRouter(options: {
  initialPlan: ProductionPlanDetailDto;
  initialBatches?: ProductionBatchDto[];
  conflictOnPostCount?: number;
}) {
  const planState = structuredClone(options.initialPlan);
  const batchesState: ProductionBatchDto[] = structuredClone(options.initialBatches ?? []);
  const postRequests: Array<{ batchQuantity: string; notes: string | null }> = [];
  const requestedUrls: string[] = [];
  let postAttempt = 0;
  let seqSeed = batchesState.length + 100;

  const computeTotals = () => {
    const scale = 1000n;
    const toScaled = (v: string) => {
      const [intPart = "0", decPart = ""] = v.trim().split(".");
      const padded = (decPart + "000").slice(0, 3);
      return BigInt(intPart) * scale + BigInt(padded);
    };
    const fromScaled = (s: bigint) => {
      if (s % scale === 0n) return (s / scale).toString();
      const intPart = s / scale;
      const frac = (s % scale).toString().padStart(3, "0");
      return `${intPart}.${frac}`;
    };
    const plannedRaw = planState.activeReleasedRevision?.plannedQuantity ?? null;
    const committedScaled = batchesState.reduce((acc, b) => acc + toScaled(b.batchQuantity), 0n);
    const committedStr = fromScaled(committedScaled);
    const remainingStr =
      plannedRaw !== null ? fromScaled(toScaled(plannedRaw) - committedScaled) : null;
    planState.committedBatchQuantity = committedStr;
    planState.remainingUncommittedQuantity = remainingStr;
    planState.batches = batchesState;
    return { plannedRaw, committedStr, remainingStr };
  };

  computeTotals();

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.toString();
    const method = (init?.method ?? "GET").toUpperCase();
    requestedUrls.push(`${method} ${url}`);

    if (url.endsWith(`/api/v1/production-plans/${planState.id}`) && method === "GET") {
      return jsonResponse({ success: true, data: planState });
    }

    if (url.endsWith(`/api/v1/production-plans/${planState.id}/revisions`) && method === "GET") {
      return jsonResponse({ success: true, data: planState.revisions });
    }

    if (url.includes(`/api/v1/production-plans/${planState.id}/revisions/`) && method === "GET") {
      const revId = url.split("/revisions/")[1]!;
      const rev =
        planState.currentRevision?.id === revId
          ? planState.currentRevision
          : planState.activeReleasedRevision?.id === revId
            ? planState.activeReleasedRevision
            : planState.revisions.find((r) => r.id === revId) ?? planState.currentRevision;
      return jsonResponse({ success: true, data: rev });
    }

    if (url.endsWith(`/api/v1/production-plans/${planState.id}/batches`) && method === "GET") {
      const totals = computeTotals();
      const result: PlanBatchListResult = {
        planId: planState.id,
        planNumber: planState.planNumber,
        unitOfMeasure: planState.workOrderPart.unitOfMeasure,
        activeReleasedRevisionId: planState.activeReleasedRevisionId,
        plannedQuantity: totals.plannedRaw,
        committedBatchQuantity: totals.committedStr,
        remainingUncommittedQuantity: totals.remainingStr,
        items: batchesState,
      };
      return jsonResponse({ success: true, data: result });
    }

    if (url.endsWith(`/api/v1/production-plans/${planState.id}/batches`) && method === "POST") {
      postAttempt += 1;
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        batchQuantity: string;
        notes?: string | null;
      };
      postRequests.push({ batchQuantity: body.batchQuantity, notes: body.notes ?? null });

      if (options.conflictOnPostCount && postAttempt === options.conflictOnPostCount) {
        return jsonResponse(
          {
            success: false,
            error: {
              code: "CONFLICT",
              message: "Requested batch quantity exceeds remaining uncommitted planned quantity",
            },
          },
          409,
        );
      }

      seqSeed += 1;
      const activeRev = planState.activeReleasedRevision!;
      const created = makeBatch({
        id: `batch-created-${seqSeed}`,
        batchNumber: `BN-000${seqSeed}`,
        planRevisionId: activeRev.id,
        planRevisionNumber: activeRev.revisionNumber,
        batchQuantity: body.batchQuantity,
        notes: body.notes ?? null,
        batchType: "STANDARD",
        status: "PLANNED",
      });
      batchesState.push(created);
      const totals = computeTotals();

      return jsonResponse(
        {
          success: true,
          data: {
            batch: created,
            unitOfMeasure: planState.workOrderPart.unitOfMeasure,
            activeReleasedRevisionNumber: activeRev.revisionNumber,
            plannedQuantity: totals.plannedRaw!,
            committedBatchQuantity: totals.committedStr,
            remainingUncommittedQuantity: totals.remainingStr!,
          },
        },
        201,
      );
    }

    return jsonResponse({ success: true, data: {} });
  });

  return { fetchMock, postRequests, requestedUrls, batchesState, planState };
}

beforeEach(() => {
  setAccessToken("test-jwt-token");
  hoisted.erpState.isAuthenticated = true;
  hoisted.erpState.role = "planner";
  hoisted.erpState.authUser = {
    id: "user-planner-1",
    fullName: "Arun Planner",
    email: null,
    companyId: "comp-1",
    roleId: 3,
    permissions: [
      "production_plan:read",
      "work_order:plan",
      "production_batch:read",
      "production_batch:create",
    ],
    deviceId: "dev-1",
    sessionId: "sess-1",
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
  setAccessToken(null);
});

describe("Stage 3D Part 2F — Initial Production Batch Creation & Management UI", () => {
  it("shows released plan batch summary metadata and creates a single initial batch", async () => {
    const plan = makePlanDetail();
    const { fetchMock, postRequests } = createApiRouter({ initialPlan: plan });
    vi.stubGlobal("fetch", fetchMock);

    renderPlanDetailPage();

    const heading = await screen.findByText("Production Batches & Initial Split");
    const batchesSection = heading.closest("section")!;
    expect(within(batchesSection).getByText("WO-001010")).toBeInTheDocument();
    expect(within(batchesSection).getByText(/FLG-204 · Pos #2/)).toBeInTheDocument();
    expect(within(batchesSection).getAllByText("100 NOS").length).toBeGreaterThanOrEqual(2);
    expect(
      await within(batchesSection).findByText("No production batches created yet"),
    ).toBeInTheDocument();

    const qtyInput = screen.getByLabelText("Batch 1 Quantity (NOS)");
    const notesInput = screen.getByLabelText("Batch 1 Notes");
    fireEvent.change(qtyInput, { target: { value: "40" } });
    fireEvent.change(notesInput, { target: { value: "First lot for lathe 1" } });

    fireEvent.click(screen.getByRole("button", { name: "Create 1 Batch" }));

    await waitFor(() => {
      expect(postRequests).toEqual([
        { batchQuantity: "40", notes: "First lot for lathe 1" },
      ]);
    });

    expect(await screen.findByText("Created 1 Batch")).toBeInTheDocument();
    expect(screen.getAllByText("BN-000101").length).toBeGreaterThanOrEqual(1);
    expect(within(batchesSection).getAllByText("40 NOS").length).toBeGreaterThanOrEqual(2);
    expect(within(batchesSection).getByText("60 NOS")).toBeInTheDocument();
    expect(within(batchesSection).getByText("Active Release")).toBeInTheDocument();
  });

  it("creates a multi-batch split sequentially (40 + 35 + 25 = 100 NOS) and reconciles remaining to 0 NOS", async () => {
    const plan = makePlanDetail();
    const { fetchMock, postRequests } = createApiRouter({ initialPlan: plan });
    vi.stubGlobal("fetch", fetchMock);

    renderPlanDetailPage();
    await screen.findByLabelText("Batch 1 Quantity (NOS)");

    fireEvent.click(screen.getByRole("button", { name: "Add Batch Row" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Batch Row" }));

    fireEvent.change(screen.getByLabelText("Batch 1 Quantity (NOS)"), { target: { value: "40" } });
    fireEvent.change(screen.getByLabelText("Batch 2 Quantity (NOS)"), { target: { value: "35" } });
    fireEvent.change(screen.getByLabelText("Batch 3 Quantity (NOS)"), { target: { value: "25" } });

    expect(screen.getByText("Remaining After Split: 0 NOS")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Create 3 Batches" }));

    await waitFor(() => {
      expect(postRequests).toEqual([
        { batchQuantity: "40", notes: null },
        { batchQuantity: "35", notes: null },
        { batchQuantity: "25", notes: null },
      ]);
    });

    expect(await screen.findByText("Created 3 Batches")).toBeInTheDocument();
    const batchesSection = screen.getByText("Production Batches & Initial Split").closest("section")!;
    expect(within(batchesSection).getByText("0 NOS")).toBeInTheDocument();
    expect(within(batchesSection).getByText("3 Batches")).toBeInTheDocument();
  });

  it("allows partial split creation leaving accurate remaining uncommitted quantity", async () => {
    const plan = makePlanDetail();
    const { fetchMock, postRequests } = createApiRouter({ initialPlan: plan });
    vi.stubGlobal("fetch", fetchMock);

    renderPlanDetailPage();
    await screen.findByLabelText("Batch 1 Quantity (NOS)");

    fireEvent.click(screen.getByRole("button", { name: "Add Batch Row" }));
    fireEvent.change(screen.getByLabelText("Batch 1 Quantity (NOS)"), { target: { value: "30" } });
    fireEvent.change(screen.getByLabelText("Batch 2 Quantity (NOS)"), { target: { value: "20" } });

    expect(screen.getByText("Remaining After Split: 50 NOS")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create 2 Batches" }));

    await waitFor(() => {
      expect(postRequests).toHaveLength(2);
    });

    expect(await screen.findByText("Created 2 Batches")).toBeInTheDocument();
    expect(screen.getAllByText("50 NOS").length).toBeGreaterThanOrEqual(2);
  });

  it("enforces discrete UOM integer-only validation for NOS and 3-decimal precision for KG", async () => {
    const planNos = makePlanDetail();
    const routerNos = createApiRouter({ initialPlan: planNos });
    vi.stubGlobal("fetch", routerNos.fetchMock);

    const view = renderPlanDetailPage();
    const nosInput = await screen.findByLabelText("Batch 1 Quantity (NOS)");

    fireEvent.change(nosInput, { target: { value: "12.5" } });
    expect(
      screen.getByText("NOS requires a positive whole integer greater than zero."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create 1 Batch" }));
    expect(routerNos.postRequests).toHaveLength(0);

    view.unmount();

    const revKg = makeRev({ plannedQuantity: "12.500" });
    const planKg = makePlanDetail({
      currentRevision: revKg,
      activeReleasedRevision: revKg,
      revisions: [toRevSummary(revKg)],
      remainingUncommittedQuantity: "12.500",
      workOrderPart: {
        ...makePlanDetail().workOrderPart,
        requiredQuantity: "12.500",
        unitOfMeasure: "KG",
      },
    });
    const routerKg = createApiRouter({ initialPlan: planKg });
    vi.stubGlobal("fetch", routerKg.fetchMock);

    renderPlanDetailPage();
    const kgInput1 = await screen.findByLabelText("Batch 1 Quantity (KG)");

    fireEvent.change(kgInput1, { target: { value: "1.1234" } });
    expect(
      screen.getByText("KG must be greater than zero with at most 3 decimal places."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add Batch Row" }));
    fireEvent.change(kgInput1, { target: { value: "5.25" } });
    fireEvent.change(screen.getByLabelText("Batch 2 Quantity (KG)"), {
      target: { value: "7.25" },
    });

    expect(screen.getAllByText("12.500 KG").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Remaining After Split: 0.000 KG")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Create 2 Batches" }));

    await waitFor(() => {
      expect(routerKg.postRequests).toEqual([
        { batchQuantity: "5.250", notes: null },
        { batchQuantity: "7.250", notes: null },
      ]);
    });
  });

  it("rejects zero, negative, and over-remaining quantities without issuing POST /batches", async () => {
    const plan = makePlanDetail({ remainingUncommittedQuantity: "60" });
    const existing = [makeBatch({ batchQuantity: "40" })];
    const { fetchMock, postRequests } = createApiRouter({
      initialPlan: plan,
      initialBatches: existing,
    });
    vi.stubGlobal("fetch", fetchMock);

    renderPlanDetailPage();
    const input1 = await screen.findByLabelText("Batch 1 Quantity (NOS)");

    fireEvent.change(input1, { target: { value: "0" } });
    expect(
      screen.getByText("NOS requires a positive whole integer greater than zero."),
    ).toBeInTheDocument();

    fireEvent.change(input1, { target: { value: "-5" } });
    expect(
      screen.getByText("NOS requires a positive whole integer greater than zero."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add Batch Row" }));
    fireEvent.change(input1, { target: { value: "45" } });
    fireEvent.change(screen.getByLabelText("Batch 2 Quantity (NOS)"), { target: { value: "25" } });
    expect(screen.getByText("Exceeds limit by 10 NOS")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Create 2 Batches" }));
    expect(
      screen.getByText(/Split total \(70 NOS\) exceeds remaining uncommitted quantity \(60 NOS\)\./),
    ).toBeInTheDocument();
    expect(postRequests).toHaveLength(0);
  });

  it("disables initial batch creation on DRAFT, SUPERSEDED, and CANCELLED revisions and supports switching to Active Release", async () => {
    const rev1Active = makeRev({ id: "rev-1", revisionNumber: 1, status: "RELEASED" });
    const rev2Draft = makeRev({
      id: "rev-2-draft",
      revisionNumber: 2,
      status: "DRAFT",
      plannedQuantity: "110",
      supersedesRevisionId: "rev-1",
      changeReason: "Tighten finish allowance",
    });

    const revInProgressPlan = makePlanDetail({
      status: "REVISION_IN_PROGRESS",
      currentRevisionId: "rev-2-draft",
      activeReleasedRevisionId: "rev-1",
      currentRevision: rev2Draft,
      activeReleasedRevision: rev1Active,
      revisions: [toRevSummary(rev2Draft), toRevSummary(rev1Active)],
    });
    const { fetchMock } = createApiRouter({ initialPlan: revInProgressPlan });
    vi.stubGlobal("fetch", fetchMock);

    const view1 = renderPlanDetailPage();
    expect(await screen.findByText("Batch creation locked on Revision v2 (DRAFT)")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Create .* Batch/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Switch to Active Rev v1" }));
    expect(await screen.findByText("Define Initial Batch Split · Rev v1")).toBeInTheDocument();
    view1.unmount();

    const rev1Superseded = makeRev({ id: "rev-1", revisionNumber: 1, status: "SUPERSEDED" });
    const rev2Active = makeRev({
      id: "rev-2",
      revisionNumber: 2,
      status: "RELEASED",
      supersedesRevisionId: "rev-1",
    });
    const supersededViewPlan = makePlanDetail({
      status: "RELEASED",
      currentRevisionId: "rev-1",
      activeReleasedRevisionId: "rev-2",
      currentRevision: rev1Superseded,
      activeReleasedRevision: rev2Active,
      revisions: [toRevSummary(rev2Active), toRevSummary(rev1Superseded)],
    });
    vi.stubGlobal("fetch", createApiRouter({ initialPlan: supersededViewPlan }).fetchMock);

    const view2 = renderPlanDetailPage();
    expect(
      await screen.findByText("Batch creation locked on Revision v1 (SUPERSEDED)"),
    ).toBeInTheDocument();
    view2.unmount();

    const revCancelled = makeRev({ status: "CANCELLED" });
    const cancelledPlan = makePlanDetail({
      status: "CANCELLED",
      activeReleasedRevisionId: null,
      activeReleasedRevision: null,
      currentRevision: revCancelled,
      revisions: [toRevSummary(revCancelled)],
    });
    vi.stubGlobal("fetch", createApiRouter({ initialPlan: cancelledPlan }).fetchMock);

    renderPlanDetailPage();
    expect(
      await screen.findByText("Batch creation locked on Revision v1 (CANCELLED)"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Switch to Active Rev/ })).not.toBeInTheDocument();
  });

  it("handles mid-split 409 Conflict cleanly by keeping unsubmitted rows and showing created batches", async () => {
    const plan = makePlanDetail();
    const { fetchMock, postRequests } = createApiRouter({
      initialPlan: plan,
      conflictOnPostCount: 2,
    });
    vi.stubGlobal("fetch", fetchMock);

    renderPlanDetailPage();
    await screen.findByLabelText("Batch 1 Quantity (NOS)");

    fireEvent.click(screen.getByRole("button", { name: "Add Batch Row" }));
    fireEvent.change(screen.getByLabelText("Batch 1 Quantity (NOS)"), { target: { value: "40" } });
    fireEvent.change(screen.getByLabelText("Batch 2 Quantity (NOS)"), { target: { value: "60" } });

    fireEvent.click(screen.getByRole("button", { name: "Create 2 Batches" }));

    await waitFor(() => {
      expect(postRequests).toHaveLength(2);
    });

    expect(
      await screen.findByText(
        "Requested batch quantity exceeds remaining uncommitted planned quantity",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Created 1 Batch")).toBeInTheDocument();
    expect(screen.getByLabelText("Batch 1 Quantity (NOS)")).toHaveValue("60");
  });

  it("preserves historical Revision v1 batch pins when Revision v2 becomes active release", async () => {
    const rev1Superseded = makeRev({
      id: "rev-1",
      revisionNumber: 1,
      status: "SUPERSEDED",
      plannedQuantity: "100",
    });
    const rev2Released = makeRev({
      id: "rev-2",
      revisionNumber: 2,
      status: "RELEASED",
      plannedQuantity: "120",
      quantityIncreaseReason: "Extra inspection setup",
      supersedesRevisionId: "rev-1",
    });

    const historicalBatch = makeBatch({
      id: "batch-old-1",
      batchNumber: "BN-000090",
      planRevisionId: "rev-1",
      planRevisionNumber: 1,
      batchQuantity: "80",
      notes: "Created under rev 1",
    });

    const plan = makePlanDetail({
      status: "RELEASED",
      currentRevisionId: "rev-2",
      activeReleasedRevisionId: "rev-2",
      currentRevision: rev2Released,
      activeReleasedRevision: rev2Released,
      revisions: [toRevSummary(rev2Released), toRevSummary(rev1Superseded)],
    });

    const { fetchMock } = createApiRouter({
      initialPlan: plan,
      initialBatches: [historicalBatch],
    });
    vi.stubGlobal("fetch", fetchMock);

    renderPlanDetailPage();

    const oldRow = (await screen.findByText("BN-000090")).closest("tr")!;
    const batchesSection = screen.getByText("Production Batches & Initial Split").closest("section")!;
    expect(within(oldRow).getByText("Rev v1")).toBeInTheDocument();
    expect(within(oldRow).getByText("Historical Pin")).toBeInTheDocument();
    expect(within(batchesSection).getByText("40 NOS")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Batch 1 Quantity (NOS)"), { target: { value: "25" } });
    fireEvent.click(screen.getByRole("button", { name: "Create 1 Batch" }));

    const newBatchCell = await screen.findByText("BN-000102", { selector: "td" });
    const newRow = newBatchCell.closest("tr")!;
    expect(within(newRow).getByText("Rev v2")).toBeInTheDocument();
    expect(within(newRow).getByText("Active Release")).toBeInTheDocument();

    // Historical batch must stay pinned to Rev v1
    expect(within(oldRow).getByText("Rev v1")).toBeInTheDocument();
    expect(within(oldRow).getByText("Historical Pin")).toBeInTheDocument();
  });

  it("allows Owner/Admin read-only inspection without batch creation controls and blocks non-planning roles", async () => {
    hoisted.erpState.role = "owner";
    hoisted.erpState.authUser = {
      ...hoisted.erpState.authUser,
      roleId: 1,
      permissions: ["production_plan:read", "production_batch:read"],
    };

    const plan = makePlanDetail();
    const existing = [makeBatch({ batchNumber: "BN-000101", batchQuantity: "40" })];
    vi.stubGlobal(
      "fetch",
      createApiRouter({ initialPlan: plan, initialBatches: existing }).fetchMock,
    );

    const viewOwner = renderPlanDetailPage();
    expect(await screen.findByText("BN-000101")).toBeInTheDocument();
    expect(
      screen.getByText(/Read-only batch view\. Programmer \/ Planner permission/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Create .* Batch/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Batch Row" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: /Start Operation|Complete Operation|Allocate Tool|Issue Tool|QC Pass|Dispatch|Invoice/i,
      }),
    ).not.toBeInTheDocument();
    viewOwner.unmount();

    hoisted.erpState.role = "shopfloor";
    hoisted.erpState.authUser = {
      ...hoisted.erpState.authUser,
      roleId: 4,
      permissions: ["production_batch:read", "production_batch:create"],
    };

    const blockedRouter = createApiRouter({ initialPlan: plan });
    vi.stubGlobal("fetch", blockedRouter.fetchMock);

    renderPlanDetailPage();
    expect(await screen.findByText(/Unauthorized|Access Restricted/i)).toBeInTheDocument();
    expect(blockedRouter.requestedUrls).toHaveLength(0);
  });
});
