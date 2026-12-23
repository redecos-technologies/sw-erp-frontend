import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  applyGstCacheToCustomerForm,
  getDefaultValues,
} from "@/components/customers/customer-form.utils";
import { MachineShiftTimeline } from "@/components/machines/machine-shift-timeline";
import { WorkOrderForm } from "@/components/work-orders/work-order-form";
import { navForRole } from "@/config/navigation";
import { ErpProvider } from "@/context/erp-context";
import { buildActivities } from "@/data/activities";
import {
  canLookupGst,
  canManageShifts,
  canReadShifts,
} from "@/hooks/use-shift-queries";
import {
  applyDemoWeeklyTemplate,
  assignDemoShiftSchedules,
  createDemoCustomer,
  createDemoShiftDefinition,
  getDemoCustomersSnapshot,
  getDemoShiftTimeline,
  getDemoWeeklyTemplate,
  listDemoShiftSchedules,
  lookupDemoGstin,
  overrideDemoDateSchedule,
  putDemoWeeklyTemplate,
  resetDemoGstShiftStore,
} from "@/services/demo-gst-shift-service";
import type { CustomerListItemDto } from "@/types/api";
import type { Role } from "@/types/erp";

const mockNavigate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
}));

function renderWithProviders(ui: React.ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ErpProvider>{ui}</ErpProvider>
    </QueryClientProvider>,
  );
}

describe("GST lookup, inline customer creation, and shift management", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    resetDemoGstShiftStore("2026-12-03");
    mockNavigate.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("GSTIN lookup & tenant-scoped cache service", () => {
    it("rejects malformed GSTIN strings cleanly", async () => {
      await expect(lookupDemoGstin("INVALID123")).rejects.toThrow(/Invalid Indian GSTIN format/i);
    });

    it("returns cache hit with MANUAL/UNVERIFIED metadata and autofills customer form", async () => {
      const result = await lookupDemoGstin("32aabcb1234c1z5");
      expect(result.found).toBe(true);
      expect(result.record).not.toBeNull();
      expect(result.record?.source).toBe("MANUAL");
      expect(result.record?.verificationStatus).toBe("UNVERIFIED");

      const baseValues = getDefaultValues(null);
      const filled = applyGstCacheToCustomerForm(result.record!, baseValues);
      expect(filled.gstin).toBe("32AABCB1234C1Z5");
      expect(filled.customerName).toBe("Bharat Auto Components Ltd.");
      expect(filled.displayName).toBe("Bharat Auto");
      expect(filled.pan).toBe("AABCB1234C");
      expect(filled.billingAddress.city).toBe("Kochi");
      expect(filled.billingAddress.state).toBe("Kerala");
    });

    it("returns cache miss and populates MANUAL/UNVERIFIED cache on manual customer save", async () => {
      const miss = await lookupDemoGstin("27AADCP9999K1Z2");
      expect(miss.found).toBe(false);
      expect(miss.record).toBeNull();

      const created = await createDemoCustomer({
        customerName: "Pune Precision Forgings Pvt Ltd",
        customerType: "COMPANY",
        gstin: "27AADCP9999K1Z2",
        billingAddress: {
          addressLine1: "Plot B-22, Chakan MIDC",
          city: "Pune",
          state: "Maharashtra",
          postalCode: "410501",
        },
      });
      expect(created.customerCode).toMatch(/^CUST-/);

      const secondLookup = await lookupDemoGstin("27AADCP9999K1Z2");
      expect(secondLookup.found).toBe(true);
      expect(secondLookup.record?.legalName).toBe("Pune Precision Forgings Pvt Ltd");
      expect(secondLookup.record?.source).toBe("MANUAL");
      expect(secondLookup.record?.verificationStatus).toBe("UNVERIFIED");
      expect(secondLookup.record?.city).toBe("Pune");
    });
  });

  describe("Inline Customer Creation inside Work Order Form", () => {
    it("creates & auto-selects a new customer while preserving entered Work Order and Part fields", async () => {
      const initialCustomers: CustomerListItemDto[] = getDemoCustomersSnapshot().map((c) => ({
        id: c.id,
        customerCode: c.customerCode,
        customerName: c.customerName,
        displayName: c.displayName,
        customerType: c.customerType,
        contactPerson: c.contactPerson,
        phone: c.phone,
        email: c.email,
        city: c.billingAddress.city,
        state: c.billingAddress.state,
        gstin: c.gstin,
        status: c.status,
        createdAt: c.createdAt,
      }));
      const onSubmit = vi.fn().mockResolvedValue(undefined);

      renderWithProviders(
        <WorkOrderForm
          mode="create"
          customers={initialCustomers}
          submitLabel="Create draft work order"
          isSubmitting={false}
          onCancel={vi.fn()}
          onSubmit={onSubmit}
        />,
      );

      // Fill Work Order details and add a Part line before opening inline Customer modal
      fireEvent.change(screen.getByPlaceholderText("Hydraulic Manifold Batch #12"), {
        target: { value: "Turbine Housing Lot 42" },
      });
      fireEvent.change(screen.getByPlaceholderText("PO-2026-1042"), {
        target: { value: "PO-2026-990" },
      });

      fireEvent.click(screen.getByRole("button", { name: /add part line/i }));
      fireEvent.change(screen.getByPlaceholderText("BRK-101-A"), {
        target: { value: "PART-7788" },
      });
      fireEvent.change(screen.getByPlaceholderText("SS316L / Al 6061-T6"), {
        target: { value: "Inconel 718" },
      });

      // Open Create New Customer dialog without leaving Work Order creation
      fireEvent.click(screen.getByRole("button", { name: /create new customer/i }));

      expect(await screen.findByText(/Search your company GSTIN cache/i)).toBeInTheDocument();

      // Lookup an uncached GSTIN inside the modal -> cache miss banner allows manual entry
      fireEvent.change(screen.getByPlaceholderText("29AABCA1234F1Z5"), {
        target: { value: "27AADCP8888L1Z9" },
      });
      fireEvent.click(screen.getByRole("button", { name: /search gstin/i }));
      expect(await screen.findByText(/MANUAL \/ UNVERIFIED/i)).toBeInTheDocument();

      fireEvent.change(screen.getByPlaceholderText("Apex Aerospace Components Pvt Ltd"), {
        target: { value: "Deccan Aerospace Machining Pvt Ltd" },
      });

      fireEvent.click(screen.getByRole("button", { name: /Create & select customer/i }));

      // Modal closes, new customer is auto-selected, and Work Order + Part inputs remain preserved
      await waitFor(() => {
        expect(screen.queryByText(/Search your company GSTIN cache/i)).not.toBeInTheDocument();
      });

      expect(
        (screen.getByPlaceholderText("Hydraulic Manifold Batch #12") as HTMLInputElement).value,
      ).toBe("Turbine Housing Lot 42");
      expect((screen.getByPlaceholderText("PO-2026-1042") as HTMLInputElement).value).toBe(
        "PO-2026-990",
      );
      expect((screen.getByPlaceholderText("BRK-101-A") as HTMLInputElement).value).toBe(
        "PART-7788",
      );
      expect(screen.getAllByText(/Deccan Aerospace Machining Pvt Ltd/).length).toBeGreaterThan(0);
    });
  });

  describe("Shift definitions, overnight conflicts, templates, overrides & timeline", () => {
    it("supports overnight shift creation and rejects midnight-crossing overlaps", async () => {
      const earlyMorning = await createDemoShiftDefinition({
        shiftCode: "EARLY",
        shiftName: "Early Bird",
        startTime: "04:00",
        endTime: "08:00",
        colorHex: "#059669",
      });
      expect(earlyMorning.isOvernight).toBe(false);
      expect(earlyMorning.durationMinutes).toBe(240);

      // Overnight shift 22:00 - 06:00 on 2027-02-01 spills into 2027-02-02 00:00-06:00
      await assignDemoShiftSchedules({
        startDate: "2027-02-01",
        endDate: "2027-02-01",
        shiftDefinitionIds: ["shift-demo-night"],
      });

      // Attempting to schedule 04:00-08:00 on 2027-02-02 must reject due to midnight overlap
      await expect(
        assignDemoShiftSchedules({
          startDate: "2027-02-02",
          endDate: "2027-02-02",
          shiftDefinitionIds: [earlyMorning.id],
        }),
      ).rejects.toThrow(/overlap/i);
    });

    it("supports weekly/weekend templates and isolated single-date overrides", async () => {
      const currentTemplate = await getDemoWeeklyTemplate();
      expect(currentTemplate).toHaveLength(7);

      // Update template: Sunday off, Saturday Weekend shift, Mon-Fri Morning+Evening
      const mondayOnly = currentTemplate.map((d) => ({
        dayOfWeek: d.dayOfWeek,
        shiftDefinitionIds:
          d.dayOfWeek === 0 ? [] : d.dayOfWeek === 6 ? ["shift-demo-wknd"] : ["shift-demo-morn", "shift-demo-even"],
      }));
      await putDemoWeeklyTemplate({ templateName: "DEFAULT", days: mondayOnly });

      // Apply to week 2027-03-01 (Mon) .. 2027-03-07 (Sun)
      await applyDemoWeeklyTemplate({
        startDate: "2027-03-01",
        endDate: "2027-03-07",
        preserveOverrides: true,
      });

      // Override Tuesday 2027-03-02 to Weekend Day Shift only
      await overrideDemoDateSchedule({
        date: "2027-03-02",
        shiftDefinitionIds: ["shift-demo-wknd"],
        notes: "Audit calibration window",
      });

      const range = await listDemoShiftSchedules("2027-03-01", "2027-03-07");
      const mon = range.days.find((d) => d.date === "2027-03-01");
      const tue = range.days.find((d) => d.date === "2027-03-02");
      const wed = range.days.find((d) => d.date === "2027-03-03");
      const sun = range.days.find((d) => d.date === "2027-03-07");

      expect(mon?.shifts.map((s) => s.shiftCode)).toEqual(["MORN", "EVEN"]);
      expect(tue?.hasOverride).toBe(true);
      expect(tue?.shifts.map((s) => s.shiftCode)).toEqual(["WKND"]);
      // Wednesday was NOT mutated by Tuesday override
      expect(wed?.shifts.map((s) => s.shiftCode)).toEqual(["MORN", "EVEN"]);
      expect(wed?.hasOverride).toBe(false);
      // Sunday stays explicitly unscheduled
      expect(sun?.isUnscheduled).toBe(true);
    });

    it("preserves explicit empty-day Unscheduled overrides when reapplying templates with preserveOverrides=true and replaces on false", async () => {
      const currentTemplate = await getDemoWeeklyTemplate();
      // Configure weekly template WITH Sunday scheduled using Weekend Day Shift
      const sundayScheduledTemplate = currentTemplate.map((d) => ({
        dayOfWeek: d.dayOfWeek,
        shiftDefinitionIds:
          d.dayOfWeek === 0 || d.dayOfWeek === 6 ? ["shift-demo-wknd"] : ["shift-demo-morn"],
      }));
      await putDemoWeeklyTemplate({ templateName: "DEFAULT", days: sundayScheduledTemplate });

      // Apply template for Mon 2027-05-03 .. Sun 2027-05-09
      await applyDemoWeeklyTemplate({
        startDate: "2027-05-03",
        endDate: "2027-05-09",
        preserveOverrides: true,
      });

      // Override scheduled Sunday 2027-05-09 to Unscheduled ([])
      await overrideDemoDateSchedule({
        date: "2027-05-09",
        shiftDefinitionIds: [],
        notes: "Sunday shutoff",
      });

      // Normal date override on Wednesday 2027-05-05
      await overrideDemoDateSchedule({
        date: "2027-05-05",
        shiftDefinitionIds: ["shift-demo-wknd"],
        notes: "Calibration",
      });

      // Reapply template with preserveOverrides=true
      const preserved = await applyDemoWeeklyTemplate({
        startDate: "2027-05-03",
        endDate: "2027-05-09",
        preserveOverrides: true,
      });

      const sunPreserved = preserved.days.find((d) => d.date === "2027-05-09");
      const wedPreserved = preserved.days.find((d) => d.date === "2027-05-05");
      const monPreserved = preserved.days.find((d) => d.date === "2027-05-03");

      expect(sunPreserved?.hasOverride).toBe(true);
      expect(sunPreserved?.isUnscheduled).toBe(true);
      expect(sunPreserved?.shifts).toEqual([]);
      expect(wedPreserved?.hasOverride).toBe(true);
      expect(wedPreserved?.shifts.map((s) => s.shiftCode)).toEqual(["WKND"]);
      expect(monPreserved?.hasOverride).toBe(false);
      expect(monPreserved?.shifts.map((s) => s.shiftCode)).toEqual(["MORN"]);

      const sunTimeline = await getDemoShiftTimeline("2027-05-09");
      expect(sunTimeline.hasScheduledShifts).toBe(false);
      expect(sunTimeline.segments[0]?.isUnscheduled).toBe(true);

      // Reapply with preserveOverrides=false -> replaces both empty-day and normal overrides
      const replaced = await applyDemoWeeklyTemplate({
        startDate: "2027-05-03",
        endDate: "2027-05-09",
        preserveOverrides: false,
      });
      const sunReplaced = replaced.days.find((d) => d.date === "2027-05-09");
      const wedReplaced = replaced.days.find((d) => d.date === "2027-05-05");
      expect(sunReplaced?.hasOverride).toBe(false);
      expect(sunReplaced?.isUnscheduled).toBe(false);
      expect(sunReplaced?.shifts.map((s) => s.shiftCode)).toEqual(["WKND"]);
      expect(wedReplaced?.hasOverride).toBe(false);
      expect(wedReplaced?.shifts.map((s) => s.shiftCode)).toEqual(["MORN"]);
    });

    it("renders overnight carry-over and Unscheduled gaps cleanly on 24h timeline", async () => {
      // Unscheduled future date returns explicit full-day Unscheduled segment
      const emptyTimeline = await getDemoShiftTimeline("2027-04-11");
      expect(emptyTimeline.hasScheduledShifts).toBe(false);
      expect(emptyTimeline.segments).toHaveLength(1);
      expect(emptyTimeline.segments[0]?.isUnscheduled).toBe(true);

      // Assign overnight shift on 2027-04-12 only; inspect 2027-04-13 timeline for carry-over
      await assignDemoShiftSchedules({
        startDate: "2027-04-12",
        endDate: "2027-04-12",
        shiftDefinitionIds: ["shift-demo-night"],
      });
      const nextDayTimeline = await getDemoShiftTimeline("2027-04-13");
      const carryOver = nextDayTimeline.segments.find((s) => s.isOvernightCarryOver);
      expect(carryOver).toBeDefined();
      expect(carryOver?.startTime).toBe("00:00");
      expect(carryOver?.endTime).toBe("06:00");
      expect(nextDayTimeline.segments.some((s) => s.isUnscheduled && s.startTime === "06:00")).toBe(
        true,
      );

      renderWithProviders(
        <MachineShiftTimeline activities={buildActivities(new Date())} initialDate="2027-04-11" />,
      );
      expect(await screen.findByText(/Unscheduled day — no shifts assigned/i)).toBeInTheDocument();
      expect(screen.getByText("00:00")).toBeInTheDocument();
      expect(screen.getByText("24:00")).toBeInTheDocument();
    });
  });

  describe("Role-Based Access Control (Part 6)", () => {
    it("restricts Shift Management & GST Lookup strictly to Owner (read) and Admin (manage)", () => {
      const expectations: Array<{
        role: Role;
        readShifts: boolean;
        manageShifts: boolean;
        gstLookup: boolean;
        hasNav: boolean;
      }> = [
        { role: "owner", readShifts: true, manageShifts: false, gstLookup: true, hasNav: true },
        { role: "admin", readShifts: true, manageShifts: true, gstLookup: true, hasNav: true },
        { role: "planner", readShifts: false, manageShifts: false, gstLookup: false, hasNav: false },
        { role: "shopfloor", readShifts: false, manageShifts: false, gstLookup: false, hasNav: false },
        { role: "qc", readShifts: false, manageShifts: false, gstLookup: false, hasNav: false },
        { role: "dispatch", readShifts: false, manageShifts: false, gstLookup: false, hasNav: false },
      ];

      for (const row of expectations) {
        expect(canReadShifts(row.role)).toBe(row.readShifts);
        expect(canManageShifts(row.role)).toBe(row.manageShifts);
        expect(canLookupGst(row.role)).toBe(row.gstLookup);
        const navPaths = navForRole(row.role)
          .flatMap((g) => g.items)
          .map((i) => (i.target.kind === "path" ? i.target.to : i.target.module));
        expect(navPaths.includes("/shifts")).toBe(row.hasNav);
      }
    });
  });
});
