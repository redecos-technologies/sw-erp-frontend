import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setAccessToken } from "@/lib/api-client";

const hoisted = vi.hoisted(() => ({
  erpState: {
    isAuthenticated: true,
    role: "planner" as "owner" | "admin" | "planner" | "shopfloor" | "qc" | "dispatch",
    authUser: {
      id: "user-1",
      fullName: "Arun Planner",
      email: null,
      companyId: "comp-1",
      roleId: 3 as 1 | 2 | 3 | 4 | 5 | 6,
      permissions: ["production_plan:read", "work_order:plan"],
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
  Link: ({
    children,
    to,
    params,
  }: {
    children: ReactNode;
    to: string;
    params?: Record<string, string>;
  }) => {
    let href = to;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        href = href.replace(`$${k}`, v);
      }
    }
    return <a href={href}>{children}</a>;
  },
}));

import { Route as PlanningRoute } from "@/routes/_erp.planning.index";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const PlanningPage = (
  PlanningRoute as unknown as { options: { component: () => ReactNode } }
).options.component;

function renderPlanningPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <PlanningPage />
    </QueryClientProvider>,
  );
}

const SAMPLE_SUMMARY = {
  totalActiveReleasedParts: 14,
  awaitingPlanningCount: 5,
  draftCount: 3,
  releasedCount: 4,
  revisionInProgressCount: 2,
  cancelledCount: 1,
  overdueAwaitingPlanningCount: 2,
};

const SAMPLE_QUEUE_ITEMS = [
  {
    workOrderPart: {
      id: "part-unplanned-1",
      workOrderId: "wo-101",
      workOrderNumber: "WO-000101",
      workOrderStatus: "RELEASED",
      workOrderTitle: "Hydraulic Housing Assembly",
      workOrderOrderDate: "2026-11-28",
      workOrderDueDate: "2026-12-20",
      positionNumber: 1,
      partNumber: "HYD-500-A",
      partName: "Main Valve Body",
      drawingNumber: "DRW-HYD-500",
      drawingRevision: "R2",
      material: "SS316L",
      requiredQuantity: "25",
      unitOfMeasure: "NOS",
      priority: "URGENT",
      dueDate: "2026-12-02",
      technicalNotes: "Tight bore tolerance",
    },
    planningStatus: "UNPLANNED",
    productionPlanId: null,
    planNumber: null,
    currentRevisionNumber: null,
    activeReleasedRevisionNumber: null,
    plannedQuantity: null,
    committedBatchQuantity: "0",
    remainingUncommittedQuantity: null,
    isOverdue: true,
  },
  {
    workOrderPart: {
      id: "part-planned-2",
      workOrderId: "wo-102",
      workOrderNumber: "WO-000102",
      workOrderStatus: "RELEASED",
      workOrderTitle: "Titanium Shaft Lot",
      workOrderOrderDate: "2026-12-01",
      workOrderDueDate: "2026-12-28",
      positionNumber: 2,
      partNumber: "TI-BAR-220",
      partName: "Drive Shaft Slug",
      drawingNumber: "DRW-TI-22",
      drawingRevision: "A",
      material: "Ti-6Al-4V",
      requiredQuantity: "12.500",
      unitOfMeasure: "KG",
      priority: "STRICT",
      dueDate: "2026-12-24",
      technicalNotes: null,
    },
    planningStatus: "REVISION_IN_PROGRESS",
    productionPlanId: "plan-202",
    planNumber: "PLN-000042",
    currentRevisionNumber: 2,
    activeReleasedRevisionNumber: 1,
    plannedQuantity: "14.000",
    committedBatchQuantity: "6.250",
    remainingUncommittedQuantity: "7.750",
    isOverdue: false,
  },
];

describe("Stage 3D Part 1 — Programmer / Planner Dashboard & Planning Queue UI", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setAccessToken("test-planner-jwt");
    hoisted.erpState = {
      isAuthenticated: true,
      role: "planner",
      authUser: {
        id: "user-1",
        fullName: "Arun Planner",
        email: null,
        companyId: "comp-1",
        roleId: 3,
        permissions: ["production_plan:read", "work_order:plan"],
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

  it("renders summary KPI metrics, queue details, priority & overdue badges, and Part 2A links with zero customer leakage", async () => {
    globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/production-plans/summary")) {
        return Promise.resolve(jsonResponse({ success: true, data: SAMPLE_SUMMARY }));
      }
      return Promise.resolve(
        jsonResponse({
          success: true,
          data: SAMPLE_QUEUE_ITEMS,
          pagination: { page: 1, limit: 20, totalItems: 2, totalPages: 1 },
        }),
      );
    });

    const { container } = renderPlanningPage();

    await waitFor(() => {
      expect(screen.getByText("Released Parts")).toBeInTheDocument();
      expect(screen.getByText("WO-000101")).toBeInTheDocument();
    });

    // Summary metrics from backend DTO
    expect(screen.getByText("14")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("1 cancelled plan")).toBeInTheDocument();

    // Queue fields, UOM decimal formatting, priority, overdue & planning status badges
    expect(screen.getByText("Pos #1")).toBeInTheDocument();
    expect(screen.getByText("HYD-500-A")).toBeInTheDocument();
    expect(screen.getByText("Main Valve Body")).toBeInTheDocument();
    expect(screen.getByText("25 NOS")).toBeInTheDocument();
    expect(screen.getByText("URGENT")).toBeInTheDocument();
    expect(screen.getByText("OVERDUE")).toBeInTheDocument();

    expect(screen.getByText("12.500 KG")).toBeInTheDocument();
    expect(screen.getByText(/Plan: 14.000 KG · Rem: 7.750/)).toBeInTheDocument();
    expect(screen.getByText("STRICT")).toBeInTheDocument();
    expect(screen.getByText("REV IN PROGRESS")).toBeInTheDocument();
    expect(screen.getByText(/PLN-000042 · Rev v1/)).toBeInTheDocument();

    // Stage 3D Part 2A actions link directly to Plan Creation and Plan Detail routes
    const startLink = screen.getByRole("link", { name: /start planning/i });
    const openLink = screen.getByRole("link", { name: /open plan/i });
    expect(startLink).toHaveAttribute("href", "/planning/new/part-unplanned-1");
    expect(openLink).toHaveAttribute("href", "/planning/plan-202");

    // No customer columns, PO numbers, attachment upload controls, or Shop Floor execution actions
    const tableText = screen.getByRole("table").textContent ?? "";
    expect(tableText).not.toMatch(/customer|po #|cust-/i);
    expect(
      screen.queryByRole("button", { name: /upload attachment|start batch|record output/i }),
    ).not.toBeInTheDocument();
  });

  it("shows loading skeletons while fetching and renders empty state with reset filters button", async () => {
    let resolveSummary!: (value: Response) => void;
    let resolveQueue!: (value: Response) => void;
    globalThis.fetch = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveSummary = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveQueue = resolve;
          }),
      )
      .mockImplementation((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/production-plans/summary")) {
          return Promise.resolve(jsonResponse({ success: true, data: SAMPLE_SUMMARY }));
        }
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: [],
            pagination: { page: 1, limit: 20, totalItems: 0, totalPages: 1 },
          }),
        );
      });

    renderPlanningPage();

    expect(screen.getByLabelText("Loading planning summary metrics")).toBeInTheDocument();

    resolveSummary(jsonResponse({ success: true, data: SAMPLE_SUMMARY }));
    resolveQueue(
      jsonResponse({
        success: true,
        data: [],
        pagination: { page: 1, limit: 20, totalItems: 0, totalPages: 1 },
      }),
    );

    await waitFor(() => {
      expect(screen.getByText("No parts in planning queue")).toBeInTheDocument();
    });

    const searchInput = screen.getByLabelText("Search planning queue");
    fireEvent.change(searchInput, { target: { value: "NO-MATCH" } });

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /reset filters/i })).toBeInTheDocument();
    });
  });

  it("handles API errors cleanly and allows retrying", async () => {
    let shouldFail = true;
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (shouldFail) {
        if (url.includes("/production-plans/summary")) {
          return Promise.resolve(
            jsonResponse({ success: false, error: { message: "Database timeout" } }, 500),
          );
        }
        return Promise.resolve(
          jsonResponse({ success: false, error: { message: "Queue unavailable" } }, 500),
        );
      }
      if (url.includes("/production-plans/summary")) {
        return Promise.resolve(jsonResponse({ success: true, data: SAMPLE_SUMMARY }));
      }
      return Promise.resolve(
        jsonResponse({
          success: true,
          data: SAMPLE_QUEUE_ITEMS,
          pagination: { page: 1, limit: 20, totalItems: 2, totalPages: 1 },
        }),
      );
    });
    globalThis.fetch = fetchMock;

    renderPlanningPage();

    await waitFor(
      () => {
        expect(screen.getByText("Unable to load planning summary")).toBeInTheDocument();
        expect(screen.getByText("Could not load planning queue")).toBeInTheDocument();
      },
      { timeout: 6000 },
    );

    shouldFail = false;
    fireEvent.click(screen.getByRole("button", { name: /refresh/i }));

    await waitFor(() => {
      expect(screen.getByText("WO-000101")).toBeInTheDocument();
    });
  });

  it("forwards search, overdueOnly, date filters, and server pagination params and supports refresh", async () => {
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/production-plans/summary")) {
        return Promise.resolve(jsonResponse({ success: true, data: SAMPLE_SUMMARY }));
      }
      const isPage2 = url.includes("page=2");
      return Promise.resolve(
        jsonResponse({
          success: true,
          data: isPage2 ? [SAMPLE_QUEUE_ITEMS[1]] : [SAMPLE_QUEUE_ITEMS[0]],
          pagination: { page: isPage2 ? 2 : 1, limit: 20, totalItems: 21, totalPages: 2 },
        }),
      );
    });
    globalThis.fetch = fetchMock;

    renderPlanningPage();

    await waitFor(() => {
      expect(screen.getByText("Page 1 of 2 (21 parts total)")).toBeInTheDocument();
    });

    // Page navigation sends page=2 to backend
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => {
      expect(screen.getByText("Page 2 of 2 (21 parts total)")).toBeInTheDocument();
      expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/production-plans/queue?page=2"))).toBe(true);
    });

    // Changing search resets page=1 and sends search param
    fireEvent.change(screen.getByLabelText("Search planning queue"), {
      target: { value: "MAN-100" },
    });
    fireEvent.click(screen.getByLabelText("Overdue parts only"));
    fireEvent.change(screen.getByLabelText("Due from"), { target: { value: "2026-12-01" } });
    fireEvent.change(screen.getByLabelText("Due to"), { target: { value: "2026-12-15" } });

    await waitFor(() => {
      const urls = fetchMock.mock.calls.map(([u]) => String(u));
      expect(
        urls.some(
          (u) =>
            u.includes("search=MAN-100") &&
            u.includes("overdueOnly=true") &&
            u.includes("dueFrom=2026-12-01") &&
            u.includes("dueTo=2026-12-15") &&
            u.includes("page=1"),
        ),
      ).toBe(true);
    });
  });

  it("blocks shopfloor, qc, and dispatch roles with Unauthorized and allows owner read oversight", async () => {
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/production-plans/summary")) {
        return Promise.resolve(jsonResponse({ success: true, data: SAMPLE_SUMMARY }));
      }
      return Promise.resolve(
        jsonResponse({
          success: true,
          data: SAMPLE_QUEUE_ITEMS,
          pagination: { page: 1, limit: 20, totalItems: 2, totalPages: 1 },
        }),
      );
    });
    globalThis.fetch = fetchMock;

    for (const deniedRole of ["shopfloor", "qc", "dispatch"] as const) {
      hoisted.erpState.role = deniedRole;
      hoisted.erpState.authUser.roleId =
        deniedRole === "shopfloor" ? 4 : deniedRole === "qc" ? 5 : 6;
      const { unmount } = renderPlanningPage();
      expect(
        screen.getByText(/you do not have permission to access the production planning workspace/i),
      ).toBeInTheDocument();
      unmount();
    }
    expect(fetchMock).not.toHaveBeenCalled();

    // Owner read-only oversight shows queue but Start Planning indicates read-only
    hoisted.erpState.role = "owner";
    hoisted.erpState.authUser.roleId = 1;
    hoisted.erpState.authUser.permissions = ["production_plan:read"];
    renderPlanningPage();

    await waitFor(() => {
      expect(screen.getByText("WO-000101")).toBeInTheDocument();
    });
    expect(screen.getByText("Read-only")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /start planning/i })).toBeDisabled();
  });
});
