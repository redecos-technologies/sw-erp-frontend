import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

import {
  buildCreateMachinePayload,
  buildUpdateMachinePayload,
  MachineForm,
  type MachineFormValues,
} from "@/components/machines/machine-form";
import { MachineAttributeFormDialog } from "@/components/machines/machine-attribute-dialogs";
import {
  ISO_513_MATERIAL_GROUPS,
  PLANNER_JOB_DEFAULT_CLEARANCES,
  PLANNER_RANKING_WEIGHTS,
  SURFACE_FINISH_REQUIREMENTS,
} from "@/config/planner-reference";
import { ErpProvider } from "@/context/erp-context";
import { DEMO_MACHINES } from "@/data/machines";
import type { MachineAttributeDefinitionDto } from "@/types/api";

vi.mock("@tanstack/react-router", () => ({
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

const TEST_DEFINITIONS: MachineAttributeDefinitionDto[] = [
  {
    id: "def-text",
    companyId: "c1",
    label: "Probe System",
    key: "probe_system",
    description: "Workpiece probe model",
    dataType: "TEXT",
    unit: null,
    isRequired: true,
    defaultValue: null,
    options: null,
    validationRules: { maxLength: 40 },
    isSearchable: true,
    isFilterable: false,
    isVisible: true,
    isActive: true,
    displayOrder: 0,
    usageCount: 1,
    createdById: null,
    updatedById: null,
    createdAt: "2026-12-05T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
  },
  {
    id: "def-num",
    companyId: "c1",
    label: "Rotary Table Diameter",
    key: "rotary_table_diameter",
    description: null,
    dataType: "NUMBER",
    unit: "mm",
    isRequired: false,
    defaultValue: null,
    options: null,
    validationRules: { min: 100, max: 1000 },
    isSearchable: false,
    isFilterable: true,
    isVisible: true,
    isActive: true,
    displayOrder: 1,
    usageCount: 0,
    createdById: null,
    updatedById: null,
    createdAt: "2026-12-05T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
  },
  {
    id: "def-dec",
    companyId: "c1",
    label: "Positioning Accuracy",
    key: "positioning_accuracy",
    description: null,
    dataType: "DECIMAL",
    unit: "mm",
    isRequired: false,
    defaultValue: null,
    options: null,
    validationRules: { min: 0.001, max: 0.5, decimalPrecision: 3 },
    isSearchable: false,
    isFilterable: false,
    isVisible: true,
    isActive: true,
    displayOrder: 2,
    usageCount: 0,
    createdById: null,
    updatedById: null,
    createdAt: "2026-12-05T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
  },
  {
    id: "def-bool",
    companyId: "c1",
    label: "Pallet Changer",
    key: "pallet_changer",
    description: null,
    dataType: "BOOLEAN",
    unit: null,
    isRequired: false,
    defaultValue: false,
    options: null,
    validationRules: null,
    isSearchable: false,
    isFilterable: true,
    isVisible: true,
    isActive: true,
    displayOrder: 3,
    usageCount: 0,
    createdById: null,
    updatedById: null,
    createdAt: "2026-12-05T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
  },
  {
    id: "def-date",
    companyId: "c1",
    label: "Laser Calibration Date",
    key: "laser_calibration_date",
    description: null,
    dataType: "DATE",
    unit: null,
    isRequired: false,
    defaultValue: null,
    options: null,
    validationRules: null,
    isSearchable: false,
    isFilterable: false,
    isVisible: true,
    isActive: true,
    displayOrder: 4,
    usageCount: 0,
    createdById: null,
    updatedById: null,
    createdAt: "2026-12-05T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
  },
  {
    id: "def-single",
    companyId: "c1",
    label: "Guideway Type",
    key: "guideway_type",
    description: null,
    dataType: "SINGLE_SELECT",
    unit: null,
    isRequired: false,
    defaultValue: null,
    options: [
      { value: "LINEAR", label: "Linear", isActive: true },
      { value: "BOX", label: "Box", isActive: true },
    ],
    validationRules: null,
    isSearchable: false,
    isFilterable: true,
    isVisible: true,
    isActive: true,
    displayOrder: 5,
    usageCount: 0,
    createdById: null,
    updatedById: null,
    createdAt: "2026-12-05T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
  },
  {
    id: "def-multi",
    companyId: "c1",
    label: "Special Capabilities",
    key: "special_capabilities",
    description: null,
    dataType: "MULTI_SELECT",
    unit: null,
    isRequired: false,
    defaultValue: null,
    options: [
      { value: "HIGH_SPEED", label: "High Speed", isActive: true },
      { value: "FIVE_FACE", label: "5-Face", isActive: true },
    ],
    validationRules: null,
    isSearchable: false,
    isFilterable: false,
    isVisible: true,
    isActive: true,
    displayOrder: 6,
    usageCount: 0,
    createdById: null,
    updatedById: null,
    createdAt: "2026-12-05T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
  },
  {
    id: "def-inactive",
    companyId: "c1",
    label: "Legacy Hydraulic Pressure",
    key: "legacy_hydraulic_pressure",
    description: null,
    dataType: "NUMBER",
    unit: "bar",
    isRequired: false,
    defaultValue: null,
    options: null,
    validationRules: null,
    isSearchable: false,
    isFilterable: false,
    isVisible: true,
    isActive: false,
    displayOrder: 7,
    usageCount: 1,
    createdById: null,
    updatedById: null,
    createdAt: "2026-12-05T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
  },
];

function fillRequiredStandardFields() {
  fireEvent.change(screen.getByLabelText(/Machine Code/i), { target: { value: "VMC-CUSTOM-01" } });
  fireEvent.change(screen.getByLabelText(/Machine Name/i), { target: { value: "VMC-CUSTOM" } });
  fireEvent.change(screen.getByLabelText(/X-Axis Travel/i), { target: { value: "800" } });
  fireEvent.change(screen.getByLabelText(/Y-Axis Travel/i), { target: { value: "500" } });
  fireEvent.change(screen.getByLabelText(/Z-Axis Travel/i), { target: { value: "500" } });
  fireEvent.change(screen.getByLabelText(/Max Workpiece Weight/i), { target: { value: "1000" } });
  fireEvent.change(screen.getByLabelText(/Max Spindle Speed/i), { target: { value: "12000" } });
  fireEvent.change(screen.getByLabelText(/Spindle Power/i), { target: { value: "20" } });
  fireEvent.change(screen.getByLabelText(/Tool Magazine \(ATC\)/i), { target: { value: "30" } });
  fireEvent.change(screen.getByLabelText(/Hourly Machine Rate/i), { target: { value: "1500" } });
}

describe("Machine Custom Attributes & Planner Reference UI", () => {
  it("renders Custom Specifications dynamically, validates required/numeric rules, and builds payload", async () => {
    const submitted: MachineFormValues[] = [];
    renderWithProviders(
      <MachineForm
        attributeDefinitions={TEST_DEFINITIONS}
        submitLabel="Register machine"
        isSubmitting={false}
        onCancel={vi.fn()}
        onSubmit={async (vals) => {
          submitted.push(vals);
        }}
      />,
    );

    expect(screen.getByText("6. Custom Specifications")).toBeInTheDocument();
    // Inactive field with no saved value must not appear on Create
    expect(screen.queryByLabelText(/Legacy Hydraulic Pressure/i)).not.toBeInTheDocument();

    fillRequiredStandardFields();

    // Submit without required Probe System -> shows validation error
    fireEvent.click(screen.getByRole("button", { name: "Register machine" }));
    await waitFor(() => {
      expect(screen.getByText("Probe System is required")).toBeInTheDocument();
    });
    expect(submitted).toHaveLength(0);

    // Enter invalid numeric min value
    fireEvent.change(screen.getByLabelText(/Probe System/i), {
      target: { value: "Renishaw OMP60" },
    });
    fireEvent.change(screen.getByLabelText(/Rotary Table Diameter/i), {
      target: { value: "50" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Register machine" }));
    await waitFor(() => {
      expect(screen.getByText("Must be at least 100")).toBeInTheDocument();
    });
    expect(submitted).toHaveLength(0);

    // Fix numeric & fill multi-select / date / decimal
    fireEvent.change(screen.getByLabelText(/Rotary Table Diameter/i), {
      target: { value: "250" },
    });
    fireEvent.change(screen.getByLabelText(/Positioning Accuracy/i), {
      target: { value: "0.004" },
    });
    fireEvent.change(screen.getByLabelText(/Laser Calibration Date/i), {
      target: { value: "2026-12-01" },
    });
    fireEvent.click(screen.getByText("High Speed"));

    fireEvent.click(screen.getByRole("button", { name: "Register machine" }));
    await waitFor(() => {
      expect(submitted).toHaveLength(1);
    });

    const payload = buildCreateMachinePayload(submitted[0]!);
    expect(payload.customAttributes).toEqual({
      probe_system: "Renishaw OMP60",
      rotary_table_diameter: 250,
      positioning_accuracy: 0.004,
      pallet_changer: false,
      laser_calibration_date: "2026-12-01",
      special_capabilities: ["HIGH_SPEED"],
    });
  });

  it("preserves inactive historical custom values when editing a machine", async () => {
    const baseMachine = {
      ...DEMO_MACHINES[0]!,
      customAttributes: {
        probe_system: "Renishaw OMP40-2",
        legacy_hydraulic_pressure: 65,
      },
    };
    const captured: MachineFormValues[] = [];

    renderWithProviders(
      <MachineForm
        initialMachine={baseMachine}
        attributeDefinitions={TEST_DEFINITIONS}
        submitLabel="Save changes"
        isSubmitting={false}
        onCancel={vi.fn()}
        onSubmit={async (vals) => {
          captured.push(vals);
        }}
      />,
    );

    const legacyInput = screen.getByLabelText(/Legacy Hydraulic Pressure/i) as HTMLInputElement;
    expect(legacyInput.disabled).toBe(true);
    expect(legacyInput.value).toBe("65");
    expect(screen.getByText("Inactive (historical)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => {
      expect(captured).toHaveLength(1);
    });

    const updatePayload = buildUpdateMachinePayload(captured[0]!);
    expect(updatePayload.customAttributes).toEqual({
      probe_system: "Renishaw OMP40-2",
      legacy_hydraulic_pressure: 65,
    });
  });

  it("supports creating and editing custom field definitions while locking used keys/types", async () => {
    const created: unknown[] = [];
    const { rerender } = renderWithProviders(
      <MachineAttributeFormDialog
        open
        onOpenChange={vi.fn()}
        onCreate={async (body) => {
          created.push(body);
        }}
        onUpdate={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Field Label/i), {
      target: { value: "Maximum Cutting Feed" },
    });
    expect((screen.getByLabelText(/Stable Key/i) as HTMLInputElement).value).toBe(
      "maximum_cutting_feed",
    );
    fireEvent.change(screen.getByLabelText(/Unit/i), { target: { value: "mm/min" } });

    fireEvent.click(screen.getByRole("button", { name: "Create field" }));
    await waitFor(() => {
      expect(created).toHaveLength(1);
    });

    // Edit used definition -> key must be disabled
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <ErpProvider>
          <MachineAttributeFormDialog
            open
            initialDefinition={TEST_DEFINITIONS[0]!}
            onOpenChange={vi.fn()}
            onCreate={vi.fn()}
            onUpdate={vi.fn()}
          />
        </ErpProvider>
      </QueryClientProvider>,
    );
    expect((screen.getByLabelText(/Stable Key/i) as HTMLInputElement).disabled).toBe(true);
  });

  it("exports standardized Planner ISO 513 and surface finish references", () => {
    expect(ISO_513_MATERIAL_GROUPS).toHaveLength(6);
    expect(SURFACE_FINISH_REQUIREMENTS).toHaveLength(4);
    expect(PLANNER_JOB_DEFAULT_CLEARANCES).toEqual({
      clearanceXMm: 50,
      clearanceYMm: 50,
      clearanceZMm: 80,
    });
    expect(PLANNER_RANKING_WEIGHTS.total).toBe(100);
  });
});
