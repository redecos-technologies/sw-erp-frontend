import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_COMPANY_TIMEZONE,
  compareTimestampsChronologically,
  formatDate,
  formatDateOnly,
  formatDateTime,
  formatRelativeTime,
  formatTime,
  formatTimestampWithTimezone,
  getTodayDateKeyInTimeZone,
  isDateOnlyValue,
  isValidIanaTimeZone,
  parseUtcTimestamp,
  resolveDisplayTimezone,
  resolveEffectiveTimeZone,
} from "@/lib/datetime";

const hoisted = vi.hoisted(() => ({
  erpState: {
    isAuthenticated: true,
    role: "planner" as const,
    companyTimezone: "Asia/Kolkata",
    userTimezone: null as string | null,
    timezone: "Asia/Kolkata",
    timeFormat: "24h" as "24h" | "12h",
    authUser: {
      id: "user-planner-tz",
      fullName: "Arun Planner",
      email: null,
      companyId: "comp-tz-1",
      roleId: 3 as const,
      permissions: [
        "production_plan:read",
        "work_order:plan",
        "production_batch:read",
        "production_batch:create",
      ],
      deviceId: "dev-1",
      sessionId: "sess-1",
    },
  },
}));

vi.mock("@/context/erp-context", () => ({
  useErp: () => hoisted.erpState,
}));

vi.mock("@/hooks/use-production-plan-queries", async () => {
  return {
    canCreateProductionBatches: () => true,
    canReadProductionBatches: () => true,
    normalizeProductionPlanApiError: (e: unknown) => (e instanceof Error ? e.message : "Error"),
    usePlanBatchesQuery: () => ({
      data: {
        productionPlanId: "plan-tz-1",
        planNumber: "PP-2026-0001",
        unitOfMeasure: "NOS" as const,
        plannedQuantity: "100",
        committedBatchQuantity: "40",
        remainingUncommittedQuantity: "60",
        activeReleasedRevisionId: "rev-tz-1",
        items: [
          {
            id: "batch-tz-1",
            companyId: "comp-tz-1",
            workOrderPartId: "wop-tz-1",
            productionPlanId: "plan-tz-1",
            planRevisionId: "rev-tz-1",
            planRevisionNumber: 1,
            parentBatchId: null,
            batchNumber: "PP-2026-0001-B01",
            batchQuantity: "40",
            goodQuantity: "0",
            rejectedQuantity: "0",
            reworkQuantity: "0",
            scrapQuantity: "0",
            batchType: "STANDARD" as const,
            status: "PLANNED" as const,
            notes: null,
            createdById: "user-planner-tz",
            updatedById: null,
            createdAt: "2026-12-09T05:00:00.000Z",
            updatedAt: "2026-12-09T05:00:00.000Z",
          },
        ],
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    }),
    useCreateProductionBatchMutation: () => ({
      isPending: false,
      mutateAsync: vi.fn(),
    }),
  };
});

import { PlanAuditHistorySection } from "@/components/planning/plan-audit-history";
import { PlanProductionBatchesSection } from "@/components/planning/plan-production-batches-section";
import type {
  PlanRevisionDetailDto,
  PlanRevisionSummaryDto,
  ProductionPlanAuditEventDto,
  ProductionPlanDetailDto,
} from "@/types/production-plans";

const BASE_REV_SUMMARY: PlanRevisionSummaryDto = {
  id: "rev-tz-1",
  productionPlanId: "plan-tz-1",
  revisionNumber: 1,
  status: "RELEASED",
  plannedQuantity: "100",
  quantityIncreaseReason: null,
  stockForm: "BAR",
  stockLengthMm: "120.00",
  stockWidthMm: "50.00",
  stockHeightMm: "50.00",
  stockWeightKg: "2.500",
  stockNotes: null,
  supersedesRevisionId: null,
  changeReason: null,
  notes: null,
  releasedById: "user-planner-tz",
  releasedAt: "2026-12-09T04:30:00.000Z",
  cancelledById: null,
  cancelledAt: null,
  cancellationReason: null,
  operationCount: 1,
  createdAt: "2026-12-09T03:00:00.000Z",
  updatedAt: "2026-12-09T04:30:00.000Z",
};

const BASE_REV_DETAIL: PlanRevisionDetailDto = {
  ...BASE_REV_SUMMARY,
  companyId: "comp-tz-1",
  totalEstimatedSetupMinutes: "15.00",
  totalEstimatedCycleMinutesPerPiece: "5.00",
  operations: [],
};

const BASE_PLAN: ProductionPlanDetailDto = {
  id: "plan-tz-1",
  companyId: "comp-tz-1",
  workOrderPartId: "wop-tz-1",
  planNumber: "PP-2026-0001",
  status: "RELEASED",
  currentRevisionId: "rev-tz-1",
  activeReleasedRevisionId: "rev-tz-1",
  committedBatchQuantity: "40",
  remainingUncommittedQuantity: "60",
  createdById: "user-planner-tz",
  updatedById: null,
  createdAt: "2026-12-09T03:00:00.000Z",
  updatedAt: "2026-12-09T04:30:00.000Z",
  workOrderPart: {
    id: "wop-tz-1",
    workOrderId: "wo-tz-1",
    workOrderNumber: "WO-2026-001",
    workOrderTitle: "Drive Shaft Assembly",
    workOrderStatus: "RELEASED",
    workOrderOrderDate: "2026-12-09",
    workOrderDueDate: "2026-12-20",
    partNumber: "SHAFT-100",
    partName: "Drive Shaft",
    positionNumber: 1,
    drawingNumber: "DWG-100",
    drawingRevision: "A",
    material: "EN24",
    requiredQuantity: "100",
    unitOfMeasure: "NOS",
    priority: "STRICT",
    dueDate: "2026-12-20",
    technicalNotes: null,
  },
  currentRevision: BASE_REV_DETAIL,
  activeReleasedRevision: BASE_REV_DETAIL,
  revisions: [BASE_REV_SUMMARY],
  batches: [],
  auditEvents: [],
};

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("Global Timezone & UTC Timestamp Display Standard (Frontend)", () => {
  it("displays UTC timestamps accurately in Asia/Kolkata", () => {
    const formatted = formatDateTime("2026-12-09T05:00:00.000Z", {
      timeZone: "Asia/Kolkata",
      timeFormat: "24h",
    });
    expect(formatted).toBe("09 Dec 2026, 10:30");

    const withTz = formatTimestampWithTimezone("2026-12-09T05:00:00.000Z", {
      timeZone: "Asia/Kolkata",
      timeFormat: "24h",
    });
    expect(withTz).toContain("09 Dec 2026, 10:30");
  });

  it("displays UTC timestamps accurately in another timezone and handles DST transitions", () => {
    // 2026-12-09T05:00:00Z -> midnight in America/New_York (EST UTC-5)
    expect(
      formatDateTime("2026-12-09T05:00:00.000Z", {
        timeZone: "America/New_York",
        timeFormat: "24h",
      }),
    ).toBe("09 Dec 2026, 00:00");

    // 2026-03-08 Spring Forward in America/New_York (EDT UTC-4 after 07:00Z)
    expect(
      formatDateTime("2026-03-08T10:00:00.000Z", {
        timeZone: "America/New_York",
        timeFormat: "24h",
      }),
    ).toBe("08 Mar 2026, 06:00");

    // 2026-11-01 Fall Back in America/New_York (EST UTC-5 after 06:00Z)
    expect(
      formatDateTime("2026-11-01T11:00:00.000Z", {
        timeZone: "America/New_York",
        timeFormat: "24h",
      }),
    ).toBe("01 Nov 2026, 06:00");

    // Europe/London winter GMT (+00:00) vs summer BST (+01:00)
    expect(
      formatDateTime("2026-01-15T12:00:00.000Z", {
        timeZone: "Europe/London",
        timeFormat: "24h",
      }),
    ).toBe("15 Jan 2026, 12:00");
    expect(
      formatDateTime("2026-07-15T12:00:00.000Z", {
        timeZone: "Europe/London",
        timeFormat: "24h",
      }),
    ).toBe("15 Jul 2026, 13:00");
  });

  it("applies user timezone override -> company timezone fallback -> Asia/Kolkata default", () => {
    expect(resolveEffectiveTimeZone("America/New_York", "Asia/Dubai")).toBe("America/New_York");
    expect(resolveEffectiveTimeZone(null, "Asia/Dubai")).toBe("Asia/Dubai");
    expect(resolveEffectiveTimeZone(undefined, "Europe/London")).toBe("Europe/London");
    expect(resolveEffectiveTimeZone(null, null)).toBe(DEFAULT_COMPANY_TIMEZONE);
    expect(isValidIanaTimeZone("+05:30")).toBe(false);
    expect(isValidIanaTimeZone("America/New_York")).toBe(true);
  });

  it("supports 12h and 24h time format preference", () => {
    const t24 = formatTime("2026-12-09T13:45:00.000Z", {
      timeZone: "Asia/Kolkata",
      timeFormat: "24h",
    });
    const t12 = formatTime("2026-12-09T13:45:00.000Z", {
      timeZone: "Asia/Kolkata",
      timeFormat: "12h",
    });
    expect(t24).toBe("19:15");
    expect(t12.toLowerCase()).toContain("07:15");
    expect(t12.toLowerCase()).toContain("pm");
  });

  it("preserves calendar date-only values without timezone shifting", () => {
    expect(isDateOnlyValue("2026-12-20")).toBe(true);
    expect(formatDateOnly("2026-12-20")).toBe("20 Dec 2026");
    // Ensure formatDate also avoids day-shift when given a calendar date
    expect(formatDate("2026-12-20", { timeZone: "America/Los_Angeles" })).toBe("20 Dec 2026");
    expect(formatDate("2026-12-20", { timeZone: "Asia/Tokyo" })).toBe("20 Dec 2026");
  });

  it("handles null, undefined, invalid, and timezone-free datetime strings safely", () => {
    expect(formatDateTime(null)).toBe("—");
    expect(formatDateTime(undefined)).toBe("—");
    expect(formatDateTime("")).toBe("—");
    expect(formatDateTime("not-a-date")).toBe("—");
    // Ambiguous timezone-free datetime MUST NOT be parsed silently as UTC or browser local
    expect(parseUtcTimestamp("2026-12-09T10:30:00")).toBeNull();
    expect(formatDateTime("2026-12-09T10:30:00")).toBe("—");
    expect(formatDateTime("2026-12-09 10:30:00")).toBe("—");
  });

  it("sorts audit events chronologically by actual instant and renders consistent timezone formatting across planning & batch views", () => {
    hoisted.erpState.companyTimezone = "America/New_York";
    hoisted.erpState.userTimezone = null;
    hoisted.erpState.timezone = "America/New_York";
    hoisted.erpState.timeFormat = "24h";

    // Supplied intentionally out of order and mixing explicit offsets with Z
    const auditEvents: ProductionPlanAuditEventDto[] = [
      {
        id: "ev-release",
        productionPlanId: "plan-tz-1",
        planRevisionId: "rev-tz-1",
        eventType: "PLAN_RELEASED",
        previousStatus: "DRAFT",
        newStatus: "RELEASED",
        actorUserId: "planner-1",
        remarks: "Released after validation",
        metadata: { revisionNumber: 1 },
        createdAt: "2026-12-09T04:30:00.000Z",
      },
      {
        id: "ev-create",
        productionPlanId: "plan-tz-1",
        planRevisionId: "rev-tz-1",
        eventType: "PLAN_CREATED",
        previousStatus: null,
        newStatus: "DRAFT",
        actorUserId: "planner-1",
        remarks: "Created plan",
        metadata: { revisionNumber: 1 },
        // 08:30 IST = 03:00Z (earlier instant than 04:30Z even though "08:30" > "04:30")
        createdAt: "2026-12-09T08:30:00+05:30",
      },
    ];

    expect(
      compareTimestampsChronologically(auditEvents[0]!.createdAt, auditEvents[1]!.createdAt),
    ).toBeGreaterThan(0);

    const { unmount } = renderWithQuery(
      <PlanAuditHistorySection auditEvents={auditEvents} revisions={[BASE_REV_SUMMARY]} />,
    );

    const rows = screen.getAllByRole("row");
    // Header + 2 data rows: row[1] must be Plan Created (03:00Z = 08 Dec 22:00 EST), row[2] Revision Released (04:30Z = 08 Dec 23:30 EST)
    expect(within(rows[1]!).getByText("Plan Created")).toBeTruthy();
    expect(within(rows[1]!).getByText(/08 Dec 2026, 22:00/)).toBeTruthy();
    expect(within(rows[2]!).getByText("Revision Released")).toBeTruthy();
    expect(within(rows[2]!).getByText(/08 Dec 2026, 23:30/)).toBeTruthy();
    unmount();

    // Now simulate personal user timezone override to Asia/Kolkata across the batch section
    hoisted.erpState.userTimezone = "Asia/Kolkata";
    hoisted.erpState.timezone = "Asia/Kolkata";

    renderWithQuery(
      <PlanProductionBatchesSection
        plan={BASE_PLAN}
        selectedRevision={BASE_REV_DETAIL}
        canWritePlans={true}
        onSelectRevision={vi.fn()}
      />,
    );

    expect(screen.getByText("PP-2026-0001-B01")).toBeTruthy();
    // 2026-12-09T05:00:00.000Z in Asia/Kolkata = 09 Dec 2026, 10:30
    expect(screen.getByText("09 Dec 2026, 10:30")).toBeTruthy();
  });

  it("exposes resolveDisplayTimezone, getTodayDateKeyInTimeZone across midnight boundaries, and formatRelativeTime", () => {
    expect(resolveDisplayTimezone("America/New_York", "Asia/Kolkata")).toBe("America/New_York");
    expect(resolveDisplayTimezone(null, "Asia/Dubai")).toBe("Asia/Dubai");
    expect(resolveDisplayTimezone(null, null)).toBe(DEFAULT_COMPANY_TIMEZONE);

    // 2026-12-08T19:30:00Z is already 2026-12-09 01:00 in Asia/Kolkata, still 2026-12-08 14:30 in America/New_York
    const utcMidnightCross = new Date("2026-12-08T19:30:00.000Z");
    expect(getTodayDateKeyInTimeZone("Asia/Kolkata", utcMidnightCross)).toBe("2026-12-09");
    expect(getTodayDateKeyInTimeZone("America/New_York", utcMidnightCross)).toBe("2026-12-08");

    const now = new Date("2026-12-09T07:00:00.000Z");
    expect(formatRelativeTime("2026-12-09T06:59:45.000Z", { now })).toBe("just now");
    expect(formatRelativeTime("2026-12-09T05:00:00.000Z", { now })).toBe("2 hours ago");
    expect(formatRelativeTime("2026-12-09T05:00:00", { now })).toBe("—");
    expect(formatRelativeTime(null, { now })).toBe("—");
  });
});
