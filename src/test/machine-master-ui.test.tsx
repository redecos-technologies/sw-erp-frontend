import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() { }
    unobserve() { }
    disconnect() { }
  };
}

import {
  buildCreateMachinePayload,
  buildUpdateMachinePayload,
  MachineForm,
  type MachineFormValues,
} from "@/components/machines/machine-form";
import {
  formatHourlyRate,
  MACHINE_AXES_LABELS,
  MACHINE_CONTROLLER_BRAND_LABELS,
  MACHINE_COOLANT_LABELS,
  MACHINE_SPINDLE_TAPER_LABELS,
  MACHINE_SUBTYPE_LABELS,
  SUGGESTED_MANUFACTURERS,
} from "@/components/machines/machine-options";
import { ErpProvider } from "@/context/erp-context";
import { DEMO_MACHINES } from "@/data/machines";
import { useMachinesQuery } from "@/hooks/use-erp-queries";
import { ApiError } from "@/lib/api-client";
import { Route as MachinesRoute } from "@/routes/_erp.machines.index";
import type { ListMachinesQuery } from "@/types/api";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({ options }),
  useNavigate: () => vi.fn(),
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
}));

function renderWithProviders(ui: React.ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ErpProvider>{ui}</ErpProvider>
    </QueryClientProvider>,
  );
}

function DemoMachinesFilterProbe({ query }: { query: ListMachinesQuery }) {
  const res = useMachinesQuery(query);
  const items = res.data?.items ?? [];
  return (
    <div data-testid="probe-result">
      {items.map((m) => `${m.machineCode}:${m.machineName}`).join("|")}
    </div>
  );
}

describe("CNC Machine Master UI & Demo Data", () => {
  it("contains all five exact sample machines with accurate specifications and formatting", () => {
    expect(DEMO_MACHINES).toHaveLength(5);
    expect(DEMO_MACHINES.map((m) => m.machineCode)).toEqual([
      "MCH-00001",
      "MCH-00002",
      "MCH-00003",
      "MCH-00004",
      "MCH-00005",
    ]);

    expect(formatHourlyRate(DEMO_MACHINES[0]?.hourlyRate)).toBe("₹1,350/hour");
    expect(formatHourlyRate(DEMO_MACHINES[3]?.hourlyRate)).toBe("₹3,200/hour");
    expect(MACHINE_SUBTYPE_LABELS.FIVE_AXIS_MACHINING_CENTER).toBe("5-Axis Machining Center");
    expect(MACHINE_SUBTYPE_LABELS.GANTRY_DOUBLE_COLUMN).toBe("Gantry / Double-Column");
    expect(MACHINE_AXES_LABELS.THREE_PLUS_ONE).toBe("3+1 (4th Rotary)");
    expect(MACHINE_SPINDLE_TAPER_LABELS.HSK_A63).toBe("HSK-A63");
    expect(MACHINE_COOLANT_LABELS.THROUGH_SPINDLE_TSC).toBe("Through-Spindle Coolant (TSC)");
    expect(MACHINE_CONTROLLER_BRAND_LABELS.SIEMENS).toBe("Siemens");
    expect(SUGGESTED_MANUFACTURERS).toContain("Haas");
    expect(SUGGESTED_MANUFACTURERS).toContain("Brother");
  });

  it("filters demo machines across sub-type, axes, taper, controller brand, and manufacturer", () => {
    const { rerender } = renderWithProviders(<DemoMachinesFilterProbe query={{}} />);
    expect(screen.getByTestId("probe-result").textContent).toContain("MCH-00001");
    expect(screen.getByTestId("probe-result").textContent).toContain("MCH-00005");

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <ErpProvider>
          <DemoMachinesFilterProbe
            query={{
              machineSubtype: "FIVE_AXIS_MACHINING_CENTER",
              axesConfiguration: "FIVE_AXIS_SIMULTANEOUS",
              spindleTaper: "HSK_A63",
              controllerBrand: "SIEMENS",
            }}
          />
        </ErpProvider>
      </QueryClientProvider>,
    );
    expect(screen.getByTestId("probe-result").textContent).toBe(
      "MCH-00004:5AX-01 (DMG MORI DMU 50)",
    );

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <ErpProvider>
          <DemoMachinesFilterProbe query={{ manufacturer: "Jyoti" }} />
        </ErpProvider>
      </QueryClientProvider>,
    );
    expect(screen.getByTestId("probe-result").textContent).toBe(
      "MCH-00005:GNT-01 (Jyoti VMC 2012)",
    );
  });

    it("renders Add Machine form with collapsed Asset & Admin, editable Machine Code, coolant multi-select, and custom OEM", async () => {
      const submitted: MachineFormValues[] = [];
      renderWithProviders(
        <MachineForm
          submitLabel="Register machine"
          isSubmitting={false}
          onCancel={vi.fn()}
          onSubmit={async (vals) => {
            submitted.push(vals);
          }}
        />,
      );

      // Machine code must be a required enabled text input
      const codeInput = screen.getByLabelText(/Machine Code/i) as HTMLInputElement;
      expect(codeInput.readOnly).toBe(false);
      expect(codeInput.disabled).toBe(false);
      expect(codeInput.placeholder).toBe("Enter machine code (e.g. VMC-01)");

      // Asset & Admin section must be collapsed by default
      const assetToggle = screen.getByRole("button", { name: /5\. Asset & Admin/i });
      expect(assetToggle).toHaveAttribute("aria-expanded", "false");
      expect(screen.queryByTestId("asset-admin-fields")).not.toBeInTheDocument();

      // Fill all required fields EXCEPT leave machineCode whitespace-only first
      fireEvent.change(codeInput, { target: { value: "   " } });
      fireEvent.change(screen.getByLabelText(/Machine Name/i), {
        target: { value: "HMC-01 (Custom Cell)" },
      });
      fireEvent.change(screen.getByLabelText(/Manufacturer \(OEM\)/i), {
        target: { value: "Okuma Custom OEM" },
      });
      fireEvent.change(screen.getByLabelText(/X-Axis Travel/i), { target: { value: "800" } });
      fireEvent.change(screen.getByLabelText(/Y-Axis Travel/i), { target: { value: "600" } });
      fireEvent.change(screen.getByLabelText(/Z-Axis Travel/i), { target: { value: "600" } });
      fireEvent.change(screen.getByLabelText(/Max Workpiece Weight/i), { target: { value: "1200" } });
      fireEvent.change(screen.getByLabelText(/Max Spindle Speed/i), { target: { value: "15000" } });
      fireEvent.change(screen.getByLabelText(/Spindle Power/i), { target: { value: "24.5" } });
      fireEvent.change(screen.getByLabelText(/Tool Magazine \(ATC\)/i), { target: { value: "40" } });
      fireEvent.change(screen.getByLabelText(/Hourly Machine Rate/i), { target: { value: "2400" } });

      fireEvent.click(screen.getByRole("button", { name: "Register machine" }));
      await waitFor(() => {
        expect(screen.getByText("Machine code is required")).toBeInTheDocument();
      });
      expect(submitted).toHaveLength(0);

      // Enter customer's existing manual code and preserve exact casing without silent mutation
      fireEvent.change(codeInput, { target: { value: "MAKINO-A51" } });

      // Toggle additional coolants on top of default FLOOD
      fireEvent.click(screen.getByText("Through-Spindle Coolant (TSC)"));
      fireEvent.click(screen.getByText("Air Blast"));

      // Expand Asset & Admin section and enter Serial Number
      fireEvent.click(assetToggle);
      expect(assetToggle).toHaveAttribute("aria-expanded", "true");
      expect(screen.getByTestId("asset-admin-fields")).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText(/Serial Number/i), {
        target: { value: "SN-OKUMA-77" },
      });

      fireEvent.click(screen.getByRole("button", { name: "Register machine" }));

      await waitFor(() => {
        expect(submitted).toHaveLength(1);
      });

      const payload = buildCreateMachinePayload(submitted[0]!);
      expect(payload.machineCode).toBe("MAKINO-A51");
      expect(payload.machineName).toBe("HMC-01 (Custom Cell)");
      expect(payload.manufacturer).toBe("Okuma Custom OEM");
      expect(payload.spindlePowerKw).toBe("24.5");
      expect(payload.hourlyRate).toBe("2400");
      expect(payload.coolantTypes).toEqual(["FLOOD", "THROUGH_SPINDLE_TSC", "AIR_BLAST"]);
      expect(payload.serialNumber).toBe("SN-OKUMA-77");
    });

      it("pre-populates Edit Machine form with editable Machine Code and displays duplicate conflict error", async () => {
        const m1 = DEMO_MACHINES[0]!;
        const updatedCaptures: MachineFormValues[] = [];
        let shouldFailDuplicate = true;

        renderWithProviders(
          <MachineForm
            initialMachine={m1}
            submitLabel="Save changes"
            isSubmitting={false}
            onCancel={vi.fn()}
            onSubmit={async (vals) => {
              if (shouldFailDuplicate) {
                throw new ApiError("A machine with this machine code already exists in your company.", 409, {
                  fieldErrors: [
                    {
                      path: "machineCode",
                      message: "A machine with this machine code already exists in your company.",
                    },
                  ],
                });
              }
              updatedCaptures.push(vals);
            }}
          />,
        );

        const codeInput = screen.getByLabelText(/Machine Code/i) as HTMLInputElement;
        expect(codeInput.value).toBe("MCH-00001");
        expect(codeInput.readOnly).toBe(false);
        expect(codeInput.disabled).toBe(false);

        expect((screen.getByLabelText(/Machine Name/i) as HTMLInputElement).value).toBe(
          "VMC-01 (Haas VF-2SS)",
        );
        expect((screen.getByLabelText(/Hourly Machine Rate/i) as HTMLInputElement).value).toBe(
          "1350.00",
        );

        // Update machine code, add MQL / Mist coolant, and update Hourly Rate
        fireEvent.change(codeInput, { target: { value: "VMC-01" } });
        fireEvent.click(screen.getByText("MQL / Mist"));
        fireEvent.change(screen.getByLabelText(/Hourly Machine Rate/i), {
          target: { value: "1500" },
        });

        // Simulate duplicate 409 response -> inline duplicate error shown
        fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
        await waitFor(() => {
          expect(
            screen.getAllByText("A machine with this machine code already exists in your company.").length,
          ).toBeGreaterThanOrEqual(1);
        });

        // Retry with succeeding mock
        shouldFailDuplicate = false;
        fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

        await waitFor(() => {
          expect(updatedCaptures).toHaveLength(1);
        });

        const updatePayload = buildUpdateMachinePayload(updatedCaptures[0]!);
        expect(updatePayload.machineCode).toBe("VMC-01");
        expect(updatePayload.coolantTypes).toEqual(["FLOOD", "THROUGH_SPINDLE_TSC", "MQL_MIST"]);
        expect(updatePayload.hourlyRate).toBe("1500");
      });

      it("renders Shift schedule & machine utilization timeline collapsed by default and toggles open/closed on click", () => {
        const MachinesPage = (MachinesRoute as unknown as { options: { component: React.ComponentType } })
          .options.component;

        renderWithProviders(<MachinesPage />);

        const toggleButton = screen.getByRole("button", {
          name: /Shift schedule & machine utilization timeline/i,
        });
        expect(toggleButton.getAttribute("aria-expanded")).toBe("false");
        expect(document.getElementById("machine-shift-timeline-panel")).toBeNull();

        // Open timeline
        fireEvent.click(toggleButton);
        expect(toggleButton.getAttribute("aria-expanded")).toBe("true");
        expect(document.getElementById("machine-shift-timeline-panel")).not.toBeNull();

        // Close timeline
        fireEvent.click(toggleButton);
        expect(toggleButton.getAttribute("aria-expanded")).toBe("false");
        expect(document.getElementById("machine-shift-timeline-panel")).toBeNull();
      });
    });
