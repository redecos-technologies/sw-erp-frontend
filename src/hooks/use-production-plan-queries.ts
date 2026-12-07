import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useErp } from "@/context/erp-context";
import { ApiError } from "@/lib/api-client";
import {
  normalizeProductionPlanApiError,
  productionPlansApi,
} from "@/services/production-plans-api";
import type { Role } from "@/types/erp";
import type {
  CancelProductionPlanRequest,
  CreateOperationRequest,
  CreatePlanRevisionRequest,
  CreateProductionBatchRequest,
  CreateProductionBatchResult,
  CreateProductionPlanRequest,
  CreateToolRequirementRequest,
  EligibleMachinesRequest,
  EligibleMachinesResultDto,
  ListPlanningQueueQuery,
  ListProductionPlansQuery,
  OperationToolRequirementDto,
  PlanBatchListResult,
  PlanRevisionDetailDto,
  PlanRevisionSummaryDto,
  PlanValidationResultDto,
  PlanningQueueItemDto,
  PlanningQueueResponse,
  PlanningSummaryDto,
  ProductionOperationDto,
  ProductionPlanDetailDto,
  ProductionPlanListResponse,
  ReleasePlanRevisionRequest,
  ReorderOperationsRequest,
  UpdateOperationRequest,
  UpdatePlanRevisionRequest,
  UpdateToolRequirementRequest,
} from "@/types/production-plans";

const PLAN_READ_ROLES: readonly Role[] = ["owner", "admin", "planner", "shopfloor", "qc"];
const PLAN_WRITE_ROLES: readonly Role[] = ["planner"];
const PLAN_MACHINE_SEARCH_ROLES: readonly Role[] = ["owner", "admin", "planner"];
const BATCH_READ_ROLES: readonly Role[] = ["owner", "admin", "planner", "shopfloor", "qc", "dispatch"];
const BATCH_CREATE_ROLES: readonly Role[] = ["planner", "shopfloor"];

const PLANNING_STALE_TIME_MS = 15_000;

function hasPermissionClaim(permissions: readonly string[] | undefined, claim: string): boolean {
  if (!permissions) return true;
  return permissions.includes(claim);
}

export function canReadProductionPlans(role: Role, permissions?: readonly string[]): boolean {
  return PLAN_READ_ROLES.includes(role) && hasPermissionClaim(permissions, "production_plan:read");
}

export function canAccessPlannerWorkspace(role: Role, permissions?: readonly string[]): boolean {
  return (
    PLAN_MACHINE_SEARCH_ROLES.includes(role) &&
    hasPermissionClaim(permissions, "production_plan:read")
  );
}

export function canWriteProductionPlans(role: Role, permissions?: readonly string[]): boolean {
  return PLAN_WRITE_ROLES.includes(role) && hasPermissionClaim(permissions, "work_order:plan");
}

export function canSearchEligibleMachines(role: Role, permissions?: readonly string[]): boolean {
  return (
    PLAN_MACHINE_SEARCH_ROLES.includes(role) &&
    hasPermissionClaim(permissions, "production_plan:read")
  );
}

export function canReadProductionBatches(role: Role, permissions?: readonly string[]): boolean {
  return (
    BATCH_READ_ROLES.includes(role) && hasPermissionClaim(permissions, "production_batch:read")
  );
}

export function canCreateProductionBatches(role: Role, permissions?: readonly string[]): boolean {
  return (
    BATCH_CREATE_ROLES.includes(role) && hasPermissionClaim(permissions, "production_batch:create")
  );
}

/**
 * Customer identity and commercial PO details are restricted to Owner, Admin, and Dispatch/Billing.
 * Planning APIs also enforce backend field omission regardless of role.
 */
export function canAccessCommercialCustomerInfo(role: Role): boolean {
  return role === "owner" || role === "admin" || role === "dispatch";
}

function shouldRetryPlanningQuery(failureCount: number, error: unknown): boolean {
  if (
    error instanceof ApiError &&
    (error.status === 401 || error.status === 403 || error.status === 404)
  ) {
    return false;
  }
  return failureCount < 2;
}

export const productionPlanKeys = {
  all: ["erp", "production-plans"] as const,
  queueRoot: ["erp", "production-plans", "queue"] as const,
  queue: (query?: ListPlanningQueueQuery) =>
    ["erp", "production-plans", "queue", query ?? {}] as const,
  summary: () => ["erp", "production-plans", "summary"] as const,
  listRoot: ["erp", "production-plans", "list"] as const,
  list: (query?: ListProductionPlansQuery) =>
    ["erp", "production-plans", "list", query ?? {}] as const,
  detailRoot: (planId: string) => ["erp", "production-plans", "detail", planId] as const,
  detail: (planId: string) => ["erp", "production-plans", "detail", planId, "overview"] as const,
  revisions: (planId: string) =>
    ["erp", "production-plans", "detail", planId, "revisions"] as const,
  revision: (planId: string, revId: string) =>
    ["erp", "production-plans", "detail", planId, "revisions", revId] as const,
  batches: (planId: string) => ["erp", "production-plans", "detail", planId, "batches"] as const,
  eligibleMachinesRoot: (planId: string, revId: string) =>
    ["erp", "production-plans", "detail", planId, "revisions", revId, "eligible-machines"] as const,
  validation: (planId: string, revId: string) =>
    ["erp", "production-plans", "detail", planId, "revisions", revId, "validation"] as const,
  eligibleMachines: (planId: string, revId: string, input?: EligibleMachinesRequest) =>
    [
      "erp",
      "production-plans",
      "detail",
      planId,
      "revisions",
      revId,
      "eligible-machines",
      input ?? {},
    ] as const,
};

export function usePlanningQueueQuery(
  queryParams: ListPlanningQueueQuery = {},
  options?: { enabled?: boolean | undefined },
) {
  const { isAuthenticated, role, authUser } = useErp();
  const canRead = canReadProductionPlans(role, authUser?.permissions);
  return useQuery<PlanningQueueResponse>({
    queryKey: productionPlanKeys.queue(queryParams),
    queryFn: () => productionPlansApi.getQueue(queryParams),
    enabled: isAuthenticated && canRead && (options?.enabled ?? true),
    staleTime: PLANNING_STALE_TIME_MS,
    placeholderData: (prev) => prev,
    retry: shouldRetryPlanningQuery,
  });
}

export function usePlanningSummaryQuery(options?: { enabled?: boolean | undefined }) {
  const { isAuthenticated, role, authUser } = useErp();
  const canRead = canReadProductionPlans(role, authUser?.permissions);
  return useQuery<PlanningSummaryDto>({
    queryKey: productionPlanKeys.summary(),
    queryFn: () => productionPlansApi.getSummary(),
    enabled: isAuthenticated && canRead && (options?.enabled ?? true),
    staleTime: PLANNING_STALE_TIME_MS,
    retry: shouldRetryPlanningQuery,
  });
}

/**
 * Resolves a single customer-redacted PlanningQueueItemDto by workOrderPartId without
 * calling commercial Work Order endpoints. Checks cached queue pages first, then scans
 * paginated queue results only if absent from cache.
 */
export function usePlanningQueuePartQuery(
  workOrderPartId: string,
  options?: { enabled?: boolean | undefined },
) {
  const { isAuthenticated, role, authUser } = useErp();
  const queryClient = useQueryClient();
  const canRead = canReadProductionPlans(role, authUser?.permissions);

  const cachedMatch = (() => {
    const entries = queryClient.getQueriesData<PlanningQueueResponse>({
      queryKey: productionPlanKeys.queueRoot,
    });
    for (const [, data] of entries) {
      const hit = data?.items.find((item) => item.workOrderPart.id === workOrderPartId);
      if (hit) return hit;
    }
    return undefined;
  })();

  return useQuery<PlanningQueueItemDto | null>({
    queryKey: ["erp", "production-plans", "queue-part", workOrderPartId] as const,
    queryFn: async () => {
      let page = 1;
      let totalPages = 1;
      do {
        const res = await productionPlansApi.getQueue({ page, limit: 100 });
        const found = res.items.find((item) => item.workOrderPart.id === workOrderPartId);
        if (found) return found;
        totalPages = res.pagination.totalPages;
        page += 1;
      } while (page <= totalPages && page <= 10);
      return null;
    },
    ...(cachedMatch !== undefined ? { initialData: cachedMatch } : {}),
    enabled: isAuthenticated && canRead && Boolean(workOrderPartId) && (options?.enabled ?? true),
    staleTime: PLANNING_STALE_TIME_MS,
    retry: shouldRetryPlanningQuery,
  });
}

export function useProductionPlansQuery(
  queryParams: ListProductionPlansQuery = {},
  options?: { enabled?: boolean | undefined },
) {
  const { isAuthenticated, role, authUser } = useErp();
  const canRead = canReadProductionPlans(role, authUser?.permissions);
  return useQuery<ProductionPlanListResponse>({
    queryKey: productionPlanKeys.list(queryParams),
    queryFn: () => productionPlansApi.list(queryParams),
    enabled: isAuthenticated && canRead && (options?.enabled ?? true),
    staleTime: PLANNING_STALE_TIME_MS,
    placeholderData: (prev) => prev,
    retry: shouldRetryPlanningQuery,
  });
}

export function useProductionPlanQuery(
  planId: string,
  options?: { enabled?: boolean | undefined },
) {
  const { isAuthenticated, role, authUser } = useErp();
  const canRead = canReadProductionPlans(role, authUser?.permissions);
  return useQuery<ProductionPlanDetailDto>({
    queryKey: productionPlanKeys.detail(planId),
    queryFn: () => productionPlansApi.getById(planId),
    enabled: isAuthenticated && canRead && Boolean(planId) && (options?.enabled ?? true),
    staleTime: PLANNING_STALE_TIME_MS,
    retry: shouldRetryPlanningQuery,
  });
}

export function usePlanRevisionsQuery(
  planId: string,
  options?: { enabled?: boolean | undefined },
) {
  const { isAuthenticated, role, authUser } = useErp();
  const canRead = canReadProductionPlans(role, authUser?.permissions);
  return useQuery<PlanRevisionSummaryDto[]>({
    queryKey: productionPlanKeys.revisions(planId),
    queryFn: () => productionPlansApi.listRevisions(planId),
    enabled: isAuthenticated && canRead && Boolean(planId) && (options?.enabled ?? true),
    staleTime: PLANNING_STALE_TIME_MS,
    retry: shouldRetryPlanningQuery,
  });
}

export function usePlanRevisionQuery(
  planId: string,
  revId: string,
  options?: { enabled?: boolean | undefined; isDraftRevision?: boolean | undefined },
) {
  const { isAuthenticated, role, authUser } = useErp();
  const canRead = canReadProductionPlans(role, authUser?.permissions);
  const blockedDraftForShopFloor = role === "shopfloor" && options?.isDraftRevision === true;

  return useQuery<PlanRevisionDetailDto>({
    queryKey: productionPlanKeys.revision(planId, revId),
    queryFn: () => productionPlansApi.getRevisionById(planId, revId),
    enabled:
      isAuthenticated &&
      canRead &&
      !blockedDraftForShopFloor &&
      Boolean(planId) &&
      Boolean(revId) &&
      (options?.enabled ?? true),
    staleTime: PLANNING_STALE_TIME_MS,
    retry: shouldRetryPlanningQuery,
  });
}

export function useEligibleMachinesQuery(
  planId: string,
  revId: string,
  input: EligibleMachinesRequest = {},
  options?: { enabled?: boolean | undefined },
) {
  const { isAuthenticated, role, authUser } = useErp();
  const canSearch = canSearchEligibleMachines(role, authUser?.permissions);
  return useQuery<EligibleMachinesResultDto>({
    queryKey: productionPlanKeys.eligibleMachines(planId, revId, input),
    queryFn: () => productionPlansApi.findEligibleMachines(planId, revId, input),
    enabled:
      isAuthenticated &&
      canSearch &&
      Boolean(planId) &&
      Boolean(revId) &&
      (options?.enabled ?? true),
    staleTime: PLANNING_STALE_TIME_MS,
    retry: shouldRetryPlanningQuery,
  });
}

export function useFindEligibleMachinesMutation() {
  return useMutation<
    EligibleMachinesResultDto,
    ApiError,
    { planId: string; revId: string; body?: EligibleMachinesRequest | undefined }
  >({
    mutationFn: ({ planId, revId, body }) =>
      productionPlansApi.findEligibleMachines(planId, revId, body),
  });
}

export function usePlanBatchesQuery(
  planId: string,
  options?: { enabled?: boolean | undefined },
) {
  const { isAuthenticated, role, authUser } = useErp();
  const canRead = canReadProductionBatches(role, authUser?.permissions);
  return useQuery<PlanBatchListResult>({
    queryKey: productionPlanKeys.batches(planId),
    queryFn: () => productionPlansApi.listBatches(planId),
    enabled: isAuthenticated && canRead && Boolean(planId) && (options?.enabled ?? true),
    staleTime: PLANNING_STALE_TIME_MS,
    retry: shouldRetryPlanningQuery,
  });
}

export function useCreateProductionPlanMutation() {
  const queryClient = useQueryClient();
  return useMutation<ProductionPlanDetailDto, ApiError, CreateProductionPlanRequest>({
    mutationFn: (body) => productionPlansApi.create(body),
    onSuccess: (created) => {
      queryClient.setQueryData(productionPlanKeys.detail(created.id), created);
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.queueRoot });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.summary() });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.listRoot });
    },
  });
}

export function useCancelProductionPlanMutation() {
  const queryClient = useQueryClient();
  return useMutation<
    ProductionPlanDetailDto,
    ApiError,
    { planId: string; body: CancelProductionPlanRequest }
  >({
    mutationFn: ({ planId, body }) => productionPlansApi.cancel(planId, body),
    onSuccess: (cancelled, { planId }) => {
      queryClient.setQueryData(productionPlanKeys.detail(planId), cancelled);
      if (cancelled.currentRevision) {
        queryClient.setQueryData(
          productionPlanKeys.revision(planId, cancelled.currentRevision.id),
          cancelled.currentRevision,
        );
      }
      for (const revSummary of cancelled.revisions) {
        queryClient.setQueryData<PlanRevisionDetailDto | undefined>(
          productionPlanKeys.revision(planId, revSummary.id),
          (prev) => (prev ? { ...prev, ...revSummary } : prev),
        );
      }
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.detail(planId) });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.revisions(planId) });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.batches(planId) });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.queueRoot });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.summary() });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.listRoot });
      queryClient.removeQueries({
        queryKey: productionPlanKeys.detailRoot(planId),
        predicate: (q) => q.queryKey.includes("validation"),
      });
    },
  });
}

export function useCreatePlanRevisionMutation() {
  const queryClient = useQueryClient();
  return useMutation<
    PlanRevisionDetailDto,
    ApiError,
    { planId: string; body: CreatePlanRevisionRequest }
  >({
    mutationFn: ({ planId, body }) => productionPlansApi.createRevision(planId, body),
    onSuccess: (createdRev, { planId }) => {
      queryClient.setQueryData(productionPlanKeys.revision(planId, createdRev.id), createdRev);
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.detail(planId) });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.revisions(planId) });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.queueRoot });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.summary() });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.listRoot });
    },
  });
}

export interface CachedPlanValidationState {
  result: PlanValidationResultDto;
  isStale: boolean;
}

export function markPlanValidationStale(
  queryClient: QueryClient,
  planId: string,
  revId: string,
): void {
  queryClient.setQueryData<CachedPlanValidationState | null>(
    productionPlanKeys.validation(planId, revId),
    (prev) => (prev ? { ...prev, isStale: true } : null),
  );
  void queryClient.invalidateQueries({
    queryKey: productionPlanKeys.validation(planId, revId),
    refetchType: "none",
  });
}

function invalidateDraftRevisionQueries(
  queryClient: QueryClient,
  planId: string,
  revId: string,
  options: { includeRevisionsList?: boolean; includeEligibleMachines?: boolean } = {},
): void {
  markPlanValidationStale(queryClient, planId, revId);
  void queryClient.invalidateQueries({ queryKey: productionPlanKeys.revision(planId, revId) });
  void queryClient.invalidateQueries({ queryKey: productionPlanKeys.detail(planId) });
  if (options.includeRevisionsList) {
    void queryClient.invalidateQueries({ queryKey: productionPlanKeys.revisions(planId) });
  }
  if (options.includeEligibleMachines) {
    void queryClient.invalidateQueries({
      queryKey: productionPlanKeys.eligibleMachinesRoot(planId, revId),
    });
  }
}

export function usePlanValidationStateQuery(planId: string, revId: string) {
  return useQuery<CachedPlanValidationState | null>({
    queryKey: productionPlanKeys.validation(planId, revId),
    queryFn: () => null,
    enabled: false,
    initialData: null,
    staleTime: Infinity,
  });
}

export function useUpdatePlanRevisionMutation() {
  const queryClient = useQueryClient();
  return useMutation<
    PlanRevisionDetailDto,
    ApiError,
    { planId: string; revId: string; body: UpdatePlanRevisionRequest }
  >({
    mutationFn: ({ planId, revId, body }) => productionPlansApi.updateRevision(planId, revId, body),
    onSuccess: (updatedRev, { planId, revId }) => {
      queryClient.setQueryData(productionPlanKeys.revision(planId, revId), updatedRev);
      invalidateDraftRevisionQueries(queryClient, planId, revId, {
        includeRevisionsList: true,
        includeEligibleMachines: true,
      });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.queueRoot });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.listRoot });
    },
  });
}

export function useAbandonDraftPlanRevisionMutation() {
  const queryClient = useQueryClient();
  return useMutation<
    ProductionPlanDetailDto,
    ApiError,
    { planId: string; revId: string; body: CancelProductionPlanRequest }
  >({
    mutationFn: ({ planId, revId, body }) =>
      productionPlansApi.abandonDraftRevision(planId, revId, body),
    onSuccess: (restoredPlan, { planId, revId }) => {
      queryClient.setQueryData(productionPlanKeys.detail(planId), restoredPlan);
      queryClient.removeQueries({ queryKey: productionPlanKeys.revision(planId, revId) });
      queryClient.setQueryData(productionPlanKeys.validation(planId, revId), null);
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.revisions(planId) });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.queueRoot });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.summary() });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.listRoot });
    },
  });
}

export function useAddOperationMutation() {
  const queryClient = useQueryClient();
  return useMutation<
    ProductionOperationDto,
    ApiError,
    { planId: string; revId: string; body: CreateOperationRequest }
  >({
    mutationFn: ({ planId, revId, body }) => productionPlansApi.addOperation(planId, revId, body),
    onSuccess: (_op, { planId, revId }) => {
      invalidateDraftRevisionQueries(queryClient, planId, revId, {
        includeRevisionsList: true,
        includeEligibleMachines: true,
      });
    },
  });
}

export function useUpdateOperationMutation() {
  const queryClient = useQueryClient();
  return useMutation<
    ProductionOperationDto,
    ApiError,
    { planId: string; revId: string; opId: string; body: UpdateOperationRequest }
  >({
    mutationFn: ({ planId, revId, opId, body }) =>
      productionPlansApi.updateOperation(planId, revId, opId, body),
    onSuccess: (_op, { planId, revId }) => {
      invalidateDraftRevisionQueries(queryClient, planId, revId, {
        includeRevisionsList: true,
        includeEligibleMachines: true,
      });
    },
  });
}

export function useRemoveOperationMutation() {
  const queryClient = useQueryClient();
  return useMutation<
    { removedOperationId: string; remainingCount: number },
    ApiError,
    { planId: string; revId: string; opId: string }
  >({
    mutationFn: ({ planId, revId, opId }) =>
      productionPlansApi.removeOperation(planId, revId, opId),
    onSuccess: (_res, { planId, revId }) => {
      invalidateDraftRevisionQueries(queryClient, planId, revId, {
        includeRevisionsList: true,
        includeEligibleMachines: true,
      });
    },
  });
}

export function useReorderOperationsMutation() {
  const queryClient = useQueryClient();
  return useMutation<
    ProductionOperationDto[],
    ApiError,
    { planId: string; revId: string; body: ReorderOperationsRequest }
  >({
    mutationFn: ({ planId, revId, body }) =>
      productionPlansApi.reorderOperations(planId, revId, body),
    onSuccess: (_ops, { planId, revId }) => {
      invalidateDraftRevisionQueries(queryClient, planId, revId);
    },
  });
}

export function useAddToolRequirementMutation() {
  const queryClient = useQueryClient();
  return useMutation<
    OperationToolRequirementDto,
    ApiError,
    { planId: string; revId: string; opId: string; body: CreateToolRequirementRequest }
  >({
    mutationFn: ({ planId, revId, opId, body }) =>
      productionPlansApi.addToolRequirement(planId, revId, opId, body),
    onSuccess: (_req, { planId, revId }) => {
      invalidateDraftRevisionQueries(queryClient, planId, revId);
    },
  });
}

export function useUpdateToolRequirementMutation() {
  const queryClient = useQueryClient();
  return useMutation<
    OperationToolRequirementDto,
    ApiError,
    { planId: string; revId: string; opId: string; reqId: string; body: UpdateToolRequirementRequest }
  >({
    mutationFn: ({ planId, revId, opId, reqId, body }) =>
      productionPlansApi.updateToolRequirement(planId, revId, opId, reqId, body),
    onSuccess: (_req, { planId, revId }) => {
      invalidateDraftRevisionQueries(queryClient, planId, revId);
    },
  });
}

export function useRemoveToolRequirementMutation() {
  const queryClient = useQueryClient();
  return useMutation<
    { removedToolRequirementId: string; remainingCount: number },
    ApiError,
    { planId: string; revId: string; opId: string; reqId: string }
  >({
    mutationFn: ({ planId, revId, opId, reqId }) =>
      productionPlansApi.removeToolRequirement(planId, revId, opId, reqId),
    onSuccess: (_res, { planId, revId }) => {
      invalidateDraftRevisionQueries(queryClient, planId, revId);
    },
  });
}

export function useValidatePlanRevisionMutation() {
  const queryClient = useQueryClient();
  return useMutation<PlanValidationResultDto, ApiError, { planId: string; revId: string }>({
    mutationFn: ({ planId, revId }) => productionPlansApi.validateRevision(planId, revId),
    onSuccess: (result, { planId, revId }) => {
      queryClient.setQueryData<CachedPlanValidationState>(
        productionPlanKeys.validation(planId, revId),
        { result, isStale: false },
      );
    },
  });
}

export function useReleasePlanRevisionMutation() {
  const queryClient = useQueryClient();
  return useMutation<
    ProductionPlanDetailDto,
    ApiError,
    { planId: string; revId: string; body?: ReleasePlanRevisionRequest | undefined }
  >({
    mutationFn: ({ planId, revId, body }) =>
      productionPlansApi.releaseRevision(planId, revId, body),
    onSuccess: (releasedPlan, { planId, revId }) => {
      queryClient.setQueryData(productionPlanKeys.detail(planId), releasedPlan);
      queryClient.setQueryData(productionPlanKeys.validation(planId, revId), null);
      // Supersedes prior RELEASED revision and updates activeReleasedRevision: refresh all revision/batch views
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.detailRoot(planId) });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.revisions(planId) });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.batches(planId) });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.queueRoot });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.summary() });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.listRoot });
    },
  });
}

export function useCreateProductionBatchMutation() {
  const queryClient = useQueryClient();
  return useMutation<
    CreateProductionBatchResult,
    ApiError,
    { planId: string; body: CreateProductionBatchRequest }
  >({
    mutationFn: ({ planId, body }) => productionPlansApi.createBatch(planId, body),
    onSuccess: (_res, { planId }) => {
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.batches(planId) });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.detail(planId) });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.queueRoot });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.summary() });
      void queryClient.invalidateQueries({ queryKey: productionPlanKeys.listRoot });
    },
  });
}

export { normalizeProductionPlanApiError };
