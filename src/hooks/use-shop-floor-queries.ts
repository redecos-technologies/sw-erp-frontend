import { useQuery } from "@tanstack/react-query";
import { useErp } from "@/context/erp-context";
import { ApiError } from "@/lib/api-client";
import { shopFloorApi } from "@/services/shop-floor-api";
import type { Role } from "@/types/erp";
import type {
  ListShopFloorBatchesQuery,
  ListShopFloorMachinesQuery,
  ShopFloorBatchDetailDto,
  ShopFloorBatchListResponse,
  ShopFloorMachineAvailabilityListResponse,
  ShopFloorSummaryDto,
} from "@/types/shop-floor";

const SHOP_FLOOR_ACCESS_ROLES: readonly Role[] = ["owner", "admin", "shopfloor"];
const SHOP_FLOOR_STALE_TIME_MS = 15_000;

function hasPermissionClaim(permissions: readonly string[] | undefined, claim: string): boolean {
  if (!permissions) return true;
  return permissions.includes(claim);
}

export function canAccessShopFloorWorkspace(
  role: Role,
  permissions?: readonly string[],
): boolean {
  return (
    SHOP_FLOOR_ACCESS_ROLES.includes(role) &&
    hasPermissionClaim(permissions, "shop_floor:execute") &&
    hasPermissionClaim(permissions, "production_batch:read")
  );
}

function shouldRetryShopFloorQuery(failureCount: number, error: unknown): boolean {
  if (
    error instanceof ApiError &&
    (error.status === 401 || error.status === 403 || error.status === 404)
  ) {
    return false;
  }
  return failureCount < 2;
}

export const shopFloorKeys = {
  all: ["erp", "shop-floor"] as const,
  summary: () => ["erp", "shop-floor", "summary"] as const,
  batchesRoot: ["erp", "shop-floor", "batches"] as const,
  batches: (query?: ListShopFloorBatchesQuery) =>
    ["erp", "shop-floor", "batches", query ?? {}] as const,
  detail: (batchId: string) => ["erp", "shop-floor", "batch-detail", batchId] as const,
  machinesRoot: ["erp", "shop-floor", "machines"] as const,
  machines: (query?: ListShopFloorMachinesQuery) =>
    ["erp", "shop-floor", "machines", query ?? {}] as const,
};

export function useShopFloorSummaryQuery(options?: { enabled?: boolean }) {
  const { isAuthenticated, role, authUser } = useErp();
  const canRead = canAccessShopFloorWorkspace(role, authUser?.permissions);
  const enabled = (options?.enabled ?? true) && isAuthenticated && canRead;

  return useQuery<ShopFloorSummaryDto>({
    queryKey: shopFloorKeys.summary(),
    queryFn: () => shopFloorApi.getSummary(),
    enabled,
    staleTime: SHOP_FLOOR_STALE_TIME_MS,
    retry: shouldRetryShopFloorQuery,
  });
}

export function useShopFloorBatchesQuery(
  query: ListShopFloorBatchesQuery = {},
  options?: { enabled?: boolean },
) {
  const { isAuthenticated, role, authUser } = useErp();
  const canRead = canAccessShopFloorWorkspace(role, authUser?.permissions);
  const enabled = (options?.enabled ?? true) && isAuthenticated && canRead;

  return useQuery<ShopFloorBatchListResponse>({
    queryKey: shopFloorKeys.batches(query),
    queryFn: () => shopFloorApi.listBatches(query),
    enabled,
    staleTime: SHOP_FLOOR_STALE_TIME_MS,
    retry: shouldRetryShopFloorQuery,
  });
}

export function useShopFloorBatchDetailQuery(
  batchId: string | undefined,
  options?: { enabled?: boolean },
) {
  const { isAuthenticated, role, authUser } = useErp();
  const canRead = canAccessShopFloorWorkspace(role, authUser?.permissions);
  const enabled =
    (options?.enabled ?? true) && isAuthenticated && canRead && Boolean(batchId);

  return useQuery<ShopFloorBatchDetailDto>({
    queryKey: shopFloorKeys.detail(batchId ?? ""),
    queryFn: () => shopFloorApi.getBatchById(batchId!),
    enabled,
    staleTime: SHOP_FLOOR_STALE_TIME_MS,
    retry: shouldRetryShopFloorQuery,
  });
}

export function useShopFloorMachinesQuery(
  query: ListShopFloorMachinesQuery = {},
  options?: { enabled?: boolean },
) {
  const { isAuthenticated, role, authUser } = useErp();
  const canRead = canAccessShopFloorWorkspace(role, authUser?.permissions);
  const enabled = (options?.enabled ?? true) && isAuthenticated && canRead;

  return useQuery<ShopFloorMachineAvailabilityListResponse>({
    queryKey: shopFloorKeys.machines(query),
    queryFn: () => shopFloorApi.listMachines(query),
    enabled,
    staleTime: SHOP_FLOOR_STALE_TIME_MS,
    retry: shouldRetryShopFloorQuery,
  });
}
