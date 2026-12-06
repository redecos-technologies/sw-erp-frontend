import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, ChevronRight } from "lucide-react";
import { z } from "zod";

import { FormSection } from "@/components/common/page-header";
import {
  buildInitialCustomAttributes,
  CustomSpecificationsSection,
  normalizeCustomAttributesPayload,
  validateCustomAttributesForForm,
} from "@/components/machines/custom-specifications-section";
import {
  MACHINE_AXES_OPTIONS,
  MACHINE_CONTROLLER_BRAND_OPTIONS,
  MACHINE_COOLANT_OPTIONS,
  MACHINE_OPERATIONAL_STATUS_OPTIONS,
  MACHINE_SPINDLE_TAPER_OPTIONS,
  MACHINE_SUBTYPE_OPTIONS,
  SUGGESTED_MANUFACTURERS,
} from "@/components/machines/machine-options";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api-client";
import { useErp } from "@/context/erp-context";
import { canManageMachineAttributes, useMachineAttributesQuery } from "@/hooks/use-erp-queries";
import type {
  CreateMachineRequest,
  MachineAttributeDefinitionDto,
  MachineCoolantType,
  MachineDetailDto,
  UpdateMachineRequest,
} from "@/types/api";

const CURRENCY_REGEX = /^[A-Z]{3}$/;
const DECIMAL_MONEY_REGEX = /^\d{1,12}(\.\d{1,2})?$/;
const DECIMAL_POWER_REGEX = /^\d{1,6}(\.\d{1,2})?$/;
const DECIMAL_RATE_REGEX = /^\d{1,10}(\.\d{1,2})?$/;

const optionalText = (max: number, label: string) =>
  z.string().trim().max(max, `${label} must be at most ${max} characters`);

const requiredPositiveIntString = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .refine((value) => {
      const num = Number(value);
      return Number.isFinite(num) && Number.isInteger(num) && num > 0 && num <= max;
    }, `${label} must be a whole number greater than 0 (max ${max})`);

const optionalPositiveIntString = (label: string, max: number) =>
  z
    .string()
    .trim()
    .refine((value) => {
      if (value === "") return true;
      const num = Number(value);
      return Number.isFinite(num) && Number.isInteger(num) && num > 0 && num <= max;
    }, `${label} must be a whole number greater than 0 (max ${max})`);

const machineFormSchema = z
  .object({
    // Group 1: Identity & Status
    machineCode: z
      .string()
      .trim()
      .min(1, "Machine code is required")
      .max(64, "Machine code must be at most 64 characters"),
    machineName: z
      .string()
      .trim()
      .min(1, "Machine name is required")
      .max(150, "Machine name must be at most 150 characters"),
    machineSubtype: z.enum([
      "VMC",
      "HMC",
      "FIVE_AXIS_MACHINING_CENTER",
      "GANTRY_DOUBLE_COLUMN",
    ]),
    manufacturer: optionalText(120, "Manufacturer"),
    model: optionalText(120, "Model"),
    shopFloorBay: optionalText(150, "Shop floor / bay"),
    operationalStatus: z.enum(["ACTIVE", "MAINTENANCE", "BREAKDOWN"]),

    // Group 2: Kinematics & Envelope
    axesConfiguration: z.enum([
      "THREE_AXIS",
      "THREE_PLUS_ONE",
      "FIVE_AXIS_SIMULTANEOUS",
    ]),
    xTravelMm: requiredPositiveIntString("X-Axis Travel (mm)", 50000),
    yTravelMm: requiredPositiveIntString("Y-Axis Travel (mm)", 50000),
    zTravelMm: requiredPositiveIntString("Z-Axis Travel (mm)", 50000),
    tableLengthMm: optionalPositiveIntString("Table Length (mm)", 50000),
    tableWidthMm: optionalPositiveIntString("Table Width (mm)", 50000),
    maxWorkpieceWeightKg: requiredPositiveIntString("Max Workpiece Weight (kg)", 500000),

    // Group 3: Spindle, Tooling & Control
    maxSpindleRpm: requiredPositiveIntString("Max Spindle Speed (RPM)", 200000),
    spindlePowerKw: z
      .string()
      .trim()
      .min(1, "Spindle power (kW) is required")
      .refine(
        (value) => DECIMAL_POWER_REGEX.test(value) && Number(value) > 0,
        "Spindle power must be a decimal greater than 0 (e.g. 22.4)",
      ),
    spindleTaper: z.enum([
      "BT30",
      "BT40",
      "BT50",
      "HSK_A63",
      "HSK_A100",
      "HSK_E40",
      "CAT40",
      "ISO30",
    ]),
    atcCapacity: requiredPositiveIntString("Tool Magazine (ATC)", 1000),
    coolantTypes: z
      .array(z.enum(["FLOOD", "THROUGH_SPINDLE_TSC", "AIR_BLAST", "MQL_MIST"]))
      .min(1, "Select at least one coolant delivery type"),
    controllerBrand: z.enum([
      "NONE",
      "FANUC",
      "SIEMENS",
      "MITSUBISHI",
      "HAAS",
      "HEIDENHAIN",
      "BROTHER",
      "OTHER",
    ]),
    controllerModel: optionalText(80, "Controller model"),

    // Group 4: Commercial Costing
    hourlyRate: z
      .string()
      .trim()
      .min(1, "Hourly machine rate is required")
      .refine(
        (value) => DECIMAL_RATE_REGEX.test(value) && Number(value) >= 0,
        "Hourly rate must be a non-negative decimal (e.g. 1350 or 1350.00)",
      ),

    // Group 5: Asset & Admin (Optional, collapsed by default)
    serialNumber: optionalText(100, "Serial number"),
    purchaseDate: z.string(),
    installDate: z.string(),
    warrantyStart: z.string(),
    warrantyEnd: z.string(),
    purchaseCost: z
      .string()
      .trim()
      .refine(
        (value) => value === "" || DECIMAL_MONEY_REGEX.test(value),
        "Purchase cost must be a non-negative decimal (e.g. 4500000)",
      ),
    currencyCode: z
      .string()
      .trim()
      .transform((value) => value.toUpperCase())
      .refine(
        (value) => value === "" || CURRENCY_REGEX.test(value),
        "Currency code must be a 3-letter ISO code (e.g. INR, USD)",
      ),
    notes: optionalText(2000, "Maintenance / setup notes"),
    customAttributes: z.record(z.string(), z.unknown()).optional(),
  })
  .superRefine((values, ctx) => {
    if (values.purchaseDate && values.installDate && values.installDate < values.purchaseDate) {
      ctx.addIssue({
        code: "custom",
        path: ["installDate"],
        message: "Install date cannot precede purchase date",
      });
    }
    if (values.warrantyStart && values.warrantyEnd && values.warrantyEnd < values.warrantyStart) {
      ctx.addIssue({
        code: "custom",
        path: ["warrantyEnd"],
        message: "Warranty end date cannot precede warranty start date",
      });
    }
  });

export type MachineFormValues = z.infer<typeof machineFormSchema>;

const ASSET_FIELDS: ReadonlySet<keyof MachineFormValues> = new Set([
  "serialNumber",
  "purchaseDate",
  "installDate",
  "warrantyStart",
  "warrantyEnd",
  "purchaseCost",
  "currencyCode",
  "notes",
]);

function numToStr(value?: number | string | null): string {
  return value === undefined || value === null ? "" : String(value);
}

function getDefaultValues(machine?: MachineDetailDto | null): MachineFormValues {
  return {
    machineCode: machine?.machineCode ?? "",
    machineName: machine?.machineName ?? "",
    machineSubtype: machine?.machineSubtype ?? "VMC",
    manufacturer: machine?.manufacturer ?? "",
    model: machine?.model ?? "",
    shopFloorBay: machine?.shopFloorBay ?? "",
    operationalStatus: machine?.operationalStatus ?? "ACTIVE",
    axesConfiguration: machine?.axesConfiguration ?? "THREE_AXIS",
    xTravelMm: numToStr(machine?.xTravelMm),
    yTravelMm: numToStr(machine?.yTravelMm),
    zTravelMm: numToStr(machine?.zTravelMm),
    tableLengthMm: numToStr(machine?.tableLengthMm),
    tableWidthMm: numToStr(machine?.tableWidthMm),
    maxWorkpieceWeightKg: numToStr(machine?.maxWorkpieceWeightKg),
    maxSpindleRpm: numToStr(machine?.maxSpindleRpm),
    spindlePowerKw: numToStr(machine?.spindlePowerKw),
    spindleTaper: machine?.spindleTaper ?? "BT40",
    atcCapacity: numToStr(machine?.atcCapacity),
    coolantTypes:
      machine && machine.coolantTypes.length > 0 ? machine.coolantTypes : ["FLOOD"],
    controllerBrand: machine?.controllerBrand ?? "NONE",
    controllerModel: machine?.controllerModel ?? "",
    hourlyRate: numToStr(machine?.hourlyRate),
    serialNumber: machine?.serialNumber ?? "",
    purchaseDate: machine?.purchaseDate ?? "",
    installDate: machine?.installDate ?? "",
    warrantyStart: machine?.warrantyStart ?? "",
    warrantyEnd: machine?.warrantyEnd ?? "",
    purchaseCost: machine?.purchaseCost ?? "",
    currencyCode: machine?.currencyCode ?? "",
    notes: machine?.notes ?? "",
    customAttributes: machine?.customAttributes ? { ...machine.customAttributes } : undefined,
  };
}

function toNullable(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export function buildCreateMachinePayload(values: MachineFormValues): CreateMachineRequest {
  const payload: CreateMachineRequest = {
    machineCode: values.machineCode.trim(),
    machineName: values.machineName.trim(),
    machineSubtype: values.machineSubtype,
    operationalStatus: values.operationalStatus,
    axesConfiguration: values.axesConfiguration,
    xTravelMm: Number(values.xTravelMm.trim()),
    yTravelMm: Number(values.yTravelMm.trim()),
    zTravelMm: Number(values.zTravelMm.trim()),
    maxWorkpieceWeightKg: Number(values.maxWorkpieceWeightKg.trim()),
    maxSpindleRpm: Number(values.maxSpindleRpm.trim()),
    spindlePowerKw: values.spindlePowerKw.trim(),
    spindleTaper: values.spindleTaper,
    atcCapacity: Number(values.atcCapacity.trim()),
    coolantTypes: values.coolantTypes,
    hourlyRate: values.hourlyRate.trim(),
  };

  if (values.manufacturer.trim()) payload.manufacturer = values.manufacturer.trim();
  if (values.model.trim()) payload.model = values.model.trim();
  if (values.shopFloorBay.trim()) payload.shopFloorBay = values.shopFloorBay.trim();
  if (values.tableLengthMm.trim()) payload.tableLengthMm = Number(values.tableLengthMm.trim());
  if (values.tableWidthMm.trim()) payload.tableWidthMm = Number(values.tableWidthMm.trim());
  if (values.controllerBrand !== "NONE") payload.controllerBrand = values.controllerBrand;
  if (values.controllerModel.trim()) payload.controllerModel = values.controllerModel.trim();
  if (values.serialNumber.trim()) payload.serialNumber = values.serialNumber.trim();
  if (values.purchaseDate) payload.purchaseDate = values.purchaseDate;
  if (values.installDate) payload.installDate = values.installDate;
  if (values.warrantyStart) payload.warrantyStart = values.warrantyStart;
  if (values.warrantyEnd) payload.warrantyEnd = values.warrantyEnd;
  if (values.purchaseCost.trim()) payload.purchaseCost = values.purchaseCost.trim();
  if (values.currencyCode.trim()) payload.currencyCode = values.currencyCode.trim().toUpperCase();
  if (values.notes.trim()) payload.notes = values.notes.trim();
  if (values.customAttributes && Object.keys(values.customAttributes).length > 0) {
    payload.customAttributes = values.customAttributes;
  }

  return payload;
}

export function buildUpdateMachinePayload(values: MachineFormValues): UpdateMachineRequest {
  return {
    machineCode: values.machineCode.trim(),
    machineName: values.machineName.trim(),
    machineSubtype: values.machineSubtype,
    manufacturer: toNullable(values.manufacturer),
    model: toNullable(values.model),
    shopFloorBay: toNullable(values.shopFloorBay),
    operationalStatus: values.operationalStatus,
    axesConfiguration: values.axesConfiguration,
    xTravelMm: Number(values.xTravelMm.trim()),
    yTravelMm: Number(values.yTravelMm.trim()),
    zTravelMm: Number(values.zTravelMm.trim()),
    tableLengthMm: values.tableLengthMm.trim() ? Number(values.tableLengthMm.trim()) : null,
    tableWidthMm: values.tableWidthMm.trim() ? Number(values.tableWidthMm.trim()) : null,
    maxWorkpieceWeightKg: Number(values.maxWorkpieceWeightKg.trim()),
    maxSpindleRpm: Number(values.maxSpindleRpm.trim()),
    spindlePowerKw: values.spindlePowerKw.trim(),
    spindleTaper: values.spindleTaper,
    atcCapacity: Number(values.atcCapacity.trim()),
    coolantTypes: values.coolantTypes,
    controllerBrand: values.controllerBrand === "NONE" ? null : values.controllerBrand,
    controllerModel: toNullable(values.controllerModel),
    hourlyRate: values.hourlyRate.trim(),
    serialNumber: toNullable(values.serialNumber),
    purchaseDate: toNullable(values.purchaseDate),
    installDate: toNullable(values.installDate),
    warrantyStart: toNullable(values.warrantyStart),
    warrantyEnd: toNullable(values.warrantyEnd),
    purchaseCost: toNullable(values.purchaseCost),
    currencyCode: toNullable(values.currencyCode.toUpperCase()),
    notes: toNullable(values.notes),
    ...(values.customAttributes !== undefined
      ? { customAttributes: values.customAttributes }
      : {}),
  };
}

const KNOWN_FIELDS = new Set<keyof MachineFormValues>([
  "machineCode",
  "machineName",
  "machineSubtype",
  "manufacturer",
  "model",
  "shopFloorBay",
  "operationalStatus",
  "axesConfiguration",
  "xTravelMm",
  "yTravelMm",
  "zTravelMm",
  "tableLengthMm",
  "tableWidthMm",
  "maxWorkpieceWeightKg",
  "maxSpindleRpm",
  "spindlePowerKw",
  "spindleTaper",
  "atcCapacity",
  "coolantTypes",
  "controllerBrand",
  "controllerModel",
  "hourlyRate",
  "serialNumber",
  "purchaseDate",
  "installDate",
  "warrantyStart",
  "warrantyEnd",
  "purchaseCost",
  "currencyCode",
  "notes",
]);

interface MachineFormProps {
  initialMachine?: MachineDetailDto | null | undefined;
  attributeDefinitions?: readonly MachineAttributeDefinitionDto[] | undefined;
  submitLabel: string;
  isSubmitting: boolean;
  onCancel: () => void;
  onSubmit: (values: MachineFormValues) => Promise<void>;
}

export function MachineForm({
  initialMachine,
  attributeDefinitions,
  submitLabel,
  isSubmitting,
  onCancel,
  onSubmit,
}: MachineFormProps) {
  const { role, authUser } = useErp();
  const attributesQuery = useMachineAttributesQuery({ includeInactive: true });
  const resolvedDefinitions = useMemo(
    () => attributeDefinitions ?? attributesQuery.data ?? [],
    [attributeDefinitions, attributesQuery.data],
  );
  const canManageDefs = canManageMachineAttributes(role, authUser?.permissions);
  const isEditing = Boolean(initialMachine);

  const [assetAdminOpen, setAssetAdminOpen] = useState(false);
  const [customValues, setCustomValues] = useState<Record<string, unknown>>(() =>
    buildInitialCustomAttributes(
      resolvedDefinitions,
      initialMachine?.customAttributes,
      isEditing,
    ),
  );
  const [customErrors, setCustomErrors] = useState<Record<string, string>>({});

  const form = useForm<MachineFormValues>({
    resolver: zodResolver(machineFormSchema),
    defaultValues: getDefaultValues(initialMachine),
  });

  useEffect(() => {
    if (initialMachine) {
      form.reset(getDefaultValues(initialMachine));
      setCustomValues(
        initialMachine.customAttributes ? { ...initialMachine.customAttributes } : {},
      );
      setCustomErrors({});
    }
  }, [initialMachine, form]);

  useEffect(() => {
    if (isEditing || resolvedDefinitions.length === 0) return;
    setCustomValues((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const def of resolvedDefinitions) {
        if (!def.isActive) continue;
        if (
          next[def.key] === undefined &&
          def.defaultValue !== undefined &&
          def.defaultValue !== null &&
          def.defaultValue !== ""
        ) {
          next[def.key] = def.defaultValue;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [isEditing, resolvedDefinitions]);

  async function handleSubmit(values: MachineFormValues) {
    const mode = isEditing ? "update" : "create";
    const existingCustom = initialMachine?.customAttributes ?? {};
    const validationErrors = validateCustomAttributesForForm(
      customValues,
      resolvedDefinitions,
      mode,
      existingCustom,
    );
    if (Object.keys(validationErrors).length > 0) {
      setCustomErrors(validationErrors);
      return;
    }
    setCustomErrors({});

    const normalizedCustom = normalizeCustomAttributesPayload(
      customValues,
      resolvedDefinitions,
      mode,
      existingCustom,
    );

    try {
      await onSubmit({
        ...values,
        customAttributes:
          mode === "create" && Object.keys(normalizedCustom).length === 0
            ? undefined
            : normalizedCustom,
      });
    } catch (error) {
      if (error instanceof ApiError) {
        let machineCodeFieldErrorSet = false;
        if (error.fieldErrors) {
          let hasAssetError = false;
          const nextCustomErrors: Record<string, string> = {};
          for (const detail of error.fieldErrors) {
            if (!detail.message) continue;
            if (detail.path.startsWith("customAttributes.")) {
              const attrKey = detail.path.slice("customAttributes.".length);
              nextCustomErrors[attrKey] = detail.message;
              continue;
            }
            if (KNOWN_FIELDS.has(detail.path as keyof MachineFormValues)) {
              const key = detail.path as keyof MachineFormValues;
              form.setError(key, { message: detail.message });
              if (key === "machineCode") machineCodeFieldErrorSet = true;
              if (ASSET_FIELDS.has(key)) hasAssetError = true;
            }
          }
          if (Object.keys(nextCustomErrors).length > 0) {
            setCustomErrors(nextCustomErrors);
          }
          if (hasAssetError) setAssetAdminOpen(true);
        }
        if (
          error.status === 409 &&
          !machineCodeFieldErrorSet &&
          error.message.toLowerCase().includes("machine code")
        ) {
          form.setError("machineCode", { message: error.message });
        }
      }
      if (error instanceof Error) {
        form.setError("root", { message: error.message });
      }
    }
  }

  function onInvalid() {
    const errors = form.formState.errors;
    for (const key of Object.keys(errors) as Array<keyof MachineFormValues>) {
      if (ASSET_FIELDS.has(key)) {
        setAssetAdminOpen(true);
        break;
      }
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit, onInvalid)} className="divide-y">
        {form.formState.errors.root?.message && (
          <div className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {form.formState.errors.root.message}
          </div>
        )}

        {/* Section 1: Identity & Status */}
        <FormSection
          title="1. Identity & Status"
          description="Core machine identifier, CNC classification, OEM details, shop floor bay, and operational status."
        >
          <FormField
            control={form.control}
            name="machineCode"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Machine Code *</FormLabel>
                <FormControl>
                  <Input
                    placeholder="Enter machine code (e.g. VMC-01)"
                    className="font-mono"
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  Unique identifier for this machine within your company.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="machineName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Machine Name *</FormLabel>
                <FormControl>
                  <Input placeholder="VMC-01 (Haas VF-2SS)" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="machineSubtype"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Machine Sub-Type *</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select machine sub-type" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {MACHINE_SUBTYPE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="operationalStatus"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Operational Status *</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select operational status" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {MACHINE_OPERATIONAL_STATUS_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="manufacturer"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Manufacturer (OEM)</FormLabel>
                <div>
                  <FormControl>
                    <Input
                      list="cnc-suggested-manufacturers"
                      placeholder="Haas, Makino, DMG MORI, Mazak..."
                      {...field}
                    />
                  </FormControl>
                  <datalist id="cnc-suggested-manufacturers">
                    {SUGGESTED_MANUFACTURERS.map((oem) => (
                      <option key={oem} value={oem} />
                    ))}
                  </datalist>
                </div>
                <FormDescription>Choose a suggested OEM or type any manufacturer.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="model"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Model</FormLabel>
                <FormControl>
                  <Input placeholder="VF-2SS / DMU 50 3rd Gen" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="shopFloorBay"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Shop Floor / Bay</FormLabel>
                <FormControl>
                  <Input placeholder="Floor 1 - Bay A / Precision Cell" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </FormSection>

        {/* Section 2: Kinematics & Envelope */}
        <FormSection
          title="2. Kinematics & Envelope"
          description="Axis capability, working travel envelope (mm), optional table dimensions, and payload limit (kg)."
        >
          <FormField
            control={form.control}
            name="axesConfiguration"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Axes Configuration *</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select axes configuration" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {MACHINE_AXES_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="xTravelMm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>X-Axis Travel (mm) *</FormLabel>
                <div className="relative">
                  <FormControl>
                    <Input type="number" min={1} step={1} placeholder="762" className="pr-12" {...field} />
                  </FormControl>
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    mm
                  </span>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="yTravelMm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Y-Axis Travel (mm) *</FormLabel>
                <div className="relative">
                  <FormControl>
                    <Input type="number" min={1} step={1} placeholder="406" className="pr-12" {...field} />
                  </FormControl>
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    mm
                  </span>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="zTravelMm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Z-Axis Travel (mm) *</FormLabel>
                <div className="relative">
                  <FormControl>
                    <Input type="number" min={1} step={1} placeholder="508" className="pr-12" {...field} />
                  </FormControl>
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    mm
                  </span>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="maxWorkpieceWeightKg"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Max Workpiece Weight (kg) *</FormLabel>
                <div className="relative">
                  <FormControl>
                    <Input type="number" min={1} step={1} placeholder="1361" className="pr-10" {...field} />
                  </FormControl>
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    kg
                  </span>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="tableLengthMm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Table Length (mm)</FormLabel>
                <div className="relative">
                  <FormControl>
                    <Input type="number" min={1} step={1} placeholder="914" className="pr-12" {...field} />
                  </FormControl>
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    mm
                  </span>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="tableWidthMm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Table Width (mm)</FormLabel>
                <div className="relative">
                  <FormControl>
                    <Input type="number" min={1} step={1} placeholder="457" className="pr-12" {...field} />
                  </FormControl>
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    mm
                  </span>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
        </FormSection>

        {/* Section 3: Spindle, Tooling & Control */}
        <FormSection
          title="3. Spindle, Tooling & Control"
          description="Spindle speed, power rating, tool interface taper, ATC pockets, coolant delivery options, and CNC controller."
        >
          <FormField
            control={form.control}
            name="maxSpindleRpm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Max Spindle Speed (RPM) *</FormLabel>
                <div className="relative">
                  <FormControl>
                    <Input type="number" min={1} step={1} placeholder="12000" className="pr-14" {...field} />
                  </FormControl>
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    RPM
                  </span>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="spindlePowerKw"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Spindle Power (kW) *</FormLabel>
                <div className="relative">
                  <FormControl>
                    <Input
                      type="number"
                      min={0.01}
                      step="0.01"
                      placeholder="22.4"
                      className="pr-12"
                      {...field}
                    />
                  </FormControl>
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    kW
                  </span>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="spindleTaper"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Spindle Taper *</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select spindle taper" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {MACHINE_SPINDLE_TAPER_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="atcCapacity"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Tool Magazine (ATC) *</FormLabel>
                <div className="relative">
                  <FormControl>
                    <Input type="number" min={1} step={1} placeholder="30" className="pr-16" {...field} />
                  </FormControl>
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    Pockets
                  </span>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="coolantTypes"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Coolant Delivery Types *</FormLabel>
                <div
                  role="group"
                  aria-label="Coolant Delivery Types"
                  className="grid gap-2 pt-1 sm:grid-cols-2"
                >
                  {MACHINE_COOLANT_OPTIONS.map((opt) => {
                    const checked = field.value.includes(opt.value);
                    return (
                      <label
                        key={opt.value}
                        className="flex cursor-pointer items-center gap-2.5 rounded-md border bg-background px-3 py-2 text-sm hover:bg-muted/40"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(nextChecked) => {
                            const nextSet = new Set<MachineCoolantType>(field.value);
                            if (nextChecked) {
                              nextSet.add(opt.value);
                            } else {
                              nextSet.delete(opt.value);
                            }
                            field.onChange(Array.from(nextSet));
                          }}
                        />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
                <FormDescription>
                  Select all coolant delivery methods supported on this machine.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="controllerBrand"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Controller Brand</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Optional controller brand" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="NONE">Unspecified</SelectItem>
                    {MACHINE_CONTROLLER_BRAND_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="controllerModel"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Controller Model</FormLabel>
                <FormControl>
                  <Input placeholder="NGC / 840D sl / Pro 6 (31i-B)" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </FormSection>

        {/* Section 4: Commercial Costing */}
        <FormSection
          title="4. Commercial Costing"
          description="Hourly machine billing/costing rate in INR per hour."
        >
          <FormField
            control={form.control}
            name="hourlyRate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Hourly Machine Rate (₹/hour) *</FormLabel>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    ₹
                  </span>
                  <FormControl>
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="1350"
                      className="pl-7 pr-14"
                      {...field}
                    />
                  </FormControl>
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    /hour
                  </span>
                </div>
                <FormDescription>Enter INR per hour (e.g. 1350 for ₹1,350/hour).</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </FormSection>

        {/* Section 5: Asset & Admin (Collapsed by default) */}
        <div className="py-5">
          <button
            type="button"
            aria-expanded={assetAdminOpen}
            onClick={() => setAssetAdminOpen((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-md border bg-muted/30 px-4 py-3 text-left transition-colors hover:bg-muted/50"
          >
            <div>
              <div className="text-sm font-semibold">5. Asset & Admin (Optional)</div>
              <p className="text-xs text-muted-foreground">
                Serial number, purchase/install/warranty dates, purchase cost, currency, and setup notes.
              </p>
            </div>
            {assetAdminOpen ? (
              <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
            ) : (
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            )}
          </button>

          {assetAdminOpen && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2" data-testid="asset-admin-fields">
              <FormField
                control={form.control}
                name="serialNumber"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Serial Number</FormLabel>
                    <FormControl>
                      <Input placeholder="SN-VF2SS-8841" {...field} />
                    </FormControl>
                    <FormDescription>
                      Unique within your company when supplied. Blank values do not conflict.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="purchaseDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Purchase Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="installDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Install Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="warrantyStart"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Warranty Start</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="warrantyEnd"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Warranty End</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="purchaseCost"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Purchase Cost</FormLabel>
                    <FormControl>
                      <Input placeholder="4500000" {...field} />
                    </FormControl>
                    <FormDescription>Exact decimal amount without currency symbol.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="currencyCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Currency Code</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="INR"
                        maxLength={3}
                        value={field.value}
                        onChange={(event) => field.onChange(event.target.value.toUpperCase())}
                        onBlur={field.onBlur}
                        name={field.name}
                        ref={field.ref}
                      />
                    </FormControl>
                    <FormDescription>3-letter ISO currency code (e.g. INR, USD, EUR).</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Maintenance / Setup Notes</FormLabel>
                    <FormControl>
                      <Textarea
                        rows={3}
                        placeholder="Foundation requirements, voltage/air supply, calibration schedule..."
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          )}
        </div>

        {/* Section 6: Custom Specifications */}
        <CustomSpecificationsSection
          definitions={resolvedDefinitions}
          values={customValues}
          existingValues={initialMachine?.customAttributes ?? {}}
          errors={customErrors}
          canManageDefinitions={canManageDefs}
          onChange={(key, nextVal) => {
            setCustomValues((prev) => ({ ...prev, [key]: nextVal }));
            setCustomErrors((prev) => {
              if (!prev[key]) return prev;
              const copy = { ...prev };
              delete copy[key];
              return copy;
            });
          }}
        />

        <div className="flex items-center justify-end gap-2 pt-5">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : submitLabel}
          </Button>
        </div>
      </form>
    </Form>
  );
}
