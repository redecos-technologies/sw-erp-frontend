import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

import { MachineFilterBuilder } from "@/components/machines/machine-filter-builder";
import {
  buildAvailableFilterFields,
  OPERATORS_BY_DATA_TYPE,
  STANDARD_FILTER_FIELDS,
  validateConditionInput,
} from "@/components/machines/machine-filter-catalog";
import type {
  MachineAttributeDefinitionDto,
  MachineFilterSetDto,
  MachineFilterWarningDto,
} from "@/types/api";

const CUSTOM_DEFS: MachineAttributeDefinitionDto[] = [
  {
    id: "attr-rotary",
    companyId: "c1",
    label: "Rotary Table Diameter",
    key: "rotary_table_diameter",
    description: null,
    dataType: "NUMBER",
    unit: "mm",
    isRequired: false,
    defaultValue: null,
    options: null,
    validationRules: { min: 100, max: 2000 },
    isSearchable: true,
    isFilterable: true,
    isVisible: true,
    isActive: true,
    displayOrder: 1,
    usageCount: 2,
    createdById: null,
    updatedById: null,
    createdAt: "2026-12-05T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
  },
  {
    id: "attr-non-filterable",
    companyId: "c1",
    label: "Internal Asset Tag",
    key: "internal_asset_tag",
    description: null,
    dataType: "TEXT",
    unit: null,
    isRequired: false,
    defaultValue: null,
    options: null,
    validationRules: null,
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
    id: "attr-inactive",
    companyId: "c1",
    label: "Legacy Coolant Grade",
    key: "legacy_coolant_grade",
    description: null,
    dataType: "TEXT",
    unit: null,
    isRequired: false,
    defaultValue: null,
    options: null,
    validationRules: null,
    isSearchable: false,
    isFilterable: true,
    isVisible: true,
    isActive: false,
    displayOrder: 3,
    usageCount: 1,
    createdById: null,
    updatedById: null,
    createdAt: "2026-12-05T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
  },
];

const SAVED_SETS: MachineFilterSetDto[] = [
  {
    id: "fs-precision",
    companyId: "c1",
    name: "Precision 5-Axis Machines",
    description: "VMC 5-axis centres >= 12000 RPM with rotary table",
    filterConfig: {
      logic: "AND",
      conditions: [
        { source: "STANDARD", field: "machineSubtype", operator: "IS", value: "VMC" },
        { source: "STANDARD", field: "maxSpindleRpm", operator: "GTE", value: 12000 },
        { source: "CUSTOM", field: "rotary_table_diameter", operator: "GTE", value: 250 },
      ],
    },
    createdById: "u1",
    updatedById: "u1",
    createdAt: "2026-12-05T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
    warnings: [],
  },
  {
    id: "fs-legacy",
    companyId: "c1",
    name: "Legacy Coolant Filter",
    description: null,
    filterConfig: {
      logic: "AND",
      conditions: [
        { source: "CUSTOM", field: "legacy_coolant_grade", operator: "CONTAINS", value: "Synth" },
      ],
    },
    createdById: "u1",
    updatedById: "u1",
    createdAt: "2026-12-05T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
    warnings: [
      {
        field: "legacy_coolant_grade",
        label: "Legacy Coolant Grade",
        reason: "INACTIVE_ATTRIBUTE",
        message: 'Custom field "Legacy Coolant Grade" is inactive; historical values are still evaluated.',
      },
    ],
  },
];

function makeCallbacks() {
  return {
    onSelectFilterSet: vi.fn(),
    onApplyFilter: vi.fn(),
    onClearAll: vi.fn(),
    onCreateFilterSet: vi.fn(async (payload) => ({
      ...SAVED_SETS[0]!,
      id: "fs-created",
      name: payload.name,
      description: payload.description,
      filterConfig: payload.filterConfig,
    })),
    onUpdateFilterSet: vi.fn(async (id, payload) => ({
      ...SAVED_SETS[0]!,
      id,
      name: payload.name,
      description: payload.description,
      filterConfig: payload.filterConfig,
    })),
    onDuplicateFilterSet: vi.fn(async (id) => ({
      ...SAVED_SETS[0]!,
      id: `${id}-copy`,
      name: "Precision 5-Axis Machines (Copy)",
    })),
    onDeleteFilterSet: vi.fn(async () => undefined),
  };
}

describe("Machine Filter Catalog & Builder Component", () => {
  it("exposes all 21 standard fields and only active filterable custom attributes", () => {
    expect(STANDARD_FILTER_FIELDS).toHaveLength(21);

    const fields = buildAvailableFilterFields(CUSTOM_DEFS);
    const customFields = fields.filter((f) => f.source === "CUSTOM");

    expect(customFields.map((f) => f.field)).toEqual(["rotary_table_diameter"]);
    expect(fields.some((f) => f.field === "internal_asset_tag")).toBe(false);
    expect(fields.some((f) => f.field === "legacy_coolant_grade")).toBe(false);

    expect(OPERATORS_BY_DATA_TYPE.TEXT).toEqual([
      "EQUALS",
      "NOT_EQUALS",
      "CONTAINS",
      "NOT_CONTAINS",
      "STARTS_WITH",
    ]);
    expect(OPERATORS_BY_DATA_TYPE.NUMBER).toEqual(["EQUALS", "GT", "LT", "GTE", "LTE", "BETWEEN"]);
    expect(OPERATORS_BY_DATA_TYPE.BOOLEAN).toEqual(["IS_TRUE", "IS_FALSE"]);
    expect(OPERATORS_BY_DATA_TYPE.MULTI_SELECT).toEqual([
      "CONTAINS",
      "CONTAINS_ANY",
      "CONTAINS_ALL",
    ]);
  });

  it("validates condition inputs by data type and rejects invalid numeric ranges", () => {
    const numField = buildAvailableFilterFields(CUSTOM_DEFS).find(
      (f) => f.field === "rotary_table_diameter",
    );
    expect(
      validateConditionInput(
        { source: "CUSTOM", field: "rotary_table_diameter", operator: "EQUALS", value: "250.5" },
        numField,
      ),
    ).toBe("Must be a whole number");

    expect(
      validateConditionInput(
        {
          source: "CUSTOM",
          field: "rotary_table_diameter",
          operator: "BETWEEN",
          value: { min: 500, max: 200 },
        },
        numField,
      ),
    ).toBe("Min must be <= Max");

    expect(
      validateConditionInput(
        {
          source: "CUSTOM",
          field: "rotary_table_diameter",
          operator: "GTE",
          value: "250",
        },
        numField,
      ),
    ).toBeNull();
  });

  it("supports adding, removing, validating, and applying conditions", async () => {
    const callbacks = makeCallbacks();
    render(
      <MachineFilterBuilder
        customDefinitions={CUSTOM_DEFS}
        savedFilterSets={SAVED_SETS}
        selectedFilterSetId={null}
        appliedConfig={null}
        appliedWarnings={[]}
        matchingCount={4}
        isFiltering={false}
        canManageFilterSets={true}
        {...callbacks}
      />,
    );

    expect(screen.getByText(/No dynamic conditions configured/i)).toBeTruthy();

    fireEvent.click(screen.getAllByRole("button", { name: /Add condition/i })[0]!);
    expect(screen.getByTestId("filter-condition-row-0")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Add condition/i }));
    expect(screen.getByTestId("filter-condition-row-1")).toBeTruthy();
    expect(screen.getByText("WHERE")).toBeTruthy();
    expect(screen.getByText("AND")).toBeTruthy();

    // Remove the second condition before setting a value
    fireEvent.click(screen.getByRole("button", { name: "Remove condition 2" }));
    expect(screen.queryByTestId("filter-condition-row-1")).toBeNull();

    // Default field on Add Condition is machineSubtype (SINGLE_SELECT) with empty value -> triggers validation error
    fireEvent.click(screen.getByRole("button", { name: /Apply filter/i }));
    expect(screen.getByText(/Select an option/i)).toBeTruthy();
    expect(callbacks.onApplyFilter).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Clear all/i }));
    expect(callbacks.onClearAll).toHaveBeenCalledTimes(1);
  });

  it("displays saved set conditions, applies filters, opens Save dialog, and duplicates sets for Admin/Owner", async () => {
    const callbacks = makeCallbacks();
    render(
      <MachineFilterBuilder
        customDefinitions={CUSTOM_DEFS}
        savedFilterSets={SAVED_SETS}
        selectedFilterSetId="fs-precision"
        appliedConfig={SAVED_SETS[0]!.filterConfig}
        appliedWarnings={[]}
        matchingCount={2}
        isFiltering={false}
        canManageFilterSets={true}
        {...callbacks}
      />,
    );

    expect(screen.getByTestId("filter-condition-row-0")).toBeTruthy();
    expect(screen.getByTestId("filter-condition-row-1")).toBeTruthy();
    expect(screen.getByTestId("filter-condition-row-2")).toBeTruthy();
    expect(screen.getAllByText(/Precision 5-Axis Machines/i).length).toBeGreaterThanOrEqual(1);

    // Numeric inputs have populated values (12000 and 250)
    expect((screen.getByLabelText("Value 2") as HTMLInputElement).value).toBe("12000");
    expect((screen.getByLabelText("Value 3") as HTMLInputElement).value).toBe("250");

    // Edit second value and apply
    fireEvent.change(screen.getByLabelText("Value 2"), { target: { value: "15000" } });
    fireEvent.click(screen.getByRole("button", { name: /Apply filter/i }));

    expect(callbacks.onApplyFilter).toHaveBeenCalledWith(
      {
        logic: "AND",
        conditions: [
          { source: "STANDARD", field: "machineSubtype", operator: "IS", value: "VMC" },
          { source: "STANDARD", field: "maxSpindleRpm", operator: "GTE", value: 15000 },
          { source: "CUSTOM", field: "rotary_table_diameter", operator: "GTE", value: 250 },
        ],
      },
      "fs-precision",
    );

    // Duplicate saved filter set
    fireEvent.click(screen.getByRole("button", { name: /Duplicate/i }));
    await waitFor(() => {
      expect(callbacks.onDuplicateFilterSet).toHaveBeenCalledWith("fs-precision");
    });

    // Save as new dialog
    fireEvent.click(screen.getByRole("button", { name: /Save as new/i }));
    fireEvent.change(screen.getByLabelText(/Filter Set Name/i), {
      target: { value: "Ultra High Speed 5X" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Save filter set/i }));

    await waitFor(() => {
      expect(callbacks.onCreateFilterSet).toHaveBeenCalledTimes(1);
    });
  });

  it("shows inactive-field warning on legacy saved sets and hides save/delete controls for read-only Planner role", () => {
    const callbacks = makeCallbacks();
    const warnings: MachineFilterWarningDto[] = SAVED_SETS[1]!.warnings;

    render(
      <MachineFilterBuilder
        customDefinitions={CUSTOM_DEFS}
        savedFilterSets={SAVED_SETS}
        selectedFilterSetId="fs-legacy"
        appliedConfig={SAVED_SETS[1]!.filterConfig}
        appliedWarnings={warnings}
        matchingCount={1}
        isFiltering={false}
        canManageFilterSets={false}
        {...callbacks}
      />,
    );

    expect(screen.getByText(/Inactive or unavailable custom attribute warning/i)).toBeTruthy();
    expect(screen.getByText(/Inactive field/i)).toBeTruthy();

    // Planner cannot Update/Duplicate/Delete/Save
    expect(screen.queryByRole("button", { name: /Update saved/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Duplicate/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Delete$/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Save/i })).toBeNull();
  });
});
