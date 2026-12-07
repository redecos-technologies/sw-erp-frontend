import { ApiError, erpRequest, erpRequestEnvelope } from "@/lib/api-client";
import type { ApiSuccessEnvelope, ApiValidationDetail, CustomerListPagination } from "@/types/api";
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
  PlanValidationIssue,
  PlanValidationResultDto,
  PlanningQueueItemDto,
  PlanningQueueResponse,
  PlanningSummaryDto,
  ProductionOperationDto,
  ProductionPlanDetailDto,
  ProductionPlanListItemDto,
  ProductionPlanListResponse,
  ReleasePlanRevisionRequest,
  ReorderOperationsRequest,
  UpdateOperationRequest,
  UpdatePlanRevisionRequest,
  UpdateToolRequirementRequest,
} from "@/types/production-plans";

export type PlanningErrorCategory =
  | "validation"
  | "authentication"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "server"
  | "unknown";

export interface NormalizedPlanningApiError {
  category: PlanningErrorCategory;
  status: number | null;
  message: string;
  code?: string | undefined;
  fieldErrors: Record<string, string[]>;
  validationErrors: PlanValidationIssue[];
  validationWarnings: PlanValidationIssue[];
  isAuthError: boolean;
}

function isValidationIssue(value: unknown): value is PlanValidationIssue {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    typeof (value as PlanValidationIssue).code === "string" &&
    typeof (value as PlanValidationIssue).message === "string" &&
    typeof (value as PlanValidationIssue).severity === "string"
  );
}

function extractFieldErrors(apiErr: ApiError): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  const append = (key: string, msg: string) => {
    if (!map[key]) {
      map[key] = [];
    }
    if (!map[key]!.includes(msg)) {
      map[key]!.push(msg);
    }
  };

  if (Array.isArray(apiErr.fieldErrors)) {
    for (const detail of apiErr.fieldErrors as ApiValidationDetail[]) {
      if (detail.path && detail.message) {
        append(detail.path, detail.message);
      }
    }
  }

  if (apiErr.details && typeof apiErr.details === "object" && !Array.isArray(apiErr.details)) {
    for (const [key, value] of Object.entries(apiErr.details as Record<string, unknown>)) {
      if (key === "errors" || key === "warnings" || key === "code") continue;
      if (Array.isArray(value)) {
        for (const entry of value) {
          if (typeof entry === "string") {
            append(key, entry);
          }
        }
      }
    }
  }

  return map;
}

/**
 * Normalizes backend 400/401/403/404/409/422/5xx responses into a typed structure
 * suitable for inline form validation, pre-release conflict banners, and auth handling.
 */
export function normalizeProductionPlanApiError(error: unknown): NormalizedPlanningApiError {
  if (!(error instanceof ApiError)) {
    return {
      category: "unknown",
      status: null,
      message: error instanceof Error ? error.message : "An unexpected error occurred.",
      fieldErrors: {},
      validationErrors: [],
      validationWarnings: [],
      isAuthError: false,
    };
  }

  let category: PlanningErrorCategory = "server";
  if (error.status === 400 || error.status === 422) {
    category = "validation";
  } else if (error.status === 401) {
    category = "authentication";
  } else if (error.status === 403) {
    category = "forbidden";
  } else if (error.status === 404) {
    category = "not_found";
  } else if (error.status === 409) {
    category = "conflict";
  } else if (error.status < 500) {
    category = "unknown";
  }

  const detailsObj =
    error.details && typeof error.details === "object" && !Array.isArray(error.details)
      ? (error.details as Record<string, unknown>)
      : null;

  const rawErrors = Array.isArray(detailsObj?.["errors"]) ? detailsObj["errors"] : [];
  const rawWarnings = Array.isArray(detailsObj?.["warnings"]) ? detailsObj["warnings"] : [];

  return {
    category,
    status: error.status,
    message: error.message,
    code: error.code,
    fieldErrors: extractFieldErrors(error),
    validationErrors: rawErrors.filter(isValidationIssue),
    validationWarnings: rawWarnings.filter(isValidationIssue),
    isAuthError: error.status === 401,
  };
}

interface PaginatedPlanningEnvelope<T> extends ApiSuccessEnvelope<T[]> {
  pagination: CustomerListPagination;
}

export const productionPlansApi = {
  getQueue: async (query: ListPlanningQueueQuery = {}): Promise<PlanningQueueResponse> => {
    const params = new URLSearchParams();
    if (query.page !== undefined) params.set("page", String(query.page));
    if (query.limit !== undefined) params.set("limit", String(query.limit));
    if (query.search) params.set("search", query.search);
    if (query.planningStatus) params.set("planningStatus", query.planningStatus);
    if (query.priority) params.set("priority", query.priority);
    if (query.workOrderId) params.set("workOrderId", query.workOrderId);
    if (query.dueFrom) params.set("dueFrom", query.dueFrom);
    if (query.dueTo) params.set("dueTo", query.dueTo);
    if (query.overdueOnly !== undefined) params.set("overdueOnly", String(query.overdueOnly));
    if (query.sortBy) params.set("sortBy", query.sortBy);
    if (query.sortOrder) params.set("sortOrder", query.sortOrder);
    const qs = params.toString();
    const envelope = (await erpRequestEnvelope<PlanningQueueItemDto[]>(
      `/production-plans/queue${qs ? `?${qs}` : ""}`,
      { method: "GET" },
    )) as PaginatedPlanningEnvelope<PlanningQueueItemDto>;
    return { items: envelope.data, pagination: envelope.pagination };
  },

  getSummary: () =>
    erpRequest<PlanningSummaryDto>("/production-plans/summary", { method: "GET" }),

  list: async (query: ListProductionPlansQuery = {}): Promise<ProductionPlanListResponse> => {
    const params = new URLSearchParams();
    if (query.page !== undefined) params.set("page", String(query.page));
    if (query.limit !== undefined) params.set("limit", String(query.limit));
    if (query.search) params.set("search", query.search);
    if (query.status) params.set("status", query.status);
    if (query.workOrderId) params.set("workOrderId", query.workOrderId);
    if (query.priority) params.set("priority", query.priority);
    if (query.sortBy) params.set("sortBy", query.sortBy);
    if (query.sortOrder) params.set("sortOrder", query.sortOrder);
    const qs = params.toString();
    const envelope = (await erpRequestEnvelope<ProductionPlanListItemDto[]>(
      `/production-plans${qs ? `?${qs}` : ""}`,
      { method: "GET" },
    )) as PaginatedPlanningEnvelope<ProductionPlanListItemDto>;
    return { items: envelope.data, pagination: envelope.pagination };
  },

  create: (body: CreateProductionPlanRequest) =>
    erpRequest<ProductionPlanDetailDto>("/production-plans", {
      method: "POST",
      body,
    }),

  getById: (planId: string) =>
    erpRequest<ProductionPlanDetailDto>(`/production-plans/${encodeURIComponent(planId)}`, {
      method: "GET",
    }),

  cancel: (planId: string, body: CancelProductionPlanRequest) =>
    erpRequest<ProductionPlanDetailDto>(
      `/production-plans/${encodeURIComponent(planId)}/cancel`,
      { method: "POST", body },
    ),

  listRevisions: (planId: string) =>
    erpRequest<PlanRevisionSummaryDto[]>(
      `/production-plans/${encodeURIComponent(planId)}/revisions`,
      { method: "GET" },
    ),

  getRevisionById: (planId: string, revId: string) =>
    erpRequest<PlanRevisionDetailDto>(
      `/production-plans/${encodeURIComponent(planId)}/revisions/${encodeURIComponent(revId)}`,
      { method: "GET" },
    ),

  createRevision: (planId: string, body: CreatePlanRevisionRequest) =>
    erpRequest<PlanRevisionDetailDto>(
      `/production-plans/${encodeURIComponent(planId)}/revisions`,
      { method: "POST", body },
    ),

  updateRevision: (planId: string, revId: string, body: UpdatePlanRevisionRequest) =>
    erpRequest<PlanRevisionDetailDto>(
      `/production-plans/${encodeURIComponent(planId)}/revisions/${encodeURIComponent(revId)}`,
      { method: "PATCH", body },
    ),

  abandonDraftRevision: (planId: string, revId: string, body: CancelProductionPlanRequest) =>
    erpRequest<ProductionPlanDetailDto>(
      `/production-plans/${encodeURIComponent(planId)}/revisions/${encodeURIComponent(revId)}`,
      { method: "DELETE", body },
    ),

  findEligibleMachines: (planId: string, revId: string, body: EligibleMachinesRequest = {}) =>
    erpRequest<EligibleMachinesResultDto>(
      `/production-plans/${encodeURIComponent(planId)}/revisions/${encodeURIComponent(revId)}/eligible-machines`,
      { method: "POST", body },
    ),

  validateRevision: (planId: string, revId: string) =>
    erpRequest<PlanValidationResultDto>(
      `/production-plans/${encodeURIComponent(planId)}/revisions/${encodeURIComponent(revId)}/validate`,
      { method: "POST" },
    ),

  releaseRevision: (planId: string, revId: string, body?: ReleasePlanRevisionRequest) =>
    erpRequest<ProductionPlanDetailDto>(
      `/production-plans/${encodeURIComponent(planId)}/revisions/${encodeURIComponent(revId)}/release`,
      { method: "POST", ...(body !== undefined ? { body } : {}) },
    ),

  addOperation: (planId: string, revId: string, body: CreateOperationRequest) =>
    erpRequest<ProductionOperationDto>(
      `/production-plans/${encodeURIComponent(planId)}/revisions/${encodeURIComponent(revId)}/operations`,
      { method: "POST", body },
    ),

  updateOperation: (planId: string, revId: string, opId: string, body: UpdateOperationRequest) =>
    erpRequest<ProductionOperationDto>(
      `/production-plans/${encodeURIComponent(planId)}/revisions/${encodeURIComponent(revId)}/operations/${encodeURIComponent(opId)}`,
      { method: "PATCH", body },
    ),

  removeOperation: (planId: string, revId: string, opId: string) =>
    erpRequest<{ removedOperationId: string; remainingCount: number }>(
      `/production-plans/${encodeURIComponent(planId)}/revisions/${encodeURIComponent(revId)}/operations/${encodeURIComponent(opId)}`,
      { method: "DELETE" },
    ),

  reorderOperations: (planId: string, revId: string, body: ReorderOperationsRequest) =>
    erpRequest<ProductionOperationDto[]>(
      `/production-plans/${encodeURIComponent(planId)}/revisions/${encodeURIComponent(revId)}/operations/reorder`,
      { method: "PATCH", body },
    ),

  addToolRequirement: (
    planId: string,
    revId: string,
    opId: string,
    body: CreateToolRequirementRequest,
  ) =>
    erpRequest<OperationToolRequirementDto>(
      `/production-plans/${encodeURIComponent(planId)}/revisions/${encodeURIComponent(revId)}/operations/${encodeURIComponent(opId)}/tool-requirements`,
      { method: "POST", body },
    ),

  updateToolRequirement: (
    planId: string,
    revId: string,
    opId: string,
    reqId: string,
    body: UpdateToolRequirementRequest,
  ) =>
    erpRequest<OperationToolRequirementDto>(
      `/production-plans/${encodeURIComponent(planId)}/revisions/${encodeURIComponent(revId)}/operations/${encodeURIComponent(opId)}/tool-requirements/${encodeURIComponent(reqId)}`,
      { method: "PATCH", body },
    ),

  removeToolRequirement: (planId: string, revId: string, opId: string, reqId: string) =>
    erpRequest<{ removedToolRequirementId: string; remainingCount: number }>(
      `/production-plans/${encodeURIComponent(planId)}/revisions/${encodeURIComponent(revId)}/operations/${encodeURIComponent(opId)}/tool-requirements/${encodeURIComponent(reqId)}`,
      { method: "DELETE" },
    ),

  listBatches: (planId: string) =>
    erpRequest<PlanBatchListResult>(
      `/production-plans/${encodeURIComponent(planId)}/batches`,
      { method: "GET" },
    ),

  createBatch: (planId: string, body: CreateProductionBatchRequest) =>
    erpRequest<CreateProductionBatchResult>(
      `/production-plans/${encodeURIComponent(planId)}/batches`,
      { method: "POST", body },
    ),
};
