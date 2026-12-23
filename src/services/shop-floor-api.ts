import { erpRequest, erpRequestEnvelope } from "@/lib/api-client";
import type { ApiSuccessEnvelope, CustomerListPagination } from "@/types/api";
import type {
  ListShopFloorBatchesQuery,
  ListShopFloorMachinesQuery,
  ShopFloorBatchDetailDto,
  ShopFloorBatchListResponse,
  ShopFloorBatchQueueItemDto,
  ShopFloorMachineAvailabilityListResponse,
  ShopFloorSummaryDto,
} from "@/types/shop-floor";

interface PaginatedShopFloorEnvelope<T> extends ApiSuccessEnvelope<T[]> {
  pagination: CustomerListPagination;
}

function buildQueryString(params: Record<string, string | number | boolean | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") {
      qs.set(k, String(v));
    }
  }
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : "";
}

export const shopFloorApi = {
  getSummary: (): Promise<ShopFloorSummaryDto> =>
    erpRequest<ShopFloorSummaryDto>("/shop-floor/summary", { method: "GET" }),

  listBatches: async (query: ListShopFloorBatchesQuery = {}): Promise<ShopFloorBatchListResponse> => {
    const qs = buildQueryString({
      page: query.page,
      limit: query.limit,
      search: query.search,
      status: query.status,
      priority: query.priority,
      dueFrom: query.dueFrom,
      dueTo: query.dueTo,
      overdueOnly: query.overdueOnly ? "true" : undefined,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });
    const env = (await erpRequestEnvelope<ShopFloorBatchQueueItemDto[]>(
      `/shop-floor/batches${qs}`,
      { method: "GET" },
    )) as PaginatedShopFloorEnvelope<ShopFloorBatchQueueItemDto>;
    return { items: env.data, pagination: env.pagination };
  },

  getBatchById: (batchId: string): Promise<ShopFloorBatchDetailDto> =>
    erpRequest<ShopFloorBatchDetailDto>(`/shop-floor/batches/${encodeURIComponent(batchId)}`, {
      method: "GET",
    }),

  listMachines: (
    query: ListShopFloorMachinesQuery = {},
  ): Promise<ShopFloorMachineAvailabilityListResponse> => {
    const qs = buildQueryString({
      search: query.search,
      status: query.status,
      subtype: query.subtype,
    });
    return erpRequest<ShopFloorMachineAvailabilityListResponse>(`/shop-floor/machines${qs}`, {
      method: "GET",
    });
  },
};
