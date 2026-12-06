import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  API_BASE_URL,
  ApiError,
  authApi,
  companiesApi,
  customersApi,
  devicesApi,
  getAccessToken,
  healthApi,
  machineAttributesApi,
  machineFilterSetsApi,
  machinesApi,
  sessionsApi,
  setAccessToken,
  setSessionInvalidatedHandler,
  toolsApi,
  usersApi,
  workOrdersApi,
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
    vi.useRealTimers();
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

  it("does not invalidate session when retried request fails with 403 after a successful refresh", async () => {
    document.cookie = "sw_erp_csrf_token=csrf-secret-123; path=/";
    setAccessToken("expired-token");
    const invalidated = vi.fn();
    setSessionInvalidatedHandler(invalidated);

    globalThis.fetch = vi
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
            user: { id: "u-1", fullName: "Admin", roleId: 2 },
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ success: false, error: { message: "Owner role required" } }, 403),
      );

    await expect(devicesApi.list()).rejects.toMatchObject({ status: 403 });
    expect(invalidated).not.toHaveBeenCalled();
    expect(getAccessToken()).toBe("fresh-token");
  });

  it("avoids duplicate /auth/refresh calls when staggered 401s arrive after token rotation", async () => {
    document.cookie = "sw_erp_csrf_token=csrf-secret-123; path=/";
    setAccessToken("expired-token");

    let releaseSecond401!: () => void;
    const second401Gate = new Promise<void>((resolve) => {
      releaseSecond401 = resolve;
    });

    let refreshCount = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const authHeader = (init?.headers as Record<string, string> | undefined)?.["Authorization"];

      if (url === `${API_BASE_URL}/auth/refresh`) {
        refreshCount += 1;
        return jsonResponse({
          success: true,
          data: {
            accessToken: "rotated-token",
            expiresIn: 900,
            sessionId: "ses-1",
            deviceId: "dev-1",
            user: { id: "u-1", fullName: "Owner", roleId: 1 },
          },
        });
      }

      if (url === `${API_BASE_URL}/sessions` && authHeader === "Bearer expired-token") {
        await second401Gate;
        return jsonResponse({ success: false, error: { message: "Expired" } }, 401);
      }

      if (authHeader === "Bearer expired-token") {
        return jsonResponse({ success: false, error: { message: "Expired" } }, 401);
      }

      return jsonResponse({ success: true, data: { ok: true } });
    });
    globalThis.fetch = fetchMock as typeof fetch;

    const firstReq = authApi.me();
    const secondReq = sessionsApi.list();

    await firstReq;
    releaseSecond401();
    await secondReq;

    expect(refreshCount).toBe(1);
    expect(getAccessToken()).toBe("rotated-token");
  });

  it("proactively refreshes the access token before expiresIn elapses", async () => {
    vi.useFakeTimers();
    document.cookie = "sw_erp_csrf_token=csrf-secret-123; path=/";

    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: {
          accessToken: "proactive-token",
          expiresIn: 900,
          sessionId: "ses-1",
          deviceId: "dev-1",
          user: { id: "u-1", fullName: "Owner", roleId: 1 },
        },
      }),
    );
    globalThis.fetch = fetchMock;

    setAccessToken("initial-token", 900);
    await vi.advanceTimersByTimeAsync(840_000);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${API_BASE_URL}/auth/refresh`);
    expect(getAccessToken()).toBe("proactive-token");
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

  it("handles customer list pagination envelope and CRUD endpoints", async () => {
    setAccessToken("erp-jwt");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: [
            {
              id: "cust-1",
              customerCode: "CUST-0001",
              customerName: "Apex Aerospace",
              displayName: "Apex",
              customerType: "COMPANY",
              contactPerson: "Rao",
              phone: "+91 98450 11223",
              email: "ops@apex.example",
              city: "Bengaluru",
              state: "Karnataka",
              gstin: "29AABCA1234F1Z5",
              status: "ACTIVE",
              createdAt: "2026-11-28T00:00:00.000Z",
            },
          ],
          pagination: {
            page: 2,
            limit: 10,
            totalItems: 11,
            totalPages: 2,
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            id: "cust-1",
            companyId: "comp-1",
            customerCode: "CUST-0001",
            customerName: "Apex Aerospace",
            customerType: "COMPANY",
            displayName: "Apex",
            contactPerson: "Rao",
            email: "ops@apex.example",
            phone: "+91 98450 11223",
            alternatePhone: null,
            website: null,
            gstin: "29AABCA1234F1Z5",
            pan: null,
            billingAddress: {
              addressLine1: null,
              addressLine2: null,
              city: "Bengaluru",
              district: null,
              state: "Karnataka",
              stateCode: "29",
              postalCode: null,
              country: "India",
            },
            shippingAddress: {
              addressLine1: null,
              addressLine2: null,
              city: null,
              district: null,
              state: null,
              stateCode: null,
              postalCode: null,
              country: null,
            },
            notes: null,
            status: "ACTIVE",
            archivedAt: null,
            createdById: null,
            updatedById: null,
            createdAt: "2026-11-28T00:00:00.000Z",
            updatedAt: "2026-11-28T00:00:00.000Z",
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { id: "cust-2", customerCode: "CUST-0002", customerName: "Delta Parts" },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { id: "cust-2", customerCode: "CUST-0002", customerName: "Delta Precision" },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          message: "Customer archived successfully",
        }),
      );
    globalThis.fetch = fetchMock;

    const listResult = await customersApi.list({
      page: 2,
      limit: 10,
      search: "apex",
      status: "ACTIVE",
      customerType: "COMPANY",
      sortBy: "customerName",
      sortOrder: "asc",
    });
    const detail = await customersApi.getById("cust-1");
    const created = await customersApi.create({ customerName: "Delta Parts" });
    const updated = await customersApi.update("cust-2", { customerName: "Delta Precision" });
    await customersApi.archive("cust-2");

    expect(listResult.items).toHaveLength(1);
    expect(listResult.pagination).toEqual({
      page: 2,
      limit: 10,
      totalItems: 11,
      totalPages: 2,
    });
    expect(detail.customerCode).toBe("CUST-0001");
    expect(created.id).toBe("cust-2");
    expect(updated.customerName).toBe("Delta Precision");

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `${API_BASE_URL}/customers?page=2&limit=10&search=apex&status=ACTIVE&customerType=COMPANY&sortBy=customerName&sortOrder=asc`,
    );
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`${API_BASE_URL}/customers/cust-1`);
    expect(fetchMock.mock.calls[2]?.[0]).toBe(`${API_BASE_URL}/customers`);
    expect((fetchMock.mock.calls[2]?.[1] as RequestInit).method).toBe("POST");
    expect(fetchMock.mock.calls[3]?.[0]).toBe(`${API_BASE_URL}/customers/cust-2`);
    expect((fetchMock.mock.calls[3]?.[1] as RequestInit).method).toBe("PATCH");
    expect(fetchMock.mock.calls[4]?.[0]).toBe(`${API_BASE_URL}/customers/cust-2`);
    expect((fetchMock.mock.calls[4]?.[1] as RequestInit).method).toBe("DELETE");
  });

  it("handles machine CRUD, status workflow, status history, and maintenance endpoints", async () => {
    setAccessToken("erp-jwt");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: [
            {
              id: "mch-1",
              machineCode: "MCH-00001",
              machineName: "VMC-01 (Haas VF-2SS)",
              machineSubtype: "VMC",
              manufacturer: "Haas",
              model: "VF-2SS",
              shopFloorBay: "Floor 1 - Bay A",
              operationalStatus: "ACTIVE",
              axesConfiguration: "THREE_AXIS",
              xTravelMm: 762,
              yTravelMm: 406,
              zTravelMm: 508,
              maxWorkpieceWeightKg: 1361,
              maxSpindleRpm: 12000,
              spindlePowerKw: "22.4",
              spindleTaper: "BT40",
              atcCapacity: 30,
              coolantTypes: ["FLOOD", "THROUGH_SPINDLE_TSC"],
              controllerBrand: "HAAS",
              controllerModel: "NGC",
              hourlyRate: "1350.00",
              serialNumber: "SN12345",
              specIncomplete: false,
              archivedAt: null,
              createdAt: "2026-12-04T10:00:00.000Z",
            },
          ],
          pagination: { page: 1, limit: 20, totalItems: 1, totalPages: 1 },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            id: "mch-1",
            machineCode: "MCH-00001",
            machineName: "VMC-01 (Haas VF-2SS)",
            operationalStatus: "ACTIVE",
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            id: "mch-1",
            machineCode: "MCH-00001",
            machineName: "VMC-01 (Haas VF-2SS)",
            operationalStatus: "MAINTENANCE",
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: [
            {
              id: "hist-1",
              companyId: "comp-1",
              machineId: "mch-1",
              previousStatus: "ACTIVE",
              newStatus: "MAINTENANCE",
              reason: "Spindle check",
              notes: null,
              changedById: "u-1",
              changedAt: "2026-12-04T10:05:00.000Z",
            },
          ],
          pagination: { page: 1, limit: 20, totalItems: 1, totalPages: 1 },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            id: "maint-1",
            machineId: "mch-1",
            maintenanceType: "PREVENTIVE",
            title: "Coolant flush",
            status: "OPEN",
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            id: "maint-1",
            machineId: "mch-1",
            status: "COMPLETED",
            resolutionNotes: "Done",
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { id: "mch-1", operationalStatus: "ACTIVE" },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          message: "Machine archived successfully",
        }),
      );
    globalThis.fetch = fetchMock;

    const list = await machinesApi.list({
      page: 1,
      limit: 20,
      machineSubtype: "VMC",
      operationalStatus: "ACTIVE",
      axesConfiguration: "THREE_AXIS",
      spindleTaper: "BT40",
      controllerBrand: "HAAS",
      sortBy: "machineCode",
      sortOrder: "asc",
    });
    const detail = await machinesApi.getById("mch-1");
    const statusRes = await machinesApi.updateStatus("mch-1", {
      operationalStatus: "MAINTENANCE",
      reason: "Spindle check",
    });
    const history = await machinesApi.listStatusHistory("mch-1", { sortOrder: "desc" });
    const maint = await machinesApi.createMaintenance("mch-1", {
      maintenanceType: "PREVENTIVE",
      title: "Coolant flush",
    });
    const updatedMaint = await machinesApi.updateMaintenance("mch-1", "maint-1", {
      status: "COMPLETED",
      resolutionNotes: "Done",
    });
    const restored = await machinesApi.restore("mch-1");
    await machinesApi.archive("mch-1");

    expect(list.items[0]?.machineCode).toBe("MCH-00001");
    expect(detail.id).toBe("mch-1");
    expect(statusRes.operationalStatus).toBe("MAINTENANCE");
    expect(history.items).toHaveLength(1);
    expect(maint.id).toBe("maint-1");
    expect(updatedMaint.status).toBe("COMPLETED");
    expect(restored.operationalStatus).toBe("ACTIVE");

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `${API_BASE_URL}/machines?page=1&limit=20&machineSubtype=VMC&operationalStatus=ACTIVE&axesConfiguration=THREE_AXIS&spindleTaper=BT40&controllerBrand=HAAS&sortBy=machineCode&sortOrder=asc`,
    );
    expect(fetchMock.mock.calls[2]?.[0]).toBe(`${API_BASE_URL}/machines/mch-1/status`);
    expect((fetchMock.mock.calls[2]?.[1] as RequestInit).method).toBe("PATCH");
    expect(fetchMock.mock.calls[3]?.[0]).toBe(
      `${API_BASE_URL}/machines/mch-1/status-history?sortOrder=desc`,
    );
    expect(fetchMock.mock.calls[4]?.[0]).toBe(`${API_BASE_URL}/machines/mch-1/maintenance`);
    expect((fetchMock.mock.calls[4]?.[1] as RequestInit).method).toBe("POST");
    expect(fetchMock.mock.calls[5]?.[0]).toBe(
      `${API_BASE_URL}/machines/mch-1/maintenance/maint-1`,
    );
    expect(fetchMock.mock.calls[6]?.[0]).toBe(`${API_BASE_URL}/machines/mch-1/restore`);
    expect(fetchMock.mock.calls[7]?.[0]).toBe(`${API_BASE_URL}/machines/mch-1`);
    expect((fetchMock.mock.calls[7]?.[1] as RequestInit).method).toBe("DELETE");
  });

  it("handles physical tool CRUD, life accounting, condition/status, resharpening, and history endpoints", async () => {
    setAccessToken("erp-jwt");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: [
            {
              id: "tool-1",
              toolCode: "TOOL-000001",
              toolName: "10 mm End Mill",
              serialNumber: "EM-001",
              subType: "END_MILL",
              d1Mm: "10.000",
              remainingLifeHours: "100.00",
              lifeStatus: "HEALTHY",
              toolCondition: "NEW",
              status: "AVAILABLE",
              createdAt: "2026-11-28T10:00:00.000Z",
            },
          ],
          pagination: { page: 1, limit: 20, totalItems: 1, totalPages: 1 },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            id: "tool-2",
            toolCode: "TOOL-000002",
            toolName: "10 mm End Mill",
            subType: "END_MILL",
            status: "AVAILABLE",
            remainingLifeHours: "100.00",
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            tool: { id: "tool-2", remainingLifeHours: "97.50", lifeStatus: "HEALTHY" },
            historyEntry: { id: "hist-1", eventType: "CONSUMPTION", actualUsageHours: "2.50" },
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            tool: { id: "tool-2", toolCondition: "RESHARPENED", remainingLifeHours: "99.50" },
            historyEntry: { id: "hist-2", eventType: "RESHARPENING" },
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: [{ id: "hist-2", eventType: "RESHARPENING", remarks: "Regrind" }],
          pagination: { page: 1, limit: 20, totalItems: 1, totalPages: 1 },
        }),
      );
    globalThis.fetch = fetchMock;

    const listRes = await toolsApi.list({
      page: 1,
      limit: 20,
      subType: "END_MILL",
      lifeStatus: "LOW",
    });
    const created = await toolsApi.create({
      toolName: "10 mm End Mill",
      subType: "END_MILL",
      remainingLifeHours: "100.00",
      toolCondition: "NEW",
    });
    const consumed = await toolsApi.consumeLife("tool-2", {
      actualUsageHours: "2.50",
      remarks: "Trial cut",
    });
    const resharpened = await toolsApi.createResharpening("tool-2", {
      serviceDate: "2026-11-28",
      lifeRestoredHours: "2.00",
      remarks: "Regrind",
    });
    const history = await toolsApi.listHistory("tool-2", { sortOrder: "desc" });

    expect(listRes.items[0]?.toolCode).toBe("TOOL-000001");
    expect(created.toolCode).toBe("TOOL-000002");
    expect(consumed.tool.remainingLifeHours).toBe("97.50");
    expect(resharpened.tool.toolCondition).toBe("RESHARPENED");
    expect(history.items).toHaveLength(1);

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `${API_BASE_URL}/tools?page=1&limit=20&subType=END_MILL&lifeStatus=LOW`,
    );
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`${API_BASE_URL}/tools`);
    expect((fetchMock.mock.calls[1]?.[1] as RequestInit).method).toBe("POST");
    expect(fetchMock.mock.calls[2]?.[0]).toBe(`${API_BASE_URL}/tools/tool-2/life/consume`);
    expect(fetchMock.mock.calls[3]?.[0]).toBe(`${API_BASE_URL}/tools/tool-2/resharpening`);
    expect(fetchMock.mock.calls[4]?.[0]).toBe(`${API_BASE_URL}/tools/tool-2/history?sortOrder=desc`);
  });

  it("handles work orders, summary, parts, release, and cancellation endpoints", async () => {
    setAccessToken("erp-jwt");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            total: 2,
            byStatus: { draft: 1, released: 1, cancelled: 0 },
            byPriority: { strict: 1, flexible: 1, urgent: 0 },
            overdueCount: 0,
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            id: "wo-1",
            workOrderNumber: "WO-000001",
            status: "DRAFT",
            parts: [],
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            id: "part-1",
            positionNumber: 1,
            partNumber: "BRK-101",
            requiredQuantity: "10",
            unitOfMeasure: "NOS",
            priority: "STRICT",
            dueDate: "2026-12-20",
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            id: "wo-1",
            workOrderNumber: "WO-000001",
            status: "RELEASED",
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            id: "wo-1",
            workOrderNumber: "WO-000001",
            status: "CANCELLED",
            cancellationReason: "Customer PO cancelled",
          },
        }),
      );
    globalThis.fetch = fetchMock;

    const summary = await workOrdersApi.summary();
    const created = await workOrdersApi.create({
      customerId: "cust-1",
      dueDate: "2026-12-20",
    });
    const addedPart = await workOrdersApi.addPart("wo-1", {
      partNumber: "BRK-101",
      material: "SS316L",
      requiredQuantity: "10",
      unitOfMeasure: "NOS",
      priority: "STRICT",
      dueDate: "2026-12-20",
    });
    const released = await workOrdersApi.release("wo-1", { notes: "Go" });
    const cancelled = await workOrdersApi.cancel("wo-1", {
      cancellationReason: "Customer PO cancelled",
    });

    expect(summary.total).toBe(2);
    expect(created.workOrderNumber).toBe("WO-000001");
    expect(addedPart.positionNumber).toBe(1);
    expect(released.status).toBe("RELEASED");
    expect(cancelled.status).toBe("CANCELLED");

    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${API_BASE_URL}/work-orders/summary`);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`${API_BASE_URL}/work-orders`);
    expect(fetchMock.mock.calls[2]?.[0]).toBe(`${API_BASE_URL}/work-orders/wo-1/parts`);
    expect(fetchMock.mock.calls[3]?.[0]).toBe(`${API_BASE_URL}/work-orders/wo-1/release`);
    expect(fetchMock.mock.calls[4]?.[0]).toBe(`${API_BASE_URL}/work-orders/wo-1/cancel`);
  });

  it("handles machine-attributes CRUD, status toggle, and reorder endpoints", async () => {
    setAccessToken("erp-jwt");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ success: true, data: [] }))
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { id: "attr-1", key: "pallet_changer", label: "Pallet Changer", isActive: true },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { id: "attr-1", key: "pallet_changer", label: "Pallet Changer", isActive: false },
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ success: true, data: [] }));
    globalThis.fetch = fetchMock;

    await machineAttributesApi.list({ includeInactive: true, isFilterable: true });
    await machineAttributesApi.create({
      label: "Pallet Changer",
      key: "pallet_changer",
      dataType: "BOOLEAN",
    });
    await machineAttributesApi.updateStatus("attr-1", { isActive: false });
    await machineAttributesApi.reorder({ orderedIds: ["attr-1"] });

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `${API_BASE_URL}/machine-attributes?includeInactive=true&isFilterable=true`,
    );
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`${API_BASE_URL}/machine-attributes`);
    expect((fetchMock.mock.calls[1]?.[1] as RequestInit).method).toBe("POST");
    expect(fetchMock.mock.calls[2]?.[0]).toBe(`${API_BASE_URL}/machine-attributes/attr-1/status`);
    expect((fetchMock.mock.calls[2]?.[1] as RequestInit).method).toBe("PATCH");
    expect(fetchMock.mock.calls[3]?.[0]).toBe(`${API_BASE_URL}/machine-attributes/reorder`);
    expect((fetchMock.mock.calls[3]?.[1] as RequestInit).method).toBe("PATCH");
  });

  it("handles POST /machines/filter and machine-filter-sets CRUD endpoints", async () => {
    setAccessToken("erp-jwt");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: [{ id: "mch-1", machineCode: "MCH-00001" }],
          pagination: { page: 1, limit: 20, totalItems: 1, totalPages: 1 },
          meta: { appliedFilterSetId: "fs-1", warnings: [] },
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ success: true, data: [{ id: "fs-1", name: "High RPM" }] }))
      .mockResolvedValueOnce(jsonResponse({ success: true, data: { id: "fs-1", name: "High RPM" } }))
      .mockResolvedValueOnce(jsonResponse({ success: true, data: { id: "fs-1", name: "Updated RPM" } }))
      .mockResolvedValueOnce(
        jsonResponse({ success: true, data: { id: "fs-2", name: "Updated RPM (Copy)" } }),
      )
      .mockResolvedValueOnce(jsonResponse({ success: true }));
    globalThis.fetch = fetchMock;

    const filtered = await machinesApi.filter({
      page: 1,
      limit: 20,
      filter: {
        logic: "AND",
        conditions: [{ source: "STANDARD", field: "maxSpindleRpm", operator: "GTE", value: 12000 }],
      },
    });
    const listSets = await machineFilterSetsApi.list();
    const createdSet = await machineFilterSetsApi.create({
      name: "High RPM",
      filterConfig: {
        logic: "AND",
        conditions: [{ source: "STANDARD", field: "maxSpindleRpm", operator: "GTE", value: 12000 }],
      },
    });
    const updatedSet = await machineFilterSetsApi.update("fs-1", { name: "Updated RPM" });
    const duplicatedSet = await machineFilterSetsApi.duplicate("fs-1");
    await machineFilterSetsApi.remove("fs-2");

    expect(filtered.items[0]?.id).toBe("mch-1");
    expect(filtered.pagination.totalItems).toBe(1);
    expect(filtered.appliedFilterSetId).toBe("fs-1");
    expect(listSets).toHaveLength(1);
    expect(createdSet.id).toBe("fs-1");
    expect(updatedSet.name).toBe("Updated RPM");
    expect(duplicatedSet.id).toBe("fs-2");

    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${API_BASE_URL}/machines/filter`);
    expect((fetchMock.mock.calls[0]?.[1] as RequestInit).method).toBe("POST");
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`${API_BASE_URL}/machine-filter-sets`);
    expect(fetchMock.mock.calls[2]?.[0]).toBe(`${API_BASE_URL}/machine-filter-sets`);
    expect((fetchMock.mock.calls[2]?.[1] as RequestInit).method).toBe("POST");
    expect(fetchMock.mock.calls[3]?.[0]).toBe(`${API_BASE_URL}/machine-filter-sets/fs-1`);
    expect((fetchMock.mock.calls[3]?.[1] as RequestInit).method).toBe("PATCH");
    expect(fetchMock.mock.calls[4]?.[0]).toBe(`${API_BASE_URL}/machine-filter-sets/fs-1/duplicate`);
    expect((fetchMock.mock.calls[4]?.[1] as RequestInit).method).toBe("POST");
    expect(fetchMock.mock.calls[5]?.[0]).toBe(`${API_BASE_URL}/machine-filter-sets/fs-2`);
    expect((fetchMock.mock.calls[5]?.[1] as RequestInit).method).toBe("DELETE");
  });
});

