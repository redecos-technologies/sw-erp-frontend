import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { FormSection } from "@/components/common/page-header";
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
import { Label } from "@/components/ui/label";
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
  CreateToolRequest,
  IsoGroup,
  ToolCoating,
  ToolCondition,
  ToolCoolant,
  ToolDetailDto,
  ToolSubstrate,
  ToolSubType,
  UpdateToolRequest,
} from "@/types/api";

export const TOOL_SUB_TYPE_OPTIONS: Array<{ value: ToolSubType; label: string }> = [
  { value: "END_MILL", label: "End Mill" },
  { value: "FACE_MILL", label: "Face Mill" },
  { value: "BALL_NOSE", label: "Ball Nose Cutter" },
  { value: "DRILL", label: "Drill Bit" },
  { value: "REAMER", label: "Reamer" },
  { value: "TAP", label: "Tap" },
  { value: "BORING_BAR", label: "Boring Bar" },
  { value: "TURNING_INSERT", label: "Turning Insert" },
  { value: "MILLING_INSERT", label: "Milling Insert" },
  { value: "THREADING_TOOL", label: "Threading Tool" },
  { value: "CHAMFER_MILL", label: "Chamfer Mill" },
  { value: "OTHER", label: "Other Cutting Tool" },
];

export const TOOL_SUBSTRATE_OPTIONS: Array<{ value: ToolSubstrate; label: string }> = [
  { value: "CARBIDE", label: "Solid Carbide" },
  { value: "HSS", label: "HSS" },
  { value: "COBALT_HSS", label: "Cobalt HSS" },
  { value: "CERMET", label: "Cermet" },
  { value: "CERAMIC", label: "Ceramic" },
  { value: "CBN", label: "CBN" },
  { value: "PCD", label: "PCD" },
  { value: "OTHER", label: "Other" },
];

export const TOOL_COATING_OPTIONS: Array<{ value: ToolCoating; label: string }> = [
  { value: "UNCOATED", label: "Uncoated" },
  { value: "TIN", label: "TiN" },
  { value: "TICN", label: "TiCN" },
  { value: "TIALN", label: "TiAlN" },
  { value: "ALTIN", label: "AlTiN" },
  { value: "ALCRN", label: "AlCrN" },
  { value: "DLC", label: "DLC" },
  { value: "DIAMOND", label: "Diamond" },
  { value: "OTHER", label: "Other" },
];

export const TOOL_COOLANT_OPTIONS: Array<{ value: ToolCoolant; label: string }> = [
  { value: "YES", label: "Yes (Standard)" },
  { value: "NO", label: "Dry / No Coolant" },
  { value: "THROUGH_SPINDLE", label: "Through Spindle (TSC)" },
  { value: "FLOOD", label: "Flood" },
  { value: "MIST", label: "Mist / MQL" },
];

export const TOOL_CONDITION_OPTIONS: Array<{ value: ToolCondition; label: string }> = [
  { value: "NEW", label: "New" },
  { value: "USED", label: "Used" },
  { value: "RESHARPENED", label: "Resharpened" },
  { value: "REFURBISHED", label: "Refurbished" },
  { value: "DAMAGED", label: "Damaged" },
];

export const ISO_GROUP_OPTIONS: Array<{ value: IsoGroup; label: string; description: string }> = [
  { value: "P", label: "P", description: "Steel" },
  { value: "M", label: "M", description: "Stainless" },
  { value: "K", label: "K", description: "Cast Iron" },
  { value: "N", label: "N", description: "Non-Ferrous" },
  { value: "S", label: "S", description: "Superalloys / Ti" },
  { value: "H", label: "H", description: "Hardened Steel" },
];

const FLUTED_SUB_TYPES = new Set<ToolSubType>([
  "END_MILL",
  "BALL_NOSE",
  "CHAMFER_MILL",
  "FACE_MILL",
  "DRILL",
  "REAMER",
  "TAP",
]);

const DECIMAL_DIM_REGEX = /^\d{1,7}(\.\d{1,3})?$/;
const DECIMAL_HOURS_REGEX = /^\d{1,8}(\.\d{1,2})?$/;
const DECIMAL_HELIX_REGEX = /^\d{1,2}(\.\d{1,2})?$/;

const optionalPositiveDim = (label: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || (DECIMAL_DIM_REGEX.test(v) && Number(v) > 0), {
      message: `${label} must be > 0 with up to 3 decimals`,
    });

const optionalNonNegativeDim = (label: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || DECIMAL_DIM_REGEX.test(v), {
      message: `${label} must be a non-negative decimal (up to 3 decimals)`,
    });

const toolFormSchema = z
  .object({
    toolName: z
      .string()
      .trim()
      .min(1, "Tool name is required")
      .max(150, "Tool name must be at most 150 characters"),
      serialNumber: z.string().trim().max(100, "Serial number must be at most 100 characters"),
      subType: z.enum([
        "END_MILL",
        "FACE_MILL",
        "BALL_NOSE",
        "DRILL",
        "REAMER",
        "TAP",
        "BORING_BAR",
        "TURNING_INSERT",
        "MILLING_INSERT",
        "THREADING_TOOL",
        "CHAMFER_MILL",
        "OTHER",
      ]),
        d1Mm: optionalPositiveDim("Cutting diameter d1"),
        rMm: optionalNonNegativeDim("Corner radius r"),
        flutes: z
          .string()
          .trim()
          .refine((v) => {
            if (v === "") return true;
            const n = Number(v);
            return Number.isInteger(n) && n >= 1 && n <= 64;
          }, "Flutes must be an integer between 1 and 64"),
        apMaxMm: optionalPositiveDim("Max depth ap_max"),
        lReachMm: optionalPositiveDim("Reach length l_reach"),
        d2ShankMm: optionalPositiveDim("Shank diameter d2"),
        oalMm: optionalPositiveDim("Overall length OAL"),
        substrate: z.enum([
          "NONE",
          "CARBIDE",
          "HSS",
          "COBALT_HSS",
          "CERMET",
          "CERAMIC",
          "CBN",
          "PCD",
          "OTHER",
        ]),
        coating: z.enum([
          "NONE",
          "UNCOATED",
          "TIN",
          "TICN",
          "TIALN",
          "ALTIN",
          "ALCRN",
          "DLC",
          "DIAMOND",
          "OTHER",
        ]),
        helixDeg: z
          .string()
          .trim()
          .refine(
            (v) => v === "" || (DECIMAL_HELIX_REGEX.test(v) && Number(v) >= 0 && Number(v) <= 90),
            "Helix angle must be between 0 and 90°",
          ),
        coolant: z.enum(["NONE", "YES", "NO", "THROUGH_SPINDLE", "FLOOD", "MIST"]),
        isoGroups: z.array(z.enum(["P", "M", "K", "N", "S", "H"])),
        remainingLifeHours: z
          .string()
          .trim()
          .refine(
            (v) => v === "" || DECIMAL_HOURS_REGEX.test(v),
            "Remaining life must be a non-negative decimal (up to 2 decimals)",
          ),
        toolCondition: z.enum(["NEW", "USED", "RESHARPENED", "REFURBISHED", "DAMAGED"]),
        notes: z.string().trim().max(2000, "Notes must be at most 2000 characters"),
  })
  .superRefine((values, ctx) => {
      if (values.flutes && !FLUTED_SUB_TYPES.has(values.subType) && values.subType !== "OTHER") {
        ctx.addIssue({
          code: "custom",
          path: ["flutes"],
          message: `Flutes is not applicable for ${values.subType}`,
        });
      }
        if (values.apMaxMm && values.oalMm && Number(values.apMaxMm) > Number(values.oalMm)) {
          ctx.addIssue({
            code: "custom",
            path: ["apMaxMm"],
            message: "apMaxMm cannot exceed overall length (OAL)",
          });
        }
        if (values.lReachMm && values.oalMm && Number(values.lReachMm) > Number(values.oalMm)) {
          ctx.addIssue({
            code: "custom",
            path: ["lReachMm"],
            message: "Reach length cannot exceed overall length (OAL)",
          });
        }
        if (values.apMaxMm && values.lReachMm && Number(values.apMaxMm) > Number(values.lReachMm)) {
          ctx.addIssue({
            code: "custom",
            path: ["apMaxMm"],
            message: "apMaxMm cannot exceed reach length",
          });
        }
      });

export type ToolFormValues = z.infer<typeof toolFormSchema>;

function getDefaultValues(tool?: ToolDetailDto | null): ToolFormValues {
  return {
    toolName: tool?.toolName ?? "",
    serialNumber: tool?.serialNumber ?? "",
    subType: tool?.subType ?? "END_MILL",
    d1Mm: tool?.d1Mm ?? "",
    rMm: tool?.rMm ?? "",
    flutes: tool?.flutes !== undefined && tool?.flutes !== null ? String(tool.flutes) : "",
    apMaxMm: tool?.apMaxMm ?? "",
    lReachMm: tool?.lReachMm ?? "",
    d2ShankMm: tool?.d2ShankMm ?? "",
    oalMm: tool?.oalMm ?? "",
    substrate: tool?.substrate ?? "NONE",
    coating: tool?.coating ?? "NONE",
    helixDeg: tool?.helixDeg ?? "",
    coolant: tool?.coolant ?? "NONE",
    isoGroups: tool?.isoGroups ?? [],
    remainingLifeHours: tool?.remainingLifeHours ?? "100.00",
    toolCondition: tool?.toolCondition ?? "NEW",
    notes: tool?.notes ?? "",
  };
}

  function nullableTrim(value: string): string | null {
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
  }

  export function buildCreateToolPayload(values: ToolFormValues): CreateToolRequest {
    const payload: CreateToolRequest = {
      toolName: values.toolName.trim(),
      subType: values.subType,
      toolCondition: values.toolCondition,
      remainingLifeHours: values.remainingLifeHours.trim() || "0.00",
    };
    if (values.serialNumber.trim()) payload.serialNumber = values.serialNumber.trim();
    if (values.d1Mm.trim()) payload.d1Mm = values.d1Mm.trim();
    if (values.rMm.trim()) payload.rMm = values.rMm.trim();
    if (values.flutes.trim()) payload.flutes = Number(values.flutes.trim());
    if (values.apMaxMm.trim()) payload.apMaxMm = values.apMaxMm.trim();
    if (values.lReachMm.trim()) payload.lReachMm = values.lReachMm.trim();
    if (values.d2ShankMm.trim()) payload.d2ShankMm = values.d2ShankMm.trim();
    if (values.oalMm.trim()) payload.oalMm = values.oalMm.trim();
    if (values.substrate !== "NONE") payload.substrate = values.substrate;
    if (values.coating !== "NONE") payload.coating = values.coating;
    if (values.helixDeg.trim()) payload.helixDeg = values.helixDeg.trim();
    if (values.coolant !== "NONE") payload.coolant = values.coolant;
    if (values.isoGroups.length > 0) payload.isoGroups = values.isoGroups;
    if (values.notes.trim()) payload.notes = values.notes.trim();
    return payload;
  }

      export function buildUpdateToolPayload(values: ToolFormValues): UpdateToolRequest {
        return {
          toolName: values.toolName.trim(),
                          serialNumber: nullableTrim(values.serialNumber),
                            subType: values.subType,
                              d1Mm: nullableTrim(values.d1Mm),
                                rMm: nullableTrim(values.rMm),
                                  flutes: values.flutes.trim() ? Number(values.flutes.trim()) : null,
                                    apMaxMm: nullableTrim(values.apMaxMm),
                                      lReachMm: nullableTrim(values.lReachMm),
                                        d2ShankMm: nullableTrim(values.d2ShankMm),
                                          oalMm: nullableTrim(values.oalMm),
                                            substrate: values.substrate === "NONE" ? null : values.substrate,
                                              coating: values.coating === "NONE" ? null : values.coating,
                                                helixDeg: nullableTrim(values.helixDeg),
                                                  coolant: values.coolant === "NONE" ? null : values.coolant,
                                                    isoGroups: values.isoGroups.length > 0 ? values.isoGroups : null,
                                                      notes: nullableTrim(values.notes),
  };
}

const KNOWN_FIELDS = new Set<keyof ToolFormValues>([
  "toolName",
  "serialNumber",
  "subType",
  "d1Mm",
  "rMm",
  "flutes",
  "apMaxMm",
  "lReachMm",
  "d2ShankMm",
  "oalMm",
  "substrate",
  "coating",
  "helixDeg",
  "coolant",
  "isoGroups",
  "remainingLifeHours",
  "toolCondition",
  "notes",
]);

  export function PhysicalToolForm({
    mode,
    initialTool,
    submitLabel,
    isSubmitting,
    onCancel,
    onSubmit,
  }: {
    mode: "create" | "edit";
    initialTool?: ToolDetailDto | null | undefined;
    submitLabel: string;
    isSubmitting: boolean;
    onCancel: () => void;
    onSubmit: (values: ToolFormValues) => Promise<void>;
  }) {
    const form = useForm<ToolFormValues>({
      resolver: zodResolver(toolFormSchema),
      defaultValues: getDefaultValues(initialTool),
    });

    useEffect(() => {
      if (initialTool) {
        form.reset(getDefaultValues(initialTool));
      }
    }, [initialTool, form]);

    async function handleSubmit(values: ToolFormValues) {
      try {
        await onSubmit(values);
      } catch (error) {
        if (error instanceof ApiError && error.fieldErrors) {
          for (const detail of error.fieldErrors) {
              if (detail.message && KNOWN_FIELDS.has(detail.path as keyof ToolFormValues)) {
                form.setError(detail.path as keyof ToolFormValues, { message: detail.message });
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
              title="Physical tool identity"
              description="Each physical tool owned by the shop has its own record and TOOL-XXXXXX code."
            >
              <FormField
                control={form.control}
                name="toolName"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Tool name *</FormLabel>
                    <FormControl>
                      <Input placeholder="10 mm 4-Flute Carbide End Mill" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="subType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sub type *</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select subtype" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                          {
                            TOOL_SUB_TYPE_OPTIONS.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))
                          }
                  </SelectContent>
                    </Select>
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
                      <Input placeholder="EM-001 (unique within company)" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </FormSection>

            <FormSection
              title="Geometry specifications"
              description="Dimensions in millimetres (up to 3 decimals). Ordering rule: apMaxMm ≤ lReachMm ≤ OAL."
            >
              <FormField
                control={form.control}
                name="d1Mm"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cutting diameter d1 (mm)</FormLabel>
                    <FormControl>
                      <Input placeholder="10.000" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="d2ShankMm"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Shank diameter d2 (mm)</FormLabel>
                    <FormControl>
                      <Input placeholder="10.000" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="rMm"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Corner radius r (mm)</FormLabel>
                    <FormControl>
                      <Input placeholder="0.000" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="flutes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Flutes</FormLabel>
                    <FormControl>
                      <Input type="number" min={1} max={64} placeholder="4" {...field} />
                    </FormControl>
                    <FormDescription>Fluted cutters, drills, reamers & taps.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="apMaxMm"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Max axial depth apMax (mm)</FormLabel>
                    <FormControl>
                      <Input placeholder="5.000" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="lReachMm"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Reach length lReach (mm)</FormLabel>
                    <FormControl>
                      <Input placeholder="25.000" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="oalMm"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Overall length OAL (mm)</FormLabel>
                    <FormControl>
                      <Input placeholder="75.000" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="helixDeg"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Helix angle (°)</FormLabel>
                    <FormControl>
                      <Input placeholder="30.00" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </FormSection>

            <FormSection
              title="Material, coating & ISO groups"
              description="Substrate grade, surface coating, coolant support, and ISO workpiece material groups."
            >
              <FormField
                control={form.control}
                name="substrate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Substrate</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="NONE">Unspecified</SelectItem>
                        {TOOL_SUBSTRATE_OPTIONS.map((opt) => (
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
                name="coating"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Coating</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="NONE">Unspecified</SelectItem>
                        {TOOL_COATING_OPTIONS.map((opt) => (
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
                name="coolant"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Coolant delivery</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="NONE">Unspecified</SelectItem>
                        {TOOL_COOLANT_OPTIONS.map((opt) => (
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
                name="isoGroups"
                render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>ISO material groups</FormLabel>
                <div className="flex flex-wrap gap-3 pt-1">
                  {ISO_GROUP_OPTIONS.map((opt) => {
                    const checked = field.value.includes(opt.value);
                    return (
                      <Label
                        key={opt.value}
                        htmlFor={`iso-${opt.value}`}
                        className="flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium"
                      >
                        <Checkbox
                          id={`iso-${opt.value}`}
                          checked={checked}
                          onCheckedChange={(next) => {
                            if (next) {
                              field.onChange([...field.value, opt.value]);
                            } else {
                              field.onChange(field.value.filter((g) => g !== opt.value));
                            }
                          }}
                        />
                        <span className="font-mono font-semibold">{opt.label}</span>
                        <span className="text-muted-foreground">{opt.description}</span>
                      </Label>
                    );
                  })}
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
        </FormSection>

        {mode === "create" && (
                  <FormSection
                    title="Initial condition & tool life"
                    description="After creation, condition, status, and remaining life are updated exclusively via audited lifecycle workflows."
                  >
                    <FormField
                      control={form.control}
                      name="remainingLifeHours"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Initial remaining life (hours) *</FormLabel>
                          <FormControl>
                            <Input placeholder="100.00" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="toolCondition"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Initial condition *</FormLabel>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {TOOL_CONDITION_OPTIONS.map((opt) => (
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
                  </FormSection>
                )}

            <FormSection title="Notes">
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Tool crib / CAM notes</FormLabel>
                    <FormControl>
                      <Textarea rows={3} placeholder="Storage drawer, holder setup, or CAM notes..." {...field} />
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
