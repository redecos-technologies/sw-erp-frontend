import type {
  AdjustToolLifeRequest,
  ApiErrorEnvelope,
  ApiSuccessEnvelope,
  ApiValidationDetail,
  AuthenticationOptionsResponse,
  AuthenticationVerifyRequest,
  AuthenticationVerifyResponse,
  AuthMeDto,
  ChangePasswordRequest,
  ChangePasswordResponse,
  CompanyDto,
  ConsumeToolLifeRequest,
  CreateCustomerRequest,
  CreateMachineRequest,
  CreateMaintenanceRequest,
  CreateToolRequest,
  CreateToolResharpeningRequest,
  CreateUserRequest,
  CustomerDetailDto,
  CustomerListItemDto,
  CustomerListPagination,
  CustomerListResponse,
  DeviceSummaryDto,
  EnrollmentSessionRequest,
  EnrollmentSessionResponse,
  ListCustomersQuery,
  ListDevicesQuery,
  ListMachinesQuery,
  ListMaintenanceQuery,
  ListStatusHistoryQuery,
  ListToolHistoryQuery,
  ListToolsQuery,
  LoginRequest,
  LoginResponse,
  LogoutAllResponse,
  LogoutResponse,
  MachineDetailDto,
  MachineListItemDto,
  MachineListResponse,
  MachineMaintenanceDto,
  MachineMaintenanceListResponse,
  MachineStatusHistoryDto,
  MachineStatusHistoryListResponse,
  RefreshResponse,
  RegisterCompanyRequest,
  RegisterCompanyResponse,
  RegistrationOptionsRequest,
  RegistrationOptionsResponse,
  RegistrationVerifyRequest,
  RegistrationVerifyResponse,
  RestoreMachineRequest,
  RevokeSessionResponse,
  SessionDto,
  ToolDetailDto,
  ToolHistoryDto,
  ToolHistoryListResponse,
  ToolListItemDto,
  ToolListResponse,
  TransferOwnershipRequest,
  TransferOwnershipResponse,
  UpdateCompanyRequest,
  UpdateCustomerRequest,
  UpdateMachineRequest,
  UpdateMachineStatusRequest,
  UpdateMaintenanceRequest,
  UpdateToolConditionRequest,
  UpdateToolRequest,
  UpdateToolStatusRequest,
  UpdateUserRoleRequest,
  UserPublicRecord,
} from "@/types/api";

const defaultBaseUrl =
  typeof window !== "undefined" && import.meta.env.DEV ? "/api/v1" : "http://localhost:5000/api/v1";
const rawBaseUrl = (import.meta.env["VITE_API_BASE_URL"] as string | undefined) ?? defaultBaseUrl;
export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, "");

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string | undefined;
  readonly fieldErrors?: ApiValidationDetail[] | undefined;
  readonly details?: unknown;

  constructor(
    message: string,
    status: number,
    options?: {
      code?: string | undefined;
      fieldErrors?: ApiValidationDetail[] | undefined;
      details?: unknown;
    },
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = options?.code;
    this.fieldErrors = options?.fieldErrors;
    this.details = options?.details;
  }
}

const REFRESH_LEAD_TIME_MS = 60_000;
const REFRESH_RETRY_DELAY_MS = 15_000;

let accessToken: string | null = null;
let accessTokenExpiresAtMs: number | null = null;
let refreshPromise: Promise<RefreshResponse> | null = null;
let proactiveRefreshTimer: ReturnType<typeof setTimeout> | null = null;
let sessionInvalidatedHandler: ((reason: "expired" | "device_revoked") => void) | null = null;

function clearProactiveRefreshTimer() {
  if (proactiveRefreshTimer !== null) {
    clearTimeout(proactiveRefreshTimer);
    proactiveRefreshTimer = null;
  }
}

function getRefreshReason(err: ApiError): "expired" | "device_revoked" {
  const msg = err.message.toLowerCase();
  return msg.includes("revoked") && msg.includes("device") ? "device_revoked" : "expired";
}

function invalidateSessionOnAuthError(err: unknown) {
  if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
    const reason = getRefreshReason(err);
    setAccessToken(null);
    sessionInvalidatedHandler?.(reason);
  }
}

function scheduleProactiveRefresh(expiresInSeconds?: number) {
  clearProactiveRefreshTimer();
  if (typeof window === "undefined") return;
  if (typeof expiresInSeconds !== "number" || !Number.isFinite(expiresInSeconds) || expiresInSeconds <= 0) {
    return;
  }

  const ttlMs = expiresInSeconds * 1000;
  const leadMs = Math.min(REFRESH_LEAD_TIME_MS, Math.floor(ttlMs / 2));
  const delayMs = Math.max(1_000, ttlMs - leadMs);

  proactiveRefreshTimer = setTimeout(() => {
    proactiveRefreshTimer = null;
    if (!accessToken) return;
    void refreshWithLock().catch((err) => {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        invalidateSessionOnAuthError(err);
        return;
      }
      // Transient network or 5xx failure: retry shortly while token/cookie may still recover
      if (accessToken) {
        proactiveRefreshTimer = setTimeout(() => {
          proactiveRefreshTimer = null;
          if (!accessToken) return;
          void refreshWithLock().catch((retryErr) => {
            invalidateSessionOnAuthError(retryErr);
          });
        }, REFRESH_RETRY_DELAY_MS);
      }
    });
  }, delayMs);
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function getAccessTokenExpiresAt(): number | null {
  return accessTokenExpiresAtMs;
}

export function isAccessTokenExpiringSoon(leadMs = REFRESH_LEAD_TIME_MS): boolean {
  if (!accessToken || accessTokenExpiresAtMs === null) return false;
  return Date.now() >= accessTokenExpiresAtMs - leadMs;
}

export function setAccessToken(token: string | null, expiresInSeconds?: number) {
  accessToken = token;
  if (!token) {
    accessTokenExpiresAtMs = null;
    clearProactiveRefreshTimer();
    return;
  }

  if (typeof expiresInSeconds === "number" && Number.isFinite(expiresInSeconds) && expiresInSeconds > 0) {
    accessTokenExpiresAtMs = Date.now() + expiresInSeconds * 1000;
    scheduleProactiveRefresh(expiresInSeconds);
  } else {
    accessTokenExpiresAtMs = null;
    clearProactiveRefreshTimer();
  }
}

export function setSessionInvalidatedHandler(
  handler: ((reason: "expired" | "device_revoked") => void) | null,
) {
  sessionInvalidatedHandler = handler;
}

export function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${encodeURIComponent(name)}=`;
  const cookies = document.cookie ? document.cookie.split(";") : [];
  for (const raw of cookies) {
    const trimmed = raw.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

function getCsrfHeaders(): Record<string, string> {
  const csrf = getCookie("sw_erp_csrf_token");
  return csrf ? { "X-CSRF-Token": csrf } : {};
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  let payload: Partial<ApiErrorEnvelope> | null = null;
  try {
    payload = (await res.json()) as Partial<ApiErrorEnvelope>;
  } catch {
    // Response is not JSON
  }

  const errObj = payload?.error;
  const message = errObj?.message ?? res.statusText ?? `Request failed with status ${res.status}`;
  const details = errObj?.details;
  let code: string | undefined;
  let fieldErrors: ApiValidationDetail[] | undefined;

  if (Array.isArray(details)) {
    fieldErrors = details;
  } else if (details && typeof details === "object" && "code" in details && typeof details.code === "string") {
    code = details.code;
  }

  return new ApiError(message, res.status, { code, fieldErrors, details });
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  auth?: "erp" | "none" | "bearer";
  bearerToken?: string | null | undefined;
  includeCsrf?: boolean;
  retryOn401?: boolean;
}

async function requestEnvelope<T>(path: string, options: RequestOptions = {}): Promise<ApiSuccessEnvelope<T>> {
  const {
    method = "GET",
    body,
    auth = "erp",
    bearerToken,
    includeCsrf = false,
    retryOn401 = auth === "erp",
  } = options;

  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  let sentToken: string | null = null;
  if (auth === "erp") {
    if (!bearerToken && accessToken && isAccessTokenExpiringSoon(5_000)) {
      try {
        await refreshWithLock();
      } catch (refreshErr) {
        invalidateSessionOnAuthError(refreshErr);
        throw refreshErr;
      }
    }
    const token = bearerToken ?? accessToken;
    if (token) {
      sentToken = token;
      headers["Authorization"] = `Bearer ${token}`;
    }
  } else if (auth === "bearer" && bearerToken) {
    sentToken = bearerToken;
    headers["Authorization"] = `Bearer ${bearerToken}`;
  }

  if (includeCsrf) {
    Object.assign(headers, getCsrfHeaders());
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    credentials: "include",
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (res.status === 401 && retryOn401) {
    let nextToken: string;
    if (!bearerToken && accessToken && accessToken !== sentToken) {
      nextToken = accessToken;
    } else {
      try {
        const refreshed = await refreshWithLock();
        nextToken = refreshed.accessToken;
      } catch (refreshErr) {
        invalidateSessionOnAuthError(refreshErr);
        throw refreshErr;
      }
    }

    const retryHeaders = { ...headers, Authorization: `Bearer ${nextToken}` };
    const retryRes = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: retryHeaders,
      credentials: "include",
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    if (!retryRes.ok) {
      const retryErr = await parseErrorResponse(retryRes);
      if (retryErr.status === 401) {
        invalidateSessionOnAuthError(retryErr);
      }
      throw retryErr;
    }
    return (await retryRes.json()) as ApiSuccessEnvelope<T>;
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  return (await res.json()) as ApiSuccessEnvelope<T>;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const envelope = await requestEnvelope<T>(path, options);
  return envelope.data;
}

async function executeRefreshRequest(): Promise<RefreshResponse> {
  const run = () =>
    request<RefreshResponse>("/auth/refresh", {
      method: "POST",
      auth: "none",
      includeCsrf: true,
      retryOn401: false,
    }).then((data) => {
      setAccessToken(data.accessToken, data.expiresIn);
      return data;
    });

  if (typeof navigator !== "undefined" && typeof navigator.locks?.request === "function") {
    return await navigator.locks.request("swerp_token_refresh", () => run());
  }

  return await run();
}

export async function refreshWithLock(): Promise<RefreshResponse> {
  if (!refreshPromise) {
    refreshPromise = executeRefreshRequest().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export const healthApi = {
  check: () => requestEnvelope<undefined>("/health", { auth: "none", retryOn401: false }),
};

export const authApi = {
  register: (body: RegisterCompanyRequest) =>
    request<RegisterCompanyResponse>("/auth/register", {
      method: "POST",
      body,
      auth: "none",
      retryOn401: false,
    }),

  login: (body: LoginRequest) =>
    request<LoginResponse>("/auth/login", {
      method: "POST",
      body,
      auth: "none",
      retryOn401: false,
    }),

  refresh: () => refreshWithLock(),

  logout: () =>
    request<LogoutResponse>("/auth/logout", {
      method: "POST",
      auth: accessToken ? "erp" : "none",
      includeCsrf: true,
      retryOn401: false,
    }),

  logoutAll: () =>
    request<LogoutAllResponse>("/auth/logout-all", {
      method: "POST",
      auth: "erp",
    }),

  changePassword: (body: ChangePasswordRequest) =>
    request<ChangePasswordResponse>("/auth/change-password", {
      method: "POST",
      body,
      auth: "erp",
    }),

  me: () =>
    request<AuthMeDto>("/auth/me", {
      method: "GET",
      auth: "erp",
    }),
};

export const devicesApi = {
  createEnrollmentSession: (body: EnrollmentSessionRequest) =>
    request<EnrollmentSessionResponse>("/devices/enrollment/session", {
      method: "POST",
      body,
      auth: "none",
      retryOn401: false,
    }),

  register: (body?: RegistrationOptionsRequest, token?: string | null) =>
    request<RegistrationOptionsResponse>("/devices/register", {
      method: "POST",
      body: body ?? {},
      auth: token ? "bearer" : "erp",
      bearerToken: token,
      retryOn401: !token,
    }),

  getRegistrationOptions: (body?: RegistrationOptionsRequest, token?: string | null) =>
    request<RegistrationOptionsResponse>("/devices/register/options", {
      method: "POST",
      body: body ?? {},
      auth: token ? "bearer" : "erp",
      bearerToken: token,
      retryOn401: !token,
    }),

  verifyRegistration: (body: RegistrationVerifyRequest, token?: string | null) =>
    request<RegistrationVerifyResponse>("/devices/register/verify", {
      method: "POST",
      body,
      auth: token ? "bearer" : "erp",
      bearerToken: token,
      retryOn401: !token,
    }),

  getAuthenticationOptions: (authChallengeToken: string) =>
    request<AuthenticationOptionsResponse>("/devices/authenticate/options", {
      method: "POST",
      auth: "bearer",
      bearerToken: authChallengeToken,
      retryOn401: false,
    }),

  verifyAuthentication: (body: AuthenticationVerifyRequest, authChallengeToken: string) =>
    request<AuthenticationVerifyResponse>("/devices/authenticate/verify", {
      method: "POST",
      body,
      auth: "bearer",
      bearerToken: authChallengeToken,
      retryOn401: false,
    }),

  listPending: () =>
    request<DeviceSummaryDto[]>("/devices/pending", {
      method: "GET",
      auth: "erp",
    }),

  list: (query?: ListDevicesQuery) => {
    const params = new URLSearchParams();
    if (query?.status) params.set("status", query.status);
    if (query?.userId) params.set("userId", query.userId);
    const qs = params.toString();
    return request<DeviceSummaryDto[]>(`/devices${qs ? `?${qs}` : ""}`, {
      method: "GET",
      auth: "erp",
    });
  },

  getById: (id: string) =>
    request<DeviceSummaryDto>(`/devices/${encodeURIComponent(id)}`, {
      method: "GET",
      auth: "erp",
    }),

  approve: (id: string) =>
    request<DeviceSummaryDto>(`/devices/${encodeURIComponent(id)}/approve`, {
      method: "PATCH",
      auth: "erp",
    }),

  reject: (id: string) =>
    request<DeviceSummaryDto>(`/devices/${encodeURIComponent(id)}/reject`, {
      method: "PATCH",
      auth: "erp",
    }),

  revoke: (id: string) =>
    request<DeviceSummaryDto>(`/devices/${encodeURIComponent(id)}/revoke`, {
      method: "PATCH",
      auth: "erp",
    }),
};

export const sessionsApi = {
  list: () =>
    request<SessionDto[]>("/sessions", {
      method: "GET",
      auth: "erp",
    }),

  revoke: (id: string) =>
    request<RevokeSessionResponse>(`/sessions/${encodeURIComponent(id)}`, {
      method: "DELETE",
      auth: "erp",
    }),
};

export const companiesApi = {
  getMe: () =>
    request<CompanyDto>("/companies/me", {
      method: "GET",
      auth: "erp",
    }),

  updateMe: (body: UpdateCompanyRequest) =>
    request<CompanyDto>("/companies/me", {
      method: "PATCH",
      body,
      auth: "erp",
    }),
};

export const usersApi = {
  list: () =>
    request<UserPublicRecord[]>("/users", {
      method: "GET",
      auth: "erp",
    }),

  getById: (id: string) =>
    request<UserPublicRecord>(`/users/${encodeURIComponent(id)}`, {
      method: "GET",
      auth: "erp",
    }),

  create: (body: CreateUserRequest) =>
    request<UserPublicRecord>("/users", {
      method: "POST",
      body,
      auth: "erp",
    }),

  deactivate: (id: string) =>
    request<UserPublicRecord>(`/users/${encodeURIComponent(id)}/deactivate`, {
      method: "PATCH",
      auth: "erp",
    }),

  updateRole: (id: string, body: UpdateUserRoleRequest) =>
    request<UserPublicRecord>(`/users/${encodeURIComponent(id)}/role`, {
      method: "PATCH",
      body,
      auth: "erp",
    }),

  remove: (id: string) =>
    request<null>(`/users/${encodeURIComponent(id)}`, {
      method: "DELETE",
      auth: "erp",
    }),

  transferOwnership: (body: TransferOwnershipRequest) =>
    request<TransferOwnershipResponse>("/users/transfer-ownership", {
      method: "POST",
      body,
      auth: "erp",
    }),
};

interface PaginatedApiEnvelope<T> extends ApiSuccessEnvelope<T[]> {
  pagination: CustomerListPagination;
}

export const customersApi = {
  list: async (query?: ListCustomersQuery): Promise<CustomerListResponse> => {
    const params = new URLSearchParams();
    if (query?.page !== undefined) params.set("page", String(query.page));
    if (query?.limit !== undefined) params.set("limit", String(query.limit));
    if (query?.search) params.set("search", query.search);
    if (query?.status) params.set("status", query.status);
    if (query?.customerType) params.set("customerType", query.customerType);
    if (query?.city) params.set("city", query.city);
    if (query?.state) params.set("state", query.state);
    if (query?.gstin) params.set("gstin", query.gstin);
    if (query?.sortBy) params.set("sortBy", query.sortBy);
    if (query?.sortOrder) params.set("sortOrder", query.sortOrder);
    const qs = params.toString();
    const envelope = (await requestEnvelope<CustomerListItemDto[]>(
      `/customers${qs ? `?${qs}` : ""}`,
      {
        method: "GET",
        auth: "erp",
      },
    )) as PaginatedApiEnvelope<CustomerListItemDto>;
    return {
      items: envelope.data,
      pagination: envelope.pagination,
    };
  },

  getById: (id: string) =>
    request<CustomerDetailDto>(`/customers/${encodeURIComponent(id)}`, {
      method: "GET",
      auth: "erp",
    }),

  create: (body: CreateCustomerRequest) =>
    request<CustomerDetailDto>("/customers", {
      method: "POST",
      body,
      auth: "erp",
    }),

  update: (id: string, body: UpdateCustomerRequest) =>
    request<CustomerDetailDto>(`/customers/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body,
      auth: "erp",
    }),

  archive: async (id: string): Promise<void> => {
    await requestEnvelope<undefined>(`/customers/${encodeURIComponent(id)}`, {
      method: "DELETE",
      auth: "erp",
    });
  },
};

export const machinesApi = {
  list: async (query?: ListMachinesQuery): Promise<MachineListResponse> => {
    const params = new URLSearchParams();
    if (query?.page !== undefined) params.set("page", String(query.page));
    if (query?.limit !== undefined) params.set("limit", String(query.limit));
    if (query?.search) params.set("search", query.search);
    if (query?.machineType) params.set("machineType", query.machineType);
    if (query?.machineCategory) params.set("machineCategory", query.machineCategory);
    if (query?.manufacturer) params.set("manufacturer", query.manufacturer);
    if (query?.locationName) params.set("locationName", query.locationName);
    if (query?.status) params.set("status", query.status);
    if (query?.includeArchived !== undefined) {
      params.set("includeArchived", String(query.includeArchived));
    }
    if (query?.sortBy) params.set("sortBy", query.sortBy);
    if (query?.sortOrder) params.set("sortOrder", query.sortOrder);
    const qs = params.toString();
    const envelope = (await requestEnvelope<MachineListItemDto[]>(
      `/machines${qs ? `?${qs}` : ""}`,
      {
        method: "GET",
        auth: "erp",
      },
    )) as PaginatedApiEnvelope<MachineListItemDto>;
    return {
      items: envelope.data,
      pagination: envelope.pagination,
    };
  },

  getById: (id: string) =>
    request<MachineDetailDto>(`/machines/${encodeURIComponent(id)}`, {
      method: "GET",
      auth: "erp",
    }),

  create: (body: CreateMachineRequest) =>
    request<MachineDetailDto>("/machines", {
      method: "POST",
      body,
      auth: "erp",
    }),

  update: (id: string, body: UpdateMachineRequest) =>
    request<MachineDetailDto>(`/machines/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body,
      auth: "erp",
    }),

  archive: async (id: string): Promise<void> => {
    await requestEnvelope<undefined>(`/machines/${encodeURIComponent(id)}`, {
      method: "DELETE",
      auth: "erp",
    });
  },

  restore: (id: string, body?: RestoreMachineRequest) =>
    request<MachineDetailDto>(`/machines/${encodeURIComponent(id)}/restore`, {
      method: "PATCH",
      body: body ?? {},
      auth: "erp",
    }),

  updateStatus: (id: string, body: UpdateMachineStatusRequest) =>
    request<MachineDetailDto>(`/machines/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body,
      auth: "erp",
    }),

  listStatusHistory: async (
    id: string,
    query?: ListStatusHistoryQuery,
  ): Promise<MachineStatusHistoryListResponse> => {
    const params = new URLSearchParams();
    if (query?.page !== undefined) params.set("page", String(query.page));
    if (query?.limit !== undefined) params.set("limit", String(query.limit));
    if (query?.sortOrder) params.set("sortOrder", query.sortOrder);
    const qs = params.toString();
    const envelope = (await requestEnvelope<MachineStatusHistoryDto[]>(
      `/machines/${encodeURIComponent(id)}/status-history${qs ? `?${qs}` : ""}`,
      {
        method: "GET",
        auth: "erp",
      },
    )) as PaginatedApiEnvelope<MachineStatusHistoryDto>;
    return {
      items: envelope.data,
      pagination: envelope.pagination,
    };
  },

  listMaintenance: async (
    id: string,
    query?: ListMaintenanceQuery,
  ): Promise<MachineMaintenanceListResponse> => {
    const params = new URLSearchParams();
    if (query?.page !== undefined) params.set("page", String(query.page));
    if (query?.limit !== undefined) params.set("limit", String(query.limit));
    if (query?.maintenanceType) params.set("maintenanceType", query.maintenanceType);
    if (query?.status) params.set("status", query.status);
    if (query?.fromDate) params.set("fromDate", query.fromDate);
    if (query?.toDate) params.set("toDate", query.toDate);
    if (query?.sortOrder) params.set("sortOrder", query.sortOrder);
    const qs = params.toString();
    const envelope = (await requestEnvelope<MachineMaintenanceDto[]>(
      `/machines/${encodeURIComponent(id)}/maintenance${qs ? `?${qs}` : ""}`,
      {
        method: "GET",
        auth: "erp",
      },
    )) as PaginatedApiEnvelope<MachineMaintenanceDto>;
    return {
      items: envelope.data,
      pagination: envelope.pagination,
    };
  },

  getMaintenanceById: (id: string, maintenanceId: string) =>
    request<MachineMaintenanceDto>(
      `/machines/${encodeURIComponent(id)}/maintenance/${encodeURIComponent(maintenanceId)}`,
      {
        method: "GET",
        auth: "erp",
      },
    ),

  createMaintenance: (id: string, body: CreateMaintenanceRequest) =>
    request<MachineMaintenanceDto>(`/machines/${encodeURIComponent(id)}/maintenance`, {
      method: "POST",
      body,
      auth: "erp",
    }),

  updateMaintenance: (id: string, maintenanceId: string, body: UpdateMaintenanceRequest) =>
    request<MachineMaintenanceDto>(
      `/machines/${encodeURIComponent(id)}/maintenance/${encodeURIComponent(maintenanceId)}`,
      {
        method: "PATCH",
        body,
        auth: "erp",
      },
    ),
};

function buildToolHistoryQueryString(query?: ListToolHistoryQuery): string {
  const params = new URLSearchParams();
  if (query?.page !== undefined) params.set("page", String(query.page));
  if (query?.limit !== undefined) params.set("limit", String(query.limit));
  if (query?.eventType) params.set("eventType", query.eventType);
  if (query?.fromDate) params.set("fromDate", query.fromDate);
  if (query?.toDate) params.set("toDate", query.toDate);
  if (query?.sortOrder) params.set("sortOrder", query.sortOrder);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export const toolsApi = {
  list: async (query?: ListToolsQuery): Promise<ToolListResponse> => {
    const params = new URLSearchParams();
    if (query?.page !== undefined) params.set("page", String(query.page));
    if (query?.limit !== undefined) params.set("limit", String(query.limit));
    if (query?.search) params.set("search", query.search);
    if (query?.subType) params.set("subType", query.subType);
    if (query?.substrate) params.set("substrate", query.substrate);
    if (query?.coating) params.set("coating", query.coating);
    if (query?.coolant) params.set("coolant", query.coolant);
    if (query?.isoGroup) params.set("isoGroup", query.isoGroup);
    if (query?.toolCondition) params.set("toolCondition", query.toolCondition);
    if (query?.status) params.set("status", query.status);
    if (query?.lifeStatus) params.set("lifeStatus", query.lifeStatus);
    if (query?.lowLifeHoursThreshold !== undefined) {
      params.set("lowLifeHoursThreshold", String(query.lowLifeHoursThreshold));
    }
    if (query?.includeArchived !== undefined) {
      params.set("includeArchived", String(query.includeArchived));
    }
    if (query?.sortBy) params.set("sortBy", query.sortBy);
    if (query?.sortOrder) params.set("sortOrder", query.sortOrder);
    const qs = params.toString();
    const envelope = (await requestEnvelope<ToolListItemDto[]>(
      `/tools${qs ? `?${qs}` : ""}`,
      { method: "GET", auth: "erp" },
    )) as PaginatedApiEnvelope<ToolListItemDto>;
    return { items: envelope.data, pagination: envelope.pagination };
  },

  getById: (id: string) =>
    request<ToolDetailDto>(`/tools/${encodeURIComponent(id)}`, { method: "GET", auth: "erp" }),

  create: (body: CreateToolRequest) =>
    request<ToolDetailDto>("/tools", { method: "POST", body, auth: "erp" }),

  update: (id: string, body: UpdateToolRequest) =>
    request<ToolDetailDto>(`/tools/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body,
      auth: "erp",
    }),

  retire: async (id: string): Promise<void> => {
    await requestEnvelope<undefined>(`/tools/${encodeURIComponent(id)}`, {
      method: "DELETE",
      auth: "erp",
    });
  },

  updateCondition: (id: string, body: UpdateToolConditionRequest) =>
    request<ToolDetailDto>(`/tools/${encodeURIComponent(id)}/condition`, {
      method: "PATCH",
      body,
      auth: "erp",
    }),

  updateStatus: (id: string, body: UpdateToolStatusRequest) =>
    request<ToolDetailDto>(`/tools/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body,
      auth: "erp",
    }),

  consumeLife: (id: string, body: ConsumeToolLifeRequest) =>
    request<{ tool: ToolDetailDto; historyEntry: ToolHistoryDto }>(
      `/tools/${encodeURIComponent(id)}/life/consume`,
      { method: "POST", body, auth: "erp" },
    ),

  adjustLife: (id: string, body: AdjustToolLifeRequest) =>
    request<{ tool: ToolDetailDto; historyEntry: ToolHistoryDto }>(
      `/tools/${encodeURIComponent(id)}/life/adjustments`,
      { method: "POST", body, auth: "erp" },
    ),

  listLifeHistory: async (
    id: string,
    query?: ListToolHistoryQuery,
  ): Promise<ToolHistoryListResponse> => {
    const qs = buildToolHistoryQueryString(query);
    const envelope = (await requestEnvelope<ToolHistoryDto[]>(
      `/tools/${encodeURIComponent(id)}/life/history${qs}`,
      { method: "GET", auth: "erp" },
    )) as PaginatedApiEnvelope<ToolHistoryDto>;
    return { items: envelope.data, pagination: envelope.pagination };
  },

  createResharpening: (id: string, body: CreateToolResharpeningRequest) =>
    request<{ tool: ToolDetailDto; historyEntry: ToolHistoryDto }>(
      `/tools/${encodeURIComponent(id)}/resharpening`,
      { method: "POST", body, auth: "erp" },
    ),

  listResharpeningHistory: async (
    id: string,
    query?: ListToolHistoryQuery,
  ): Promise<ToolHistoryListResponse> => {
    const qs = buildToolHistoryQueryString(query);
    const envelope = (await requestEnvelope<ToolHistoryDto[]>(
      `/tools/${encodeURIComponent(id)}/resharpening-history${qs}`,
      { method: "GET", auth: "erp" },
    )) as PaginatedApiEnvelope<ToolHistoryDto>;
    return { items: envelope.data, pagination: envelope.pagination };
  },

  listHistory: async (
    id: string,
    query?: ListToolHistoryQuery,
  ): Promise<ToolHistoryListResponse> => {
    const qs = buildToolHistoryQueryString(query);
    const envelope = (await requestEnvelope<ToolHistoryDto[]>(
      `/tools/${encodeURIComponent(id)}/history${qs}`,
      { method: "GET", auth: "erp" },
    )) as PaginatedApiEnvelope<ToolHistoryDto>;
    return { items: envelope.data, pagination: envelope.pagination };
  },
};

