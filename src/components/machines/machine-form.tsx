import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { FormSection } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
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
import type {
  CreateMachineRequest,
  MachineCategory,
  MachineDetailDto,
  MachineSpecificationsDto,
  MachineType,
  UpdateMachineRequest,
} from "@/types/api";

export const MACHINE_TYPE_OPTIONS: Array<{ value: MachineType; label: string }> = [
  { value: "VMC", label: "Vertical Machining Center (VMC)" },
  { value: "HMC", label: "Horizontal Machining Center (HMC)" },
  { value: "CNC_MILLING", label: "CNC Milling" },
  { value: "CNC_LATHE", label: "CNC Turning / Lathe" },
  { value: "WIRE_EDM", label: "Wire EDM" },
  { value: "EDM", label: "Sink / Spark EDM" },
  { value: "SURFACE_GRINDING", label: "Surface Grinding" },
  { value: "CYLINDRICAL_GRINDING", label: "Cylindrical Grinding" },
  { value: "DRILLING", label: "Drilling Machine" },
  { value: "BORING", label: "Boring Machine" },
  { value: "LASER_CUTTING", label: "Laser Cutting" },
  { value: "OTHER", label: "Other Equipment" },
];

export const MACHINE_CATEGORY_OPTIONS: Array<{ value: MachineCategory; label: string }> = [
  { value: "MILLING", label: "Milling" },
  { value: "TURNING", label: "Turning" },
  { value: "EDM", label: "EDM" },
  { value: "GRINDING", label: "Grinding" },
  { value: "DRILLING", label: "Drilling" },
  { value: "BORING", label: "Boring" },
  { value: "FABRICATION", label: "Fabrication" },
  { value: "OTHER", label: "Other" },
];

const CURRENCY_REGEX = /^[A-Z]{3}$/;
const DECIMAL_MONEY_REGEX = /^\d{1,12}(\.\d{1,2})?$/;

const optionalText = (max: number, label: string) =>
  z.string().trim().max(max, `${label} must be at most ${max} characters`);

const optionalPositiveNumberString = (label: string, max: number, integerOnly = false) =>
  z
    .string()
    .trim()
    .refine((value) => {
      if (value === "") return true;
      const num = Number(value);
      if (!Number.isFinite(num) || num <= 0 || num > max) return false;
      return integerOnly ? Number.isInteger(num) : true;
    }, `${label} must be a positive ${integerOnly ? "whole number" : "number"} up to ${max}`);

const machineFormSchema = z
  .object({
    machineName: z
      .string()
      .trim()
      .min(1, "Machine name is required")
      .max(150, "Machine name must be at most 150 characters"),
    machineType: z.enum([
      "VMC",
      "HMC",
      "CNC_MILLING",
      "CNC_LATHE",
      "WIRE_EDM",
      "EDM",
      "SURFACE_GRINDING",
      "CYLINDRICAL_GRINDING",
      "DRILLING",
      "BORING",
      "LASER_CUTTING",
      "OTHER",
    ]),
    machineCategory: z.enum([
      "NONE",
      "MILLING",
      "TURNING",
      "EDM",
      "GRINDING",
      "DRILLING",
      "BORING",
      "FABRICATION",
      "OTHER",
    ]),
    manufacturer: optionalText(120, "Manufacturer"),
    model: optionalText(120, "Model"),
    serialNumber: optionalText(100, "Serial number"),
    locationName: optionalText(150, "Location"),
    description: optionalText(1000, "Description"),
    purchaseDate: z.string(),
    installationDate: z.string(),
    commissioningDate: z.string(),
    warrantyStartDate: z.string(),
    warrantyEndDate: z.string(),
    purchaseReference: optionalText(120, "Purchase reference"),
    purchaseCost: z
      .string()
      .trim()
      .refine(
        (value) => value === "" || DECIMAL_MONEY_REGEX.test(value),
        "Purchase cost must be a non-negative decimal (e.g. 4500000.00)",
      ),
    currencyCode: z
      .string()
      .trim()
      .transform((value) => value.toUpperCase())
      .refine(
        (value) => value === "" || CURRENCY_REGEX.test(value),
        "Currency code must be a 3-letter ISO code (e.g. INR, USD)",
      ),
    axes: optionalPositiveNumberString("Axes", 12, true),
    xTravelMm: optionalPositiveNumberString("X travel (mm)", 50000),
    yTravelMm: optionalPositiveNumberString("Y travel (mm)", 50000),
    zTravelMm: optionalPositiveNumberString("Z travel (mm)", 50000),
    spindleMaxRpm: optionalPositiveNumberString("Max spindle speed (RPM)", 200000, true),
    tableSizeMm: optionalText(80, "Table size"),
    maxWorkpieceWeightKg: optionalPositiveNumberString("Max workpiece weight (kg)", 500000),
    controllerBrand: optionalText(80, "Controller brand"),
    controllerModel: optionalText(80, "Controller model"),
    toolMagazineCapacity: optionalPositiveNumberString("Tool magazine capacity", 1000, true),
    chuckSizeMm: optionalPositiveNumberString("Chuck size (mm)", 10000),
    swingDiameterMm: optionalPositiveNumberString("Swing diameter (mm)", 10000),
    maxTurningLengthMm: optionalPositiveNumberString("Max turning length (mm)", 50000),
    wireDiameterMm: optionalPositiveNumberString("Wire diameter (mm)", 10),
    powerRatingKw: optionalPositiveNumberString("Power rating (kW)", 10000),
    coolantType: optionalText(60, "Coolant type"),
    specNotes: optionalText(500, "Specification notes"),
    notes: optionalText(2000, "Notes"),
  })
  .superRefine((values, ctx) => {
    if (
      values.installationDate &&
      values.commissioningDate &&
      values.commissioningDate < values.installationDate
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["commissioningDate"],
        message: "Commissioning date cannot precede installation date",
      });
    }
    if (
      values.warrantyStartDate &&
      values.warrantyEndDate &&
      values.warrantyEndDate < values.warrantyStartDate
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["warrantyEndDate"],
        message: "Warranty end date cannot precede warranty start date",
      });
    }
  });

export type MachineFormValues = z.infer<typeof machineFormSchema>;

function numToStr(value?: number | null): string {
  return value === undefined || value === null ? "" : String(value);
}

function getDefaultValues(machine?: MachineDetailDto | null): MachineFormValues {
  const specs = machine?.specifications;
  return {
    machineName: machine?.machineName ?? "",
    machineType: machine?.machineType ?? "VMC",
    machineCategory: machine?.machineCategory ?? "NONE",
    manufacturer: machine?.manufacturer ?? "",
    model: machine?.model ?? "",
    serialNumber: machine?.serialNumber ?? "",
    locationName: machine?.locationName ?? "",
    description: machine?.description ?? "",
    purchaseDate: machine?.purchaseDate ?? "",
    installationDate: machine?.installationDate ?? "",
    commissioningDate: machine?.commissioningDate ?? "",
    warrantyStartDate: machine?.warrantyStartDate ?? "",
    warrantyEndDate: machine?.warrantyEndDate ?? "",
    purchaseReference: machine?.purchaseReference ?? "",
    purchaseCost: machine?.purchaseCost ?? "",
    currencyCode: machine?.currencyCode ?? "",
    axes: numToStr(specs?.axes),
    xTravelMm: numToStr(specs?.xTravelMm),
    yTravelMm: numToStr(specs?.yTravelMm),
    zTravelMm: numToStr(specs?.zTravelMm),
    spindleMaxRpm: numToStr(specs?.spindleMaxRpm),
    tableSizeMm: specs?.tableSizeMm ?? "",
    maxWorkpieceWeightKg: numToStr(specs?.maxWorkpieceWeightKg),
    controllerBrand: specs?.controllerBrand ?? "",
    controllerModel: specs?.controllerModel ?? "",
    toolMagazineCapacity: numToStr(specs?.toolMagazineCapacity),
    chuckSizeMm: numToStr(specs?.chuckSizeMm),
    swingDiameterMm: numToStr(specs?.swingDiameterMm),
    maxTurningLengthMm: numToStr(specs?.maxTurningLengthMm),
    wireDiameterMm: numToStr(specs?.wireDiameterMm),
    powerRatingKw: numToStr(specs?.powerRatingKw),
    coolantType: specs?.coolantType ?? "",
    specNotes: specs?.notes ?? "",
    notes: machine?.notes ?? "",
  };
}

function toNullable(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function buildSpecsPayload(
  values: MachineFormValues,
  includeEmptyAsNull: boolean,
  existingSpecs?: MachineSpecificationsDto | null,
): Partial<MachineSpecificationsDto> | null | undefined {
  const numericFields: Array<[keyof MachineSpecificationsDto, string]> = [
    ["axes", values.axes],
    ["xTravelMm", values.xTravelMm],
    ["yTravelMm", values.yTravelMm],
    ["zTravelMm", values.zTravelMm],
    ["spindleMaxRpm", values.spindleMaxRpm],
    ["maxWorkpieceWeightKg", values.maxWorkpieceWeightKg],
    ["toolMagazineCapacity", values.toolMagazineCapacity],
    ["chuckSizeMm", values.chuckSizeMm],
    ["swingDiameterMm", values.swingDiameterMm],
    ["maxTurningLengthMm", values.maxTurningLengthMm],
    ["wireDiameterMm", values.wireDiameterMm],
    ["powerRatingKw", values.powerRatingKw],
  ];

  const stringFields: Array<[keyof MachineSpecificationsDto, string]> = [
    ["tableSizeMm", values.tableSizeMm],
    ["controllerBrand", values.controllerBrand],
    ["controllerModel", values.controllerModel],
    ["coolantType", values.coolantType],
    ["notes", values.specNotes],
  ];

  const specPatch: Partial<MachineSpecificationsDto> = {};
  let hasAnyNonNull = false;

  for (const [key, raw] of numericFields) {
    const trimmed = raw.trim();
    if (trimmed !== "") {
      (specPatch as Record<string, unknown>)[key] = Number(trimmed);
      hasAnyNonNull = true;
    } else if (includeEmptyAsNull && existingSpecs && existingSpecs[key] != null) {
      (specPatch as Record<string, unknown>)[key] = null;
    }
  }

  for (const [key, raw] of stringFields) {
    const trimmed = raw.trim();
    if (trimmed !== "") {
      (specPatch as Record<string, unknown>)[key] = trimmed;
      hasAnyNonNull = true;
    } else if (includeEmptyAsNull && existingSpecs && existingSpecs[key] != null) {
      (specPatch as Record<string, unknown>)[key] = null;
    }
  }

  if (!hasAnyNonNull) {
    if (includeEmptyAsNull && existingSpecs) {
      return null;
    }
    return undefined;
  }

  return {
    schemaVersion: existingSpecs?.schemaVersion ?? 1,
    ...specPatch,
  };
}

export function buildCreateMachinePayload(values: MachineFormValues): CreateMachineRequest {
  const payload: CreateMachineRequest = {
    machineName: values.machineName.trim(),
    machineType: values.machineType,
  };

  if (values.machineCategory !== "NONE") payload.machineCategory = values.machineCategory;
  if (values.manufacturer.trim()) payload.manufacturer = values.manufacturer.trim();
  if (values.model.trim()) payload.model = values.model.trim();
  if (values.serialNumber.trim()) payload.serialNumber = values.serialNumber.trim();
  if (values.locationName.trim()) payload.locationName = values.locationName.trim();
  if (values.description.trim()) payload.description = values.description.trim();
  if (values.purchaseDate) payload.purchaseDate = values.purchaseDate;
  if (values.installationDate) payload.installationDate = values.installationDate;
  if (values.commissioningDate) payload.commissioningDate = values.commissioningDate;
  if (values.warrantyStartDate) payload.warrantyStartDate = values.warrantyStartDate;
  if (values.warrantyEndDate) payload.warrantyEndDate = values.warrantyEndDate;
  if (values.purchaseReference.trim()) payload.purchaseReference = values.purchaseReference.trim();
  if (values.purchaseCost.trim()) payload.purchaseCost = values.purchaseCost.trim();
  if (values.currencyCode.trim()) payload.currencyCode = values.currencyCode.trim().toUpperCase();
  if (values.notes.trim()) payload.notes = values.notes.trim();

  const specs = buildSpecsPayload(values, false);
  if (specs) payload.specifications = specs;

  return payload;
}

export function buildUpdateMachinePayload(
  values: MachineFormValues,
  existing?: MachineDetailDto | null,
): UpdateMachineRequest {
  const payload: UpdateMachineRequest = {
    machineName: values.machineName.trim(),
    machineType: values.machineType,
    machineCategory: values.machineCategory === "NONE" ? null : values.machineCategory,
    manufacturer: toNullable(values.manufacturer),
    model: toNullable(values.model),
    serialNumber: toNullable(values.serialNumber),
    locationName: toNullable(values.locationName),
    description: toNullable(values.description),
    purchaseDate: toNullable(values.purchaseDate),
    installationDate: toNullable(values.installationDate),
    commissioningDate: toNullable(values.commissioningDate),
    warrantyStartDate: toNullable(values.warrantyStartDate),
    warrantyEndDate: toNullable(values.warrantyEndDate),
    purchaseReference: toNullable(values.purchaseReference),
    purchaseCost: toNullable(values.purchaseCost),
    currencyCode: toNullable(values.currencyCode.toUpperCase()),
    notes: toNullable(values.notes),
  };

  const specs = buildSpecsPayload(values, true, existing?.specifications);
  if (specs !== undefined) {
    payload.specifications = specs;
  }

  return payload;
}

const KNOWN_FIELDS = new Set<keyof MachineFormValues>([
  "machineName",
  "machineType",
  "machineCategory",
  "manufacturer",
  "model",
  "serialNumber",
  "locationName",
  "description",
  "purchaseDate",
  "installationDate",
  "commissioningDate",
  "warrantyStartDate",
  "warrantyEndDate",
  "purchaseReference",
  "purchaseCost",
  "currencyCode",
  "notes",
]);

interface MachineFormProps {
  initialMachine?: MachineDetailDto | null | undefined;
  submitLabel: string;
  isSubmitting: boolean;
  onCancel: () => void;
  onSubmit: (values: MachineFormValues) => Promise<void>;
}

export function MachineForm({
  initialMachine,
  submitLabel,
  isSubmitting,
  onCancel,
  onSubmit,
}: MachineFormProps) {
  const form = useForm<MachineFormValues>({
    resolver: zodResolver(machineFormSchema),
    defaultValues: getDefaultValues(initialMachine),
  });

  useEffect(() => {
    if (initialMachine) {
      form.reset(getDefaultValues(initialMachine));
    }
  }, [initialMachine, form]);

  async function handleSubmit(values: MachineFormValues) {
    try {
      await onSubmit(values);
    } catch (error) {
      if (error instanceof ApiError && error.fieldErrors) {
        for (const detail of error.fieldErrors) {
          if (!detail.message) continue;
          const cleanField = detail.path.replace(/^specifications\./, "");
          const targetKey = cleanField === "notes" && detail.path.startsWith("specifications.")
            ? "specNotes"
            : detail.path;

          if (KNOWN_FIELDS.has(targetKey as keyof MachineFormValues)) {
            form.setError(targetKey as keyof MachineFormValues, { message: detail.message });
          }
        }
      }
      if (error instanceof Error) {
        form.setError("root", { message: error.message });
      }
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="divide-y">
        {form.formState.errors.root?.message && (
          <div className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {form.formState.errors.root.message}
          </div>
        )}

        <FormSection
          title="Machine identity"
          description="Core classification, OEM model, serial identifier, and floor location."
        >
          <FormField
            control={form.control}
            name="machineName"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Machine name *</FormLabel>
                <FormControl>
                  <Input placeholder="VMC Machine 01 (Haas VF-2)" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="machineType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Machine type *</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select machine type" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {MACHINE_TYPE_OPTIONS.map((opt) => (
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
            name="machineCategory"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Category</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Optional category" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="NONE">Unspecified</SelectItem>
                    {MACHINE_CATEGORY_OPTIONS.map((opt) => (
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
                <FormLabel>Manufacturer</FormLabel>
                <FormControl>
                  <Input placeholder="Haas / DMG MORI / Makino" {...field} />
                </FormControl>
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
                  <Input placeholder="VF-2SS" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="serialNumber"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Serial number</FormLabel>
                <FormControl>
                  <Input placeholder="SN-VF2SS-8841" {...field} />
                </FormControl>
                <FormDescription>Unique within your company when supplied.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="locationName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Shop floor / bay</FormLabel>
                <FormControl>
                  <Input placeholder="Production Floor 1 — Bay A" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Description</FormLabel>
                <FormControl>
                  <Textarea
                    rows={2}
                    placeholder="Vertical machining center used for aerospace alloy finishing..."
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </FormSection>

        <FormSection
          title="Technical specifications"
          description="Validated capacity & controller specs (schema v1). Units: mm, RPM, kg, kW."
        >
          <FormField
            control={form.control}
            name="axes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Axes</FormLabel>
                <FormControl>
                  <Input type="number" min={1} max={12} placeholder="3" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="spindleMaxRpm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Max spindle speed (RPM)</FormLabel>
                <FormControl>
                  <Input type="number" min={1} placeholder="12000" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="xTravelMm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>X travel (mm)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" min={0} placeholder="762" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="yTravelMm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Y travel (mm)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" min={0} placeholder="406" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="zTravelMm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Z travel (mm)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" min={0} placeholder="508" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="toolMagazineCapacity"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Tool magazine capacity</FormLabel>
                <FormControl>
                  <Input type="number" min={1} placeholder="30" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="controllerBrand"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Controller brand</FormLabel>
                <FormControl>
                  <Input placeholder="Fanuc / Siemens / Haas" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="controllerModel"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Controller model</FormLabel>
                <FormControl>
                  <Input placeholder="NGC / 840D / 0i-MF" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="tableSizeMm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Table size (mm)</FormLabel>
                <FormControl>
                  <Input placeholder="914 x 356" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="maxWorkpieceWeightKg"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Max workpiece weight (kg)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" min={0} placeholder="1361" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="chuckSizeMm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Chuck size (mm)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" min={0} placeholder="254" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="swingDiameterMm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Swing diameter (mm)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" min={0} placeholder="460" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="maxTurningLengthMm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Max turning length (mm)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" min={0} placeholder="705" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="wireDiameterMm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Wire diameter (mm)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" min={0} placeholder="0.25" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="powerRatingKw"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Power rating (kW)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" min={0} placeholder="22.4" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="coolantType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Coolant type</FormLabel>
                <FormControl>
                  <Input placeholder="Through-Spindle / Flood" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="specNotes"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Specification remarks</FormLabel>
                <FormControl>
                  <Input placeholder="4th-axis rotary table wired" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </FormSection>

        <FormSection
          title="Installation, warranty & purchase"
          description="Chronological installation dates, warranty window, and acquisition cost."
        >
          <FormField
            control={form.control}
            name="purchaseDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Purchase date</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="purchaseReference"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Purchase reference</FormLabel>
                <FormControl>
                  <Input placeholder="PO-2024-118" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="installationDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Installation date</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="commissioningDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Commissioning date</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="warrantyStartDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Warranty start date</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="warrantyEndDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Warranty end date</FormLabel>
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
                <FormLabel>Purchase cost</FormLabel>
                <FormControl>
                  <Input placeholder="4500000.00" {...field} />
                </FormControl>
                <FormDescription>Exact decimal amount (no currency symbol).</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="currencyCode"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Currency code</FormLabel>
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
                <FormMessage />
              </FormItem>
            )}
          />
        </FormSection>

        <FormSection
          title="Notes"
          description="Additional shop floor or maintenance notes."
        >
          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Notes</FormLabel>
                <FormControl>
                  <Textarea rows={3} placeholder="Calibration schedule, tooling notes..." {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </FormSection>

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
