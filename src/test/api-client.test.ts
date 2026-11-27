import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  API_BASE_URL,
  ApiError,
  authApi,
  companiesApi,
  devicesApi,
  healthApi,
  sessionsApi,
  setAccessToken,
  setSessionInvalidatedHandler,
  usersApi,
} from "@/lib/api-client";
import { arrayBufferToBase64Url, base64UrlToUint8Array } from "@/lib/webauthn";
import {
  mapDeviceDtoToDevice,
  mapSessionDtoToSession,
  mapUserRecordToErpUser,
  roleIdToRole,
  roleToRoleId,
} from "@/types/api";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("API client & mappers", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setAccessToken(null);
    setSessionInvalidatedHandler(null);
    document.cookie = "sw_erp_csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("maps permanent roleIds (1-6) symmetrically", () => {
    expect(roleIdToRole(1)).toBe("owner");
    expect(roleIdToRole(2)).toBe("admin");
    expect(roleIdToRole(3)).toBe("planner");
    expect(roleIdToRole(4)).toBe("shopfloor");
    expect(roleIdToRole(5)).toBe("qc");
    expect(roleIdToRole(6)).toBe("dispatch");
    expect(roleToRoleId("owner")).toBe(1);
    expect(roleToRoleId("dispatch")).toBe(6);
  });

  it("encodes and decodes base64url buffers losslessly", () => {
    const input = new Uint8Array([0, 1, 255, 128, 64, 63, 62]);
    const encoded = arrayBufferToBase64Url(input.buffer);
    expect(encoded).not.toMatch(/[+/=]/);
    const decoded = base64UrlToUint8Array(encoded);
    expect(Array.from(decoded)).toEqual(Array.from(input));
  });

  it("maps user, device, and session DTOs cleanly", () => {
    const user = mapUserRecordToErpUser({
      id: "u-1",
      companyId: "c-1",
      roleId: 5,
      email: null,
      username: "karthik.qc",
      fullName: "Karthik QC",
      isActive: true,
      lastLoginAt: null,
      createdAt: "2026-11-27T04:30:00.000Z",
      updatedAt: "2026-11-27T04:30:00.000Z",
    });
    expect(user.login).toBe("karthik.qc");
    expect(user.role).toBe("qc");
    expect(user.status).toBe("ACTIVE");
    expect(user.lastLogin).toBeNull();

    const device = mapDeviceDtoToDevice({
      id: "d-1",
      companyId: "c-1",
      userId: "u-1",
      credentialId: "cred-1",
      counter: 2,
      deviceName: "QC Tablet",
      authenticatorType: "singleDevice",
      credentialBackedUp: false,
      transports: ["internal"],
      status: "PENDING",
      trustedViaOnboarding: false,
      approvedBy: null,
      approvedAt: null,
      rejectedBy: null,
      rejectedAt: null,
      revokedBy: null,
      revokedAt: null,
      registeredAt: "2026-11-27T04:36:00.000Z",
      lastUsedAt: null,
      createdAt: "2026-11-27T04:36:00.000Z",
      updatedAt: "2026-11-27T04:36:00.000Z",
      user: {
        id: "u-1",
        fullName: "Karthik QC",
        email: null,
        username: "karthik.qc",
        roleId: 5,
        isActive: true,
      },
    });
    expect(device.name).toBe("QC Tablet");
    expect(device.role).toBe("qc");
    expect(device.authenticator).toBe("singleDevice (internal)");

    const session = mapSessionDtoToSession({
      id: "s-1",
      deviceId: "d-1",
      status: "ACTIVE",
      userAgent: "Mozilla/5.0 Chrome/131.0",
      ipAddress: "::1",
      lastActivityAt: "2026-11-27T04:36:10.000Z",
      expiresAt: "2026-12-04T04:36:10.000Z",
      createdAt: "2026-11-27T04:36:10.000Z",
      isCurrent: true,
      device: {
        id: "d-1",
        deviceName: "Owner MacBook Pro",
        authenticatorType: "singleDevice",
        status: "APPROVED",
      },
    });
    expect(session.device).toBe("Owner MacBook Pro");
    expect(session.browser).toBe("Chrome");
    expect(session.current).toBe(true);
  });

  it("parses operational and Zod validation errors into ApiError", async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      jsonResponse(
        {
          success: false,
          error: {
            message: "Device pending approval",
            details: { code: "DEVICE_PENDING_APPROVAL" },
          },
        },
        403,
      ),
    );

    await expect(authApi.login({ email: "a@b.com", password: "secret" })).rejects.toMatchObject({
      name: "ApiError",
      status: 403,
      code: "DEVICE_PENDING_APPROVAL",
      message: "Device pending approval",
    });

    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      jsonResponse(
        {
          success: false,
          error: {
            message: "Request validation failed",
            details: [{ path: "companySlug", message: "Invalid slug" }],
          },
        },
        422,
      ),
    );

    try {
      await authApi.register({
        companyName: "Test Co",
        companySlug: "bad",
        fullName: "Owner",
        email: "o@test.com",
        password: "Password1!",
      });
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      const apiErr = err as ApiError;
      expect(apiErr.status).toBe(422);
      expect(apiErr.fieldErrors).toEqual([{ path: "companySlug", message: "Invalid slug" }]);
    }
  });

  it("attaches X-CSRF-Token on refresh and retries 401 ERP calls once", async () => {
    document.cookie = "sw_erp_csrf_token=csrf-secret-123; path=/";
    setAccessToken("expired-token");

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ success: false, error: { message: "Expired" } }, 401))
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            accessToken: "fresh-token",
            expiresIn: 900,
            sessionId: "ses-1",
            deviceId: "dev-1",
            user: { id: "u-1", fullName: "Owner", roleId: 1 },
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            id: "c-1",
            name: "Precision Moulds",
            slug: "precision-moulds",
            industry: null,
            address: null,
            phone: null,
            email: null,
            isActive: true,
            createdAt: "2026-11-27T04:30:00.000Z",
            updatedAt: "2026-11-27T04:30:00.000Z",
          },
        }),
      );
    globalThis.fetch = fetchMock;

    const company = await companiesApi.getMe();
    expect(company.slug).toBe("precision-moulds");
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const refreshCall = fetchMock.mock.calls[1];
    expect(refreshCall?.[0]).toBe(`${API_BASE_URL}/auth/refresh`);
    const refreshHeaders = (refreshCall?.[1] as RequestInit).headers as Record<string, string>;
    expect(refreshHeaders["X-CSRF-Token"]).toBe("csrf-secret-123");

    const retryCall = fetchMock.mock.calls[2];
    const retryHeaders = (retryCall?.[1] as RequestInit).headers as Record<string, string>;
    expect(retryHeaders["Authorization"]).toBe("Bearer fresh-token");
  });

  it("invokes sessionInvalidatedHandler when refresh fails with 401", async () => {
    setAccessToken("expired-token");
    const invalidated = vi.fn();
    setSessionInvalidatedHandler(invalidated);

    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ success: false, error: { message: "Unauthorized" } }, 401))
      .mockResolvedValueOnce(
        jsonResponse({ success: false, error: { message: "Refresh token reuse detected" } }, 401),
      );

    await expect(authApi.me()).rejects.toBeInstanceOf(ApiError);
    expect(invalidated).toHaveBeenCalledWith("expired");
  });

  it("targets the documented paths and methods for health, devices, sessions, and users", async () => {
    setAccessToken("erp-jwt");
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(jsonResponse({ success: true, data: [] })),
    );
    globalThis.fetch = fetchMock;

    await healthApi.check();
    await devicesApi.list({ status: "PENDING", userId: "u-1" });
    await devicesApi.approve("d-1");
    await sessionsApi.revoke("s-1");
    await usersApi.deactivate("u-2");
    await usersApi.remove("u-3");

    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${API_BASE_URL}/health`);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`${API_BASE_URL}/devices?status=PENDING&userId=u-1`);
    expect(fetchMock.mock.calls[2]?.[0]).toBe(`${API_BASE_URL}/devices/d-1/approve`);
    expect((fetchMock.mock.calls[2]?.[1] as RequestInit).method).toBe("PATCH");
    expect(fetchMock.mock.calls[3]?.[0]).toBe(`${API_BASE_URL}/sessions/s-1`);
    expect((fetchMock.mock.calls[3]?.[1] as RequestInit).method).toBe("DELETE");
    expect(fetchMock.mock.calls[4]?.[0]).toBe(`${API_BASE_URL}/users/u-2/deactivate`);
    expect(fetchMock.mock.calls[5]?.[0]).toBe(`${API_BASE_URL}/users/u-3`);
    expect((fetchMock.mock.calls[5]?.[1] as RequestInit).method).toBe("DELETE");
  });
});

