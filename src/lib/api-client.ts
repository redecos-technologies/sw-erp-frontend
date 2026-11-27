import type {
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
  CreateUserRequest,
  DeviceSummaryDto,
  EnrollmentSessionRequest,
  EnrollmentSessionResponse,
  ListDevicesQuery,
  LoginRequest,
  LoginResponse,
  LogoutAllResponse,
  LogoutResponse,
  RefreshResponse,
  RegisterCompanyRequest,
  RegisterCompanyResponse,
  RegistrationOptionsRequest,
  RegistrationOptionsResponse,
  RegistrationVerifyRequest,
  RegistrationVerifyResponse,
  RevokeSessionResponse,
  SessionDto,
  TransferOwnershipRequest,
  TransferOwnershipResponse,
  UpdateCompanyRequest,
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

let accessToken: string | null = null;
let refreshPromise: Promise<RefreshResponse> | null = null;
let sessionInvalidatedHandler: ((reason: "expired" | "device_revoked") => void) | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null) {
  accessToken = token;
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

  if (auth === "erp") {
    const token = bearerToken ?? accessToken;
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  } else if (auth === "bearer" && bearerToken) {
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
    try {
      const refreshed = await refreshWithLock();
      const retryHeaders = { ...headers, Authorization: `Bearer ${refreshed.accessToken}` };
      const retryRes = await fetch(`${API_BASE_URL}${path}`, {
        method,
        headers: retryHeaders,
        credentials: "include",
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
      if (!retryRes.ok) {
        throw await parseErrorResponse(retryRes);
      }
      return (await retryRes.json()) as ApiSuccessEnvelope<T>;
    } catch (refreshErr) {
      if (refreshErr instanceof ApiError && (refreshErr.status === 401 || refreshErr.status === 403)) {
        const msg = refreshErr.message.toLowerCase();
        const reason = msg.includes("revoked") && msg.includes("device") ? "device_revoked" : "expired";
        setAccessToken(null);
        sessionInvalidatedHandler?.(reason);
      }
      throw refreshErr;
    }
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

export async function refreshWithLock(): Promise<RefreshResponse> {
  if (!refreshPromise) {
    refreshPromise = request<RefreshResponse>("/auth/refresh", {
      method: "POST",
      auth: "none",
      includeCsrf: true,
      retryOn401: false,
    })
      .then((data) => {
        setAccessToken(data.accessToken);
        return data;
      })
      .finally(() => {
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

