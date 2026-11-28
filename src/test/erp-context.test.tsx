import { StrictMode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ErpProvider, useErp } from "@/context/erp-context";
import { API_BASE_URL, setAccessToken } from "@/lib/api-client";

const mockNavigate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
}));

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function Probe() {
  const { isAuthLoading, isAuthenticated, authUser, company } = useErp();
  if (isAuthLoading) {
    return <div>Restoring session…</div>;
  }
  if (!isAuthenticated || !authUser) {
    return <div>Unauthenticated</div>;
  }
  return (
    <div>
      Authenticated:{authUser.fullName}:{company?.slug ?? "none"}
    </div>
  );
}

describe("ErpProvider boot session restoration", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setAccessToken(null);
    localStorage.clear();
    sessionStorage.clear();
    document.cookie = "sw_erp_csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    mockNavigate.mockReset();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("restores session once under StrictMode without getting stuck in Restoring session", async () => {
    localStorage.setItem("swerp.live", "1");
    document.cookie = "sw_erp_csrf_token=csrf-boot-123; path=/";

    let refreshCalls = 0;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === `${API_BASE_URL}/auth/refresh`) {
        refreshCalls += 1;
        return jsonResponse({
          success: true,
          data: {
            accessToken: "boot-access-token",
            expiresIn: 900,
            sessionId: "ses-1",
            deviceId: "dev-1",
            user: { id: "u-1", fullName: "as", roleId: 2 },
          },
        });
      }
      if (url === `${API_BASE_URL}/auth/me`) {
        return jsonResponse({
          success: true,
          data: {
            id: "u-1",
            email: "admin1@gmail.com",
            companyId: "c-1",
            roleId: 2,
            permissions: ["company:read"],
            deviceId: "dev-1",
            sessionId: "ses-1",
          },
        });
      }
      if (url === `${API_BASE_URL}/companies/me`) {
        return jsonResponse({
          success: true,
          data: {
            id: "c-1",
            name: "Precision Works",
            slug: "precision-works",
            industry: null,
            address: null,
            phone: null,
            email: null,
            isActive: true,
            createdAt: "2026-11-27T00:00:00.000Z",
            updatedAt: "2026-11-27T00:00:00.000Z",
          },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }) as typeof fetch;

    const queryClient = new QueryClient();
    render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <ErpProvider>
            <Probe />
          </ErpProvider>
        </QueryClientProvider>
      </StrictMode>,
    );

    expect(screen.getByText("Restoring session…")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("Authenticated:as:precision-works")).toBeInTheDocument();
    });
    expect(refreshCalls).toBe(1);
  });
});
