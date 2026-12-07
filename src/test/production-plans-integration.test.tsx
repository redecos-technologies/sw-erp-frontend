import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, setAccessToken } from "@/lib/api-client";
import {
  addUomQuantities,
  compareUomQuantities,
  formatUomQuantity,
  isIntegerUom,
  isValidQuantityForUom,
  subtractUomQuantities,
} from "@/lib/quantity-precision";
import {
  normalizeProductionPlanApiError,
  productionPlansApi,
} from "@/services/production-plans-api";

const hoisted = vi.hoisted(() => ({
  erpState: {
    isAuthenticated: true,
    role: "planner" as "owner" | "admin" | "planner" | "shopfloor" | "qc" | "dispatch",
    authUser: {
      id: "user-1",
      fullName: "Planner User",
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
  createFileRoute: () => (options: Record<string, unknown>) => ({ options }),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));

import {
  productionPlanKeys,
  useCancelProductionPlanMutation,
  useCreateProductionBatchMutation,
  usePlanRevisionQuery,
  usePlanningQueueQuery,
  usePlanningSummaryQuery,
  useReleasePlanRevisionMutation,
} from "@/hooks/use-production-plan-queries";
import { Route as PlanningRoute } from "@/routes/_erp.planning.index";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makePlanDetail(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "plan-1",
    companyId: "comp-1",
    planNumber: "PLN-000001",
    workOrderPartId: "part-1",
    workOrderPart: {
      id: "part-1",
      workOrderId: "wo-1",
      workOrderNumber: "WO-000001",
      workOrderStatus: "RELEASED",
      workOrderTitle: "Manifold Block",
      workOrderOrderDate: "2026-12-01",
      workOrderDueDate: "2026-12-28",
      positionNumber: 1,
      partNumber: "MAN-100",
      partName: "Body",
      drawingNumber: "DRW-10",
      drawingRevision: "A",
      material: "SS316L",
      requiredQuantity: "12.500",
      unitOfMeasure: "KG",
      priority: "URGENT",
      dueDate: "2026-12-20",
      technicalNotes: null,
    },
    status: "RELEASED",
    currentRevisionId: "rev-1",
    activeReleasedRevisionId: "rev-1",
    currentRevision: null,
    activeReleasedRevision: null,
    revisions: [],
    batches: [],
    committedBatchQuantity: "0.000",
    remainingUncommittedQuantity: "12.500",
    auditEvents: [],
    createdById: "user-1",
    updatedById: "user-1",
    createdAt: "2026-12-06T00:00:00.000Z",
    updatedAt: "2026-12-06T00:00:00.000Z",
    ...overrides,
  };
}

describe("Stage 3C Production Planning Frontend API Integration", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setAccessToken("erp-access-token");
    hoisted.erpState = {
      isAuthenticated: true,
      role: "planner",
      authUser: {
        id: "user-1",
        fullName: "Planner User",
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
      },
    };
  });

  afterEach(() => {
    setAccessToken(null);
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  describe("Decimal-safe UOM quantity utilities", () => {
    it("enforces NOS/PCS/SET integer rules vs KG/M 3-decimal precision without float drift", () => {
      expect(isIntegerUom("NOS")).toBe(true);
      expect(isIntegerUom("PCS")).toBe(true);
      expect(isIntegerUom("SET")).toBe(true);
      expect(isIntegerUom("KG")).toBe(false);
      expect(isIntegerUom("M")).toBe(false);

      expect(isValidQuantityForUom("10", "NOS")).toBe(true);
      expect(isValidQuantityForUom("10.5", "NOS")).toBe(false);
      expect(isValidQuantityForUom("0", "PCS")).toBe(false);
      expect(isValidQuantityForUom("12.345", "KG")).toBe(true);
      expect(isValidQuantityForUom("12.3456", "KG")).toBe(false);

      expect(formatUomQuantity("10", "NOS")).toBe("10");
      expect(formatUomQuantity("12.5", "KG")).toBe("12.500");

      // Avoids IEEE-754 0.1 + 0.2 = 0.30000000000000004
      expect(addUomQuantities("0.1", "0.2", "KG")).toBe("0.300");
      expect(subtractUomQuantities("12.500", "3.250", "KG")).toBe("9.250");
      expect(subtractUomQuantities("5", "8", "NOS", { clampZero: true })).toBe("0");
      expect(compareUomQuantities("10.250", "10.25")).toBe(0);
      expect(compareUomQuantities("9.999", "10")).toBe(-1);
    });
  });

  describe("productionPlansApi endpoints & error normalization", () => {
    it("calls all production planning backend endpoints with expected methods, paths, and auth header", async () => {
      const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/production-plans/queue") || url.endsWith("/production-plans?page=1")) {
          return Promise.resolve(
            jsonResponse({
              success: true,
              data: [],
              pagination: { page: 1, limit: 20, totalItems: 0, totalPages: 1 },
            }),
          );
        }
        return Promise.resolve(jsonResponse({ success: true, data: {} }));
      });
      globalThis.fetch = fetchMock;

      await productionPlansApi.getQueue({ page: 1, limit: 20, planningStatus: "UNPLANNED", overdueOnly: true });
      await productionPlansApi.getSummary();
      await productionPlansApi.list({ page: 1, limit: 20, status: "RELEASED" });
      await productionPlansApi.create({ workOrderPartId: "part-1", plannedQuantity: "12.500" });
      await productionPlansApi.getById("plan-1");
      await productionPlansApi.cancel("plan-1", { cancellationReason: "ECO cancellation" });
      await productionPlansApi.listRevisions("plan-1");
      await productionPlansApi.getRevisionById("plan-1", "rev-1");
      await productionPlansApi.createRevision("plan-1", { changeReason: "Update step-down" });
      await productionPlansApi.updateRevision("plan-1", "rev-1", { stockLengthMm: "250" });
      await productionPlansApi.abandonDraftRevision("plan-1", "rev-2", { cancellationReason: "Drop draft" });
      await productionPlansApi.findEligibleMachines("plan-1", "rev-1", { requiresTsc: true });
      await productionPlansApi.validateRevision("plan-1", "rev-1");
      await productionPlansApi.releaseRevision("plan-1", "rev-1", { notes: "Go live" });
      await productionPlansApi.addOperation("plan-1", "rev-1", {
        operationName: "CNC Rough",
        estimatedCycleMinutesPerPiece: "10",
      });
      await productionPlansApi.updateOperation("plan-1", "rev-1", "op-1", { cncProgramNumber: "O101" });
      await productionPlansApi.removeOperation("plan-1", "rev-1", "op-1");
      await productionPlansApi.reorderOperations("plan-1", "rev-1", { orderedOperationIds: ["op-2", "op-1"] });
      await productionPlansApi.addToolRequirement("plan-1", "rev-1", "op-1", { toolSubType: "END_MILL" });
      await productionPlansApi.updateToolRequirement("plan-1", "rev-1", "op-1", "req-1", { pocketNumber: "T02" });
      await productionPlansApi.removeToolRequirement("plan-1", "rev-1", "op-1", "req-1");
      await productionPlansApi.listBatches("plan-1");
      await productionPlansApi.createBatch("plan-1", { batchQuantity: "4.250" });

      expect(fetchMock).toHaveBeenCalledTimes(23);
      const calls = fetchMock.mock.calls.map(([url, init]) => ({
        url: String(url),
        method: (init as RequestInit).method,
        auth: ((init as RequestInit).headers as Record<string, string>)["Authorization"],
      }));
      expect(calls.every((c) => c.auth === "Bearer erp-access-token")).toBe(true);
      expect(calls[0]).toMatchObject({
        method: "GET",
        url: expect.stringContaining("/production-plans/queue?page=1&limit=20&planningStatus=UNPLANNED&overdueOnly=true"),
      });
      expect(calls[10]).toMatchObject({
        method: "DELETE",
        url: expect.stringContaining("/production-plans/plan-1/revisions/rev-2"),
      });
      expect(calls[11]).toMatchObject({
        method: "POST",
        url: expect.stringContaining("/production-plans/plan-1/revisions/rev-1/eligible-machines"),
      });
      expect(calls[17]).toMatchObject({
        method: "PATCH",
        url: expect.stringContaining("/production-plans/plan-1/revisions/rev-1/operations/reorder"),
      });
      expect(calls[22]).toMatchObject({
        method: "POST",
        url: expect.stringContaining("/production-plans/plan-1/batches"),
      });
    });

    it("normalizes 400, 401, 403, 404, 409 pre-release validation issues, and 422 map/array errors", async () => {
      // 422 with backend object map Record<string, string[]>
      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        jsonResponse(
          {
            success: false,
            error: {
              message: "Increasing planned quantity requires a reason.",
              details: {
                quantityIncreaseReason: ["Provide at least 3 characters."],
              },
            },
          },
          422,
        ),
      );

      let captured422: unknown;
      try {
        await productionPlansApi.create({ workOrderPartId: "part-1", plannedQuantity: "15" });
      } catch (err) {
        captured422 = err;
      }
      expect(captured422).toBeInstanceOf(ApiError);
      expect((captured422 as ApiError).fieldErrors).toEqual([
        { path: "quantityIncreaseReason", message: "Provide at least 3 characters." },
      ]);
      const norm422 = normalizeProductionPlanApiError(captured422);
      expect(norm422.category).toBe("validation");
      expect(norm422.fieldErrors["quantityIncreaseReason"]).toEqual(["Provide at least 3 characters."]);

      // 409 conflict with pre-release validation issues
      const err409 = new ApiError("Pre-release failed", 409, {
        details: {
          errors: [
            {
              code: "MACHINE_MAINTENANCE_NOTES_REQUIRED",
              severity: "ERROR",
              scope: "MACHINE",
              message: "Notes required",
              operationId: "op-1",
            },
          ],
          warnings: [],
        },
      });
      const norm409 = normalizeProductionPlanApiError(err409);
      expect(norm409.category).toBe("conflict");
      expect(norm409.validationErrors).toHaveLength(1);
      expect(norm409.validationErrors[0]?.code).toBe("MACHINE_MAINTENANCE_NOTES_REQUIRED");

      // 400, 401, 403, 404
      expect(normalizeProductionPlanApiError(new ApiError("Bad query", 400)).category).toBe("validation");
      const norm401 = normalizeProductionPlanApiError(new ApiError("Expired", 401));
      expect(norm401.category).toBe("authentication");
      expect(norm401.isAuthError).toBe(true);
      expect(normalizeProductionPlanApiError(new ApiError("Forbidden", 403)).category).toBe("forbidden");
      expect(normalizeProductionPlanApiError(new ApiError("Missing", 404)).category).toBe("not_found");
    });
  });

  describe("React Query hooks, RBAC gating & scoped cache invalidation", () => {
    it("blocks unauthorized role fetches (dispatch) and shopfloor draft revision fetches", async () => {
      const fetchMock = vi.fn();
      globalThis.fetch = fetchMock;

      hoisted.erpState.role = "dispatch";
      hoisted.erpState.authUser.roleId = 6;
      hoisted.erpState.authUser.permissions = ["production_batch:read", "customer:read"];

      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      );

      renderHook(() => usePlanningQueueQuery(), { wrapper });
      renderHook(() => usePlanningSummaryQuery(), { wrapper });
      expect(fetchMock).not.toHaveBeenCalled();

      // Shop Floor IC skips querying known DRAFT revisions
      hoisted.erpState.role = "shopfloor";
      hoisted.erpState.authUser.roleId = 4;
      hoisted.erpState.authUser.permissions = ["production_plan:read", "production_batch:create"];
      renderHook(
        () => usePlanRevisionQuery("plan-1", "rev-draft", { isDraftRevision: true }),
        { wrapper },
      );
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("updates detail cache and performs targeted invalidation on release and batch creation without touching unrelated queries", async () => {
      const releasedPlan = makePlanDetail({
        status: "RELEASED",
        activeReleasedRevisionId: "rev-2",
        currentRevisionId: "rev-2",
      });
      globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/release")) {
          return Promise.resolve(jsonResponse({ success: true, data: releasedPlan }));
        }
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              batch: {
                id: "b-1",
                companyId: "comp-1",
                batchNumber: "BTH-000001",
                workOrderPartId: "part-1",
                productionPlanId: "plan-1",
                planRevisionId: "rev-2",
                planRevisionNumber: 2,
                parentBatchId: null,
                batchQuantity: "2.500",
                goodQuantity: "0.000",
                rejectedQuantity: "0.000",
                reworkQuantity: "0.000",
                scrapQuantity: "0.000",
                batchType: "STANDARD",
                status: "PLANNED",
                notes: null,
                createdById: "user-1",
                updatedById: "user-1",
                createdAt: "2026-12-06T00:00:00.000Z",
                updatedAt: "2026-12-06T00:00:00.000Z",
              },
              unitOfMeasure: "KG",
              activeReleasedRevisionNumber: 2,
              plannedQuantity: "12.500",
              committedBatchQuantity: "2.500",
              remainingUncommittedQuantity: "10.000",
            },
          }),
        );
      });

      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
      const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      );

      const { result: releaseHook } = renderHook(() => useReleasePlanRevisionMutation(), { wrapper });
      await act(async () => {
        await releaseHook.current.mutateAsync({ planId: "plan-1", revId: "rev-2" });
      });

      expect(queryClient.getQueryData(productionPlanKeys.detail("plan-1"))).toEqual(releasedPlan);
      const releaseInvalidatedKeys = invalidateSpy.mock.calls.map(([arg]) =>
        JSON.stringify((arg as { queryKey: unknown })?.queryKey),
      );
      expect(releaseInvalidatedKeys).toContain(JSON.stringify(productionPlanKeys.revisions("plan-1")));
      expect(releaseInvalidatedKeys).toContain(JSON.stringify(productionPlanKeys.batches("plan-1")));
      expect(releaseInvalidatedKeys).toContain(JSON.stringify(productionPlanKeys.queueRoot));
      expect(releaseInvalidatedKeys).toContain(JSON.stringify(productionPlanKeys.summary()));
      expect(releaseInvalidatedKeys.some((k) => k.includes("machines"))).toBe(false);

      invalidateSpy.mockClear();
      const { result: batchHook } = renderHook(() => useCreateProductionBatchMutation(), { wrapper });
      await act(async () => {
        await batchHook.current.mutateAsync({
          planId: "plan-1",
          body: { batchQuantity: "2.500" },
        });
      });

      const batchInvalidatedKeys = invalidateSpy.mock.calls.map(([arg]) =>
        JSON.stringify((arg as { queryKey: unknown })?.queryKey),
      );
      expect(batchInvalidatedKeys).toContain(JSON.stringify(productionPlanKeys.batches("plan-1")));
      expect(batchInvalidatedKeys).toContain(JSON.stringify(productionPlanKeys.detail("plan-1")));
      expect(batchInvalidatedKeys).toContain(JSON.stringify(productionPlanKeys.queueRoot));
      // Notice detail(planId) is ["erp","production-plans","detail",planId,"overview"] so revisions are not needlessly refetched
      expect(batchInvalidatedKeys).not.toContain(
        JSON.stringify(productionPlanKeys.revisions("plan-1")),
      );
    });

    it("invalidates plan detail & revision caches on successful cancel without touching unrelated caches, and preserves state on failure", async () => {
      const initialPlan = makePlanDetail({
        status: "REVISION_IN_PROGRESS",
        currentRevisionId: "rev-2",
        activeReleasedRevisionId: "rev-1",
      });
      const initialDraftRev = {
        id: "rev-2",
        companyId: "comp-1",
        productionPlanId: "plan-1",
        revisionNumber: 2,
        status: "DRAFT",
        plannedQuantity: "12.500",
        quantityIncreaseReason: null,
        stockForm: "BAR",
        stockLengthMm: null,
        stockWidthMm: null,
        stockHeightMm: null,
        stockWeightKg: null,
        stockNotes: null,
        supersedesRevisionId: "rev-1",
        changeReason: "Update chamfer",
        notes: null,
        releasedById: null,
        releasedAt: null,
        cancelledById: null,
        cancelledAt: null,
        cancellationReason: null,
        operationCount: 1,
        totalEstimatedSetupMinutes: "10.00",
        totalEstimatedCycleMinutesPerPiece: "4.00",
        operations: [],
        createdAt: "2026-12-06T00:00:00.000Z",
        updatedAt: "2026-12-06T00:00:00.000Z",
      };
      const cancelledDraftRev = {
        ...initialDraftRev,
        status: "CANCELLED",
        cancelledById: "user-1",
        cancelledAt: "2026-12-07T00:00:00.000Z",
        cancellationReason: "Order superseded",
      };
      const cancelledPlan = makePlanDetail({
        status: "CANCELLED",
        currentRevisionId: "rev-2",
        activeReleasedRevisionId: null,
        currentRevision: cancelledDraftRev,
        revisions: [{ ...cancelledDraftRev, operations: undefined }],
      });

      let shouldFail = true;
      globalThis.fetch = vi.fn().mockImplementation(() => {
        if (shouldFail) {
          return Promise.resolve(
            jsonResponse(
              {
                success: false,
                error: { code: "CONFLICT", message: "Active floor batch blocks cancel" },
              },
              409,
            ),
          );
        }
        return Promise.resolve(jsonResponse({ success: true, data: cancelledPlan }));
      });

      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      const otherPlan = makePlanDetail({ id: "plan-other", planNumber: "PLN-000099" });
      queryClient.setQueryData(productionPlanKeys.detail("plan-1"), initialPlan);
      queryClient.setQueryData(productionPlanKeys.revision("plan-1", "rev-2"), initialDraftRev);
      queryClient.setQueryData(productionPlanKeys.validation("plan-1", "rev-2"), {
        result: { valid: true },
        isStale: false,
      });
      queryClient.setQueryData(productionPlanKeys.detail("plan-other"), otherPlan);
      queryClient.setQueryData(["erp", "machines"], [{ id: "m-1" }]);

      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
      const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      );

      const { result } = renderHook(() => useCancelProductionPlanMutation(), { wrapper });

      // Failed cancellation preserves all existing cached plan/revision/validation state
      await expect(
        result.current.mutateAsync({
          planId: "plan-1",
          body: { cancellationReason: "Order superseded" },
        }),
      ).rejects.toThrow("Active floor batch blocks cancel");
      expect(invalidateSpy).not.toHaveBeenCalled();
      expect((queryClient.getQueryData(productionPlanKeys.detail("plan-1")) as { status: string }).status).toBe(
        "REVISION_IN_PROGRESS",
      );
      expect(
        (queryClient.getQueryData(productionPlanKeys.revision("plan-1", "rev-2")) as { status: string }).status,
      ).toBe("DRAFT");
      expect(queryClient.getQueryData(productionPlanKeys.validation("plan-1", "rev-2"))).not.toBeNull();

      // Successful cancellation updates & invalidates plan + revision caches cleanly
      shouldFail = false;
      invalidateSpy.mockClear();
      await act(async () => {
        await result.current.mutateAsync({
          planId: "plan-1",
          body: { cancellationReason: "Order superseded" },
        });
      });

      expect((queryClient.getQueryData(productionPlanKeys.detail("plan-1")) as { status: string }).status).toBe(
        "CANCELLED",
      );
      expect(
        (queryClient.getQueryData(productionPlanKeys.revision("plan-1", "rev-2")) as { status: string }).status,
      ).toBe("CANCELLED");
      expect(queryClient.getQueryData(productionPlanKeys.validation("plan-1", "rev-2"))).toBeUndefined();

      const invalidatedKeys = invalidateSpy.mock.calls.map(([arg]) =>
        JSON.stringify((arg as { queryKey: unknown })?.queryKey),
      );
      expect(invalidatedKeys).toContain(JSON.stringify(productionPlanKeys.detail("plan-1")));
      expect(invalidatedKeys).toContain(JSON.stringify(productionPlanKeys.revisions("plan-1")));
      expect(invalidatedKeys).toContain(JSON.stringify(productionPlanKeys.batches("plan-1")));
      expect(invalidatedKeys).toContain(JSON.stringify(productionPlanKeys.queueRoot));
      expect(invalidatedKeys).toContain(JSON.stringify(productionPlanKeys.summary()));
      expect(invalidatedKeys).toContain(JSON.stringify(productionPlanKeys.listRoot));

      // Unrelated plan and machine caches stay untouched
      expect(invalidatedKeys.some((k) => k.includes("plan-other") || k.includes("machines"))).toBe(false);
      expect(queryClient.getQueryData(productionPlanKeys.detail("plan-other"))).toEqual(otherPlan);
      expect(queryClient.getQueryData(["erp", "machines"])).toEqual([{ id: "m-1" }]);
    });
  });

  describe("Prepared /planning entry route & RBAC UI smoke check", () => {
    it("renders Unauthorized for dispatch and renders planning summary KPIs for planner without customer info or upload controls", async () => {
      const PlanningComponent = (
        PlanningRoute as unknown as { options: { component: () => ReactNode } }
      ).options.component;

      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });

      // Dispatch role gets Unauthorized
      hoisted.erpState.role = "dispatch";
      hoisted.erpState.authUser.roleId = 6;
      hoisted.erpState.authUser.permissions = ["customer:read"];

      const { rerender } = render(
        <QueryClientProvider client={queryClient}>
          <PlanningComponent />
        </QueryClientProvider>,
      );
      expect(screen.getByText(/do not have permission to access the production planning workspace/i)).toBeInTheDocument();

      // Planner role loads live summary cleanly
      hoisted.erpState.role = "planner";
      hoisted.erpState.authUser.roleId = 3;
      hoisted.erpState.authUser.permissions = ["production_plan:read", "work_order:plan"];

      globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/production-plans/summary")) {
          return Promise.resolve(
            jsonResponse({
              success: true,
              data: {
                totalActiveReleasedParts: 7,
                awaitingPlanningCount: 3,
                draftCount: 2,
                releasedCount: 1,
                revisionInProgressCount: 1,
                cancelledCount: 0,
                overdueAwaitingPlanningCount: 1,
              },
            }),
          );
        }
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: [],
            pagination: { page: 1, limit: 5, totalItems: 3, totalPages: 1 },
          }),
        );
      });

      rerender(
        <QueryClientProvider client={queryClient}>
          <PlanningComponent />
        </QueryClientProvider>,
      );

      await waitFor(() => {
        expect(screen.getByText("Awaiting Planning")).toBeInTheDocument();
        expect(screen.getByText("7")).toBeInTheDocument();
      });
      expect(screen.queryByText(/upload attachment/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/start batch execution/i)).not.toBeInTheDocument();
    });
  });
});
