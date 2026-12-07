import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Info, Wrench } from "lucide-react";
import { toast } from "sonner";

import { DetailRow } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import {
  buildCreateToolRequirementPayload,
  buildEmptyToolRequirementForm,
  buildToolRequirementFormFromDto,
  buildUpdateToolRequirementPayload,
  isFlutesAllowedForSubType,
  validateToolRequirementForm,
  type ToolRequirementFieldErrors,
  type ToolRequirementFormValues,
} from "@/components/planning/tool-requirement-form-utils";
import {
  ISO_GROUP_OPTIONS,
  TOOL_COATING_OPTIONS,
  TOOL_COOLANT_OPTIONS,
  TOOL_SUBSTRATE_OPTIONS,
  TOOL_SUB_TYPE_OPTIONS,
} from "@/components/tools/tool-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { useToolsQuery } from "@/hooks/use-erp-queries";
import { normalizeProductionPlanApiError } from "@/hooks/use-production-plan-queries";
import type {
  IsoGroup,
  ToolCoating,
  ToolCoolant,
  ToolStatus,
  ToolSubstrate,
  ToolSubType,
} from "@/types/api";
import type {
  CreateToolRequirementRequest,
  ProductionOperationToolRequirementDto,
  UpdateToolRequirementRequest,
} from "@/types/production-plans";

const NONE_OPTION = "__UNSPECIFIED__";

const SUB_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  TOOL_SUB_TYPE_OPTIONS.map((o) => [o.value, o.label]),
);
const SUBSTRATE_LABELS: Record<string, string> = Object.fromEntries(
  TOOL_SUBSTRATE_OPTIONS.map((o) => [o.value, o.label]),
);
const COATING_LABELS: Record<string, string> = Object.fromEntries(
  TOOL_COATING_OPTIONS.map((o) => [o.value, o.label]),
);
const COOLANT_LABELS: Record<string, string> = Object.fromEntries(
  TOOL_COOLANT_OPTIONS.map((o) => [o.value, o.label]),
);

function isZeroOrEmptyDecimal(raw: string): boolean {
  return /^0+(?:\.0+)?$/.test(raw.trim());
}

export function ToolRequirementFormDialog({
  open,
  onOpenChange,
  mode,
  operationLabel,
  initialRequirement,
  isPending,
  onCreate,
  onUpdate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  operationLabel: string;
  initialRequirement?: ProductionOperationToolRequirementDto | null | undefined;
  isPending: boolean;
  onCreate?: (body: CreateToolRequirementRequest) => Promise<void>;
  onUpdate?: (reqId: string, body: UpdateToolRequirementRequest) => Promise<void>;
}) {
  const [toolSearch, setToolSearch] = useState("");
  const [values, setValues] = useState<ToolRequirementFormValues>(() =>
    buildEmptyToolRequirementForm(),
  );
  const [fieldErrors, setFieldErrors] = useState<ToolRequirementFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const toolsQuery = useToolsQuery({
    includeArchived: false,
    limit: 100,
    ...(toolSearch.trim() ? { search: toolSearch.trim() } : {}),
  });

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && initialRequirement) {
      setValues(buildToolRequirementFormFromDto(initialRequirement));
    } else {
      setValues(buildEmptyToolRequirementForm());
    }
    setToolSearch("");
    setFieldErrors({});
    setSubmitError(null);
  }, [open, mode, initialRequirement]);

  const flutesAllowed = isFlutesAllowedForSubType(values.toolSubType);

  const selectableTools = useMemo(() => {
    type SelectableToolOption = {
      id: string;
      toolCode: string;
      toolName: string;
      status: ToolStatus;
      remainingLifeHours: string;
      archivedAt?: string | null | undefined;
    };
    const list: SelectableToolOption[] = [...(toolsQuery.data?.items ?? [])];
    if (
      initialRequirement?.preferredTool &&
      !list.some((t) => t.id === initialRequirement.preferredTool!.id)
    ) {
      list.unshift({
        id: initialRequirement.preferredTool.id,
        toolCode: initialRequirement.preferredTool.toolCode,
        toolName: initialRequirement.preferredTool.toolName,
        remainingLifeHours: initialRequirement.preferredTool.remainingLifeHours,
        status: initialRequirement.preferredTool.status,
        archivedAt: initialRequirement.preferredTool.archivedAt,
      });
    }
    return list;
  }, [toolsQuery.data?.items, initialRequirement]);

  const selectedPreferredTool = useMemo(
    () => selectableTools.find((t) => t.id === values.preferredToolId) ?? null,
    [selectableTools, values.preferredToolId],
  );

  const setField = <K extends keyof ToolRequirementFormValues>(
    field: K,
    value: ToolRequirementFormValues[K],
  ) => {
    setValues((prev) => {
      const next = { ...prev, [field]: value };
      if (field === "toolSubType" && !isFlutesAllowedForSubType(value as ToolSubType)) {
        next.flutes = "";
      }
      return next;
    });
    setFieldErrors((prev) => {
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
    setSubmitError(null);
  };

  function toggleIsoGroup(group: IsoGroup, checked: boolean) {
    setValues((prev) => {
      const next = checked
        ? Array.from(new Set([...prev.isoGroups, group]))
        : prev.isoGroups.filter((g) => g !== group);
      return { ...prev, isoGroups: next };
    });
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    const errors = validateToolRequirementForm({
      values,
      selectedPreferredTool,
    });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSubmitError("Resolve the highlighted tool specification fields before saving.");
      return;
    }

    setFieldErrors({});
    setSubmitError(null);

    try {
      if (mode === "create" && onCreate) {
        await onCreate(buildCreateToolRequirementPayload(values));
      } else if (mode === "edit" && initialRequirement && onUpdate) {
        await onUpdate(initialRequirement.id, buildUpdateToolRequirementPayload(values));
      }
      onOpenChange(false);
    } catch (err) {
      const normalized = normalizeProductionPlanApiError(err);
      const mapped: ToolRequirementFieldErrors = {};
      for (const [key, messages] of Object.entries(normalized.fieldErrors)) {
        if (messages[0]) {
          mapped[key as keyof ToolRequirementFormValues] = messages[0];
        }
      }
      setFieldErrors(mapped);
      setSubmitError(normalized.message);
      toast.error(normalized.message);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {mode === "create"
              ? `Add Tool Requirement · ${operationLabel}`
              : `Edit Tool Requirement #${initialRequirement?.sequenceOrder ?? ""} · ${operationLabel}`}
          </DialogTitle>
          <DialogDescription>
            Define engineering tool specifications required for this operation. Physical tool
            allocation from inventory happens separately during Shop Floor execution.
          </DialogDescription>
        </DialogHeader>

        <Alert className="bg-muted/30">
          <Info className="size-4" />
          <AlertDescription className="text-xs text-muted-foreground">
            Specification only: saving or referencing a preferred tool does <strong>not</strong>{" "}
            allocate inventory, deduct tool life, or change physical tool status.
          </AlertDescription>
        </Alert>

        <form onSubmit={handleSubmit} className="space-y-4">
          {submitError && (
            <Alert variant="destructive">
              <AlertTriangle className="size-4" />
              <AlertTitle className="text-xs font-semibold">Cannot save tool requirement</AlertTitle>
              <AlertDescription className="text-xs">{submitError}</AlertDescription>
            </Alert>
          )}

          {/* Core Identity & Requirement Level */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="tool-req-subtype">Tool Sub-Type *</Label>
              <Select
                value={values.toolSubType}
                onValueChange={(value) => setField("toolSubType", value as ToolSubType)}
              >
                <SelectTrigger id="tool-req-subtype" aria-label="Tool Sub-Type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TOOL_SUB_TYPE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tool-req-pocket">Pocket / Tool Station</Label>
              <Input
                id="tool-req-pocket"
                placeholder="e.g. T01 / P12"
                value={values.pocketNumber}
                onChange={(e) => setField("pocketNumber", e.target.value)}
                aria-invalid={Boolean(fieldErrors.pocketNumber)}
              />
              {fieldErrors.pocketNumber && (
                <p className="text-xs font-medium text-destructive">{fieldErrors.pocketNumber}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tool-req-seq">Sequence Order</Label>
              <Input
                id="tool-req-seq"
                inputMode="numeric"
                placeholder="Auto-append"
                value={values.sequenceOrder}
                onChange={(e) => setField("sequenceOrder", e.target.value)}
                aria-invalid={Boolean(fieldErrors.sequenceOrder)}
              />
              {fieldErrors.sequenceOrder && (
                <p className="text-xs font-medium text-destructive">{fieldErrors.sequenceOrder}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-md border bg-muted/20 px-3 py-2">
            <Checkbox
              id="tool-req-mandatory"
              checked={values.isRequired}
              onCheckedChange={(checked) => setField("isRequired", checked === true)}
            />
            <Label htmlFor="tool-req-mandatory" className="cursor-pointer text-xs font-medium">
              Mandatory requirement (must be satisfied by crib inventory before production)
            </Label>
          </div>

          {/* Geometry & Dimensions (mm) */}
          <div className="space-y-2.5 rounded-md border p-3">
            <div className="text-xs font-semibold">
              Dimensional Specifications (mm, up to 3 decimal places)
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="tool-req-d1" className="text-xs">
                  Cutting Diameter D1 (mm)
                </Label>
                <Input
                  id="tool-req-d1"
                  inputMode="decimal"
                  placeholder="e.g. 12.000"
                  value={values.d1Mm}
                  onChange={(e) => setField("d1Mm", e.target.value)}
                  aria-invalid={Boolean(fieldErrors.d1Mm)}
                />
                {fieldErrors.d1Mm && (
                  <p className="text-[11px] font-medium text-destructive">{fieldErrors.d1Mm}</p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="tool-req-r" className="text-xs">
                  Corner Radius R (mm)
                </Label>
                <Input
                  id="tool-req-r"
                  inputMode="decimal"
                  placeholder="e.g. 0.500"
                  value={values.rMm}
                  onChange={(e) => setField("rMm", e.target.value)}
                  aria-invalid={Boolean(fieldErrors.rMm)}
                />
                {fieldErrors.rMm && (
                  <p className="text-[11px] font-medium text-destructive">{fieldErrors.rMm}</p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="tool-req-flutes" className="text-xs">
                  Flutes {flutesAllowed ? "(1–64)" : "(N/A)"}
                </Label>
                <Input
                  id="tool-req-flutes"
                  inputMode="numeric"
                  disabled={!flutesAllowed}
                  placeholder={flutesAllowed ? "e.g. 4" : "Not applicable"}
                  value={values.flutes}
                  onChange={(e) => setField("flutes", e.target.value)}
                  aria-invalid={Boolean(fieldErrors.flutes)}
                />
                {fieldErrors.flutes && (
                  <p className="text-[11px] font-medium text-destructive">{fieldErrors.flutes}</p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="tool-req-apmax" className="text-xs">
                  Min ap_max / Flute Len (mm)
                </Label>
                <Input
                  id="tool-req-apmax"
                  inputMode="decimal"
                  placeholder="e.g. 26.000"
                  value={values.minApMaxMm}
                  onChange={(e) => setField("minApMaxMm", e.target.value)}
                  aria-invalid={Boolean(fieldErrors.minApMaxMm)}
                />
                {fieldErrors.minApMaxMm && (
                  <p className="text-[11px] font-medium text-destructive">
                    {fieldErrors.minApMaxMm}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="tool-req-lreach" className="text-xs">
                  Min Reach L_reach (mm)
                </Label>
                <Input
                  id="tool-req-lreach"
                  inputMode="decimal"
                  placeholder="e.g. 38.000"
                  value={values.minLReachMm}
                  onChange={(e) => setField("minLReachMm", e.target.value)}
                  aria-invalid={Boolean(fieldErrors.minLReachMm)}
                />
                {fieldErrors.minLReachMm && (
                  <p className="text-[11px] font-medium text-destructive">
                    {fieldErrors.minLReachMm}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="tool-req-oal" className="text-xs">
                  Min Overall Length OAL (mm)
                </Label>
                <Input
                  id="tool-req-oal"
                  inputMode="decimal"
                  placeholder="e.g. 83.000"
                  value={values.minOalMm}
                  onChange={(e) => setField("minOalMm", e.target.value)}
                  aria-invalid={Boolean(fieldErrors.minOalMm)}
                />
                {fieldErrors.minOalMm && (
                  <p className="text-[11px] font-medium text-destructive">{fieldErrors.minOalMm}</p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="tool-req-d2" className="text-xs">
                  Shank Diameter D2 (mm)
                </Label>
                <Input
                  id="tool-req-d2"
                  inputMode="decimal"
                  placeholder="e.g. 12.000"
                  value={values.d2ShankMm}
                  onChange={(e) => setField("d2ShankMm", e.target.value)}
                  aria-invalid={Boolean(fieldErrors.d2ShankMm)}
                />
                {fieldErrors.d2ShankMm && (
                  <p className="text-[11px] font-medium text-destructive">
                    {fieldErrors.d2ShankMm}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="tool-req-cutmins" className="text-xs">
                  Est. Cutting Minutes
                </Label>
                <Input
                  id="tool-req-cutmins"
                  inputMode="decimal"
                  placeholder="e.g. 4.25"
                  value={values.estimatedCuttingMinutes}
                  onChange={(e) => setField("estimatedCuttingMinutes", e.target.value)}
                  aria-invalid={Boolean(fieldErrors.estimatedCuttingMinutes)}
                />
                {fieldErrors.estimatedCuttingMinutes && (
                  <p className="text-[11px] font-medium text-destructive">
                    {fieldErrors.estimatedCuttingMinutes}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Substrate, Coating, Coolant & ISO Material Groups */}
          <div className="space-y-3 rounded-md border p-3">
            <div className="text-xs font-semibold">Material Grade, Coolant &amp; ISO Compatibility</div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="tool-req-substrate" className="text-xs">
                  Substrate
                </Label>
                <Select
                  value={values.substrate || NONE_OPTION}
                  onValueChange={(value) =>
                    setField("substrate", value === NONE_OPTION ? "" : (value as ToolSubstrate))
                  }
                >
                  <SelectTrigger id="tool-req-substrate" aria-label="Substrate">
                    <SelectValue placeholder="Any substrate" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_OPTION}>Any substrate</SelectItem>
                    {TOOL_SUBSTRATE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="tool-req-coating" className="text-xs">
                  Coating
                </Label>
                <Select
                  value={values.coating || NONE_OPTION}
                  onValueChange={(value) =>
                    setField("coating", value === NONE_OPTION ? "" : (value as ToolCoating))
                  }
                >
                  <SelectTrigger id="tool-req-coating" aria-label="Coating">
                    <SelectValue placeholder="Any coating" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_OPTION}>Any coating</SelectItem>
                    {TOOL_COATING_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="tool-req-coolant" className="text-xs">
                  Required Coolant
                </Label>
                <Select
                  value={values.coolant || NONE_OPTION}
                  onValueChange={(value) =>
                    setField("coolant", value === NONE_OPTION ? "" : (value as ToolCoolant))
                  }
                >
                  <SelectTrigger id="tool-req-coolant" aria-label="Required Coolant">
                    <SelectValue placeholder="Any coolant" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_OPTION}>Any coolant</SelectItem>
                    {TOOL_COOLANT_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium">ISO Material Groups</div>
              <div className="flex flex-wrap gap-3">
                {ISO_GROUP_OPTIONS.map((opt) => {
                  const checked = values.isoGroups.includes(opt.value);
                  return (
                    <label
                      key={opt.value}
                      className="flex cursor-pointer items-center gap-1.5 rounded border px-2 py-1 text-xs"
                    >
                      <Checkbox
                        aria-label={`ISO ${opt.label} ${opt.description}`}
                        checked={checked}
                        onCheckedChange={(c) => toggleIsoGroup(opt.value, c === true)}
                      />
                      <span className="font-mono font-semibold">{opt.label}</span>
                      <span className="text-muted-foreground">{opt.description}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Optional Preferred Tool Reference (Tool Master lookup — zero allocation) */}
          <div className="space-y-2 rounded-md border bg-muted/15 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="tool-req-preferred" className="text-xs font-semibold">
                Preferred Tool Reference (optional · non-binding)
              </Label>
              <Input
                aria-label="Filter preferred tools"
                placeholder="Search tool code or name…"
                className="h-7 w-[220px] text-xs"
                value={toolSearch}
                onChange={(e) => setToolSearch(e.target.value)}
              />
            </div>

            <Select
              value={values.preferredToolId || NONE_OPTION}
              onValueChange={(value) =>
                setField("preferredToolId", value === NONE_OPTION ? "" : value)
              }
            >
              <SelectTrigger id="tool-req-preferred" aria-label="Preferred Tool">
                <SelectValue placeholder="No preferred tool (match by spec)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE_OPTION}>No preferred tool (match by specification)</SelectItem>
                {selectableTools.map((tool) => {
                  const retired = Boolean(tool.archivedAt) || tool.status === "RETIRED";
                  return (
                    <SelectItem key={tool.id} value={tool.id} disabled={retired}>
                      {tool.toolCode} · {tool.toolName} ({tool.status}, {tool.remainingLifeHours}h left)
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            {fieldErrors.preferredToolId && (
              <p className="text-xs font-medium text-destructive">{fieldErrors.preferredToolId}</p>
            )}

            {selectedPreferredTool &&
              (selectedPreferredTool.status !== "AVAILABLE" ||
                isZeroOrEmptyDecimal(selectedPreferredTool.remainingLifeHours)) && (
                <Alert className="border-warning/40 bg-warning/5">
                  <Wrench className="size-4 text-warning" />
                  <AlertDescription className="text-xs text-warning">
                    Preferred tool <strong>{selectedPreferredTool.toolCode}</strong> currently has
                    status <strong>{selectedPreferredTool.status}</strong> (
                    {selectedPreferredTool.remainingLifeHours} hrs remaining). Another matching tool
                    may be used at execution.
                  </AlertDescription>
                </Alert>
              )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tool-req-notes">Technical Notes &amp; Offsets</Label>
            <Textarea
              id="tool-req-notes"
              rows={2}
              placeholder="Tool overhang limit, shrink-fit holder callout, peck cycle guidance…"
              value={values.technicalNotes}
              onChange={(e) => setField("technicalNotes", e.target.value)}
              aria-invalid={Boolean(fieldErrors.technicalNotes)}
            />
            {fieldErrors.technicalNotes && (
              <p className="text-xs font-medium text-destructive">{fieldErrors.technicalNotes}</p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending
                ? mode === "create"
                  ? "Adding Requirement…"
                  : "Saving Requirement…"
                : mode === "create"
                  ? "Add Tool Requirement"
                  : "Save Tool Requirement"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ToolRequirementDetailDialog({
  requirement,
  onOpenChange,
}: {
  requirement: ProductionOperationToolRequirementDto | null;
  onOpenChange: (open: boolean) => void;
}) {
  if (!requirement) return null;

  const pref = requirement.preferredTool;
  const prefUnavailable =
    pref &&
    (pref.archivedAt !== null ||
      pref.status !== "AVAILABLE" ||
      isZeroOrEmptyDecimal(pref.remainingLifeHours));

  return (
    <Dialog open={Boolean(requirement)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            <span>
              Tool Req #{requirement.sequenceOrder} ·{" "}
              {SUB_TYPE_LABELS[requirement.toolSubType] ?? requirement.toolSubType}
            </span>
            <Badge variant={requirement.isRequired ? "default" : "outline"} className="text-[10px]">
              {requirement.isRequired ? "Mandatory" : "Optional"}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            Pocket: {requirement.pocketNumber ?? "Any pocket"} · Engineering specification (not a
            physical tool allocation).
          </DialogDescription>
        </DialogHeader>

        <dl className="divide-y text-sm">
          <DetailRow label="Geometry (mm)">
            <span className="tabular font-mono text-xs">
              {[
                requirement.d1Mm ? `D1: ${requirement.d1Mm} mm` : null,
                requirement.rMm ? `R: ${requirement.rMm} mm` : null,
                requirement.flutes !== null ? `Flutes: ${requirement.flutes}` : null,
                requirement.d2ShankMm ? `D2: ${requirement.d2ShankMm} mm` : null,
              ]
                .filter(Boolean)
                .join(" · ") || "Not constrained"}
            </span>
          </DetailRow>
          <DetailRow label="Reach & Depth (mm)">
            <span className="tabular font-mono text-xs">
              {[
                requirement.minApMaxMm ? `Min ap_max: ${requirement.minApMaxMm} mm` : null,
                requirement.minLReachMm ? `Min L_reach: ${requirement.minLReachMm} mm` : null,
                requirement.minOalMm ? `Min OAL: ${requirement.minOalMm} mm` : null,
              ]
                .filter(Boolean)
                .join(" · ") || "Not constrained"}
            </span>
          </DetailRow>
          <DetailRow label="Grade & Coolant">
            <span>
              {[
                requirement.substrate
                  ? SUBSTRATE_LABELS[requirement.substrate] ?? requirement.substrate
                  : null,
                requirement.coating
                  ? COATING_LABELS[requirement.coating] ?? requirement.coating
                  : null,
                requirement.coolant
                  ? COOLANT_LABELS[requirement.coolant] ?? requirement.coolant
                  : null,
              ]
                .filter(Boolean)
                .join(" · ") || "Unspecified"}
            </span>
          </DetailRow>
          <DetailRow label="ISO Groups">
            {requirement.isoGroups && requirement.isoGroups.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {requirement.isoGroups.map((g) => (
                  <Badge key={g} variant="outline" className="font-mono text-[10px]">
                    ISO {g}
                  </Badge>
                ))}
              </div>
            ) : (
              "Any"
            )}
          </DetailRow>
          <DetailRow label="Crib Matches">
            {requirement.availableMatchingToolsCount !== undefined ? (
              <span
                className={
                  requirement.availableMatchingToolsCount === 0 && requirement.isRequired
                    ? "font-medium text-warning"
                    : "tabular font-medium"
                }
              >
                {requirement.availableMatchingToolsCount} AVAILABLE matching{" "}
                {requirement.availableMatchingToolsCount === 1 ? "tool" : "tools"} in crib
              </span>
            ) : (
              "Evaluated on backend refresh"
            )}
          </DetailRow>
          <DetailRow label="Preferred Tool">
            {pref ? (
              <div className="space-y-1">
                <div>
                  <span className="font-mono">{pref.toolCode}</span> · {pref.toolName}{" "}
                  <StatusBadge status={pref.status} className="ml-1" />
                </div>
                {prefUnavailable && (
                  <p className="text-xs font-normal text-warning">
                    Preferred tool currently {pref.status} ({pref.remainingLifeHours} hrs left);
                    another matching tool may be used at execution.
                  </p>
                )}
              </div>
            ) : (
              "None (match by specification)"
            )}
          </DetailRow>
          <DetailRow label="Cutting Time">
            {requirement.estimatedCuttingMinutes
              ? `${requirement.estimatedCuttingMinutes} min`
              : "—"}
          </DetailRow>
          <DetailRow label="Technical Notes">
            <span className="whitespace-pre-wrap font-normal">
              {requirement.technicalNotes ?? "—"}
            </span>
          </DetailRow>
        </dl>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteToolRequirementDialog({
  requirement,
  onOpenChange,
  isPending,
  onConfirm,
}: {
  requirement: ProductionOperationToolRequirementDto | null;
  onOpenChange: (open: boolean) => void;
  isPending: boolean;
  onConfirm: (reqId: string) => Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
  }, [requirement]);

  if (!requirement) return null;

  return (
    <Dialog open={Boolean(requirement)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Remove Tool Requirement #{requirement.sequenceOrder}?
          </DialogTitle>
          <DialogDescription>
            This archives {SUB_TYPE_LABELS[requirement.toolSubType] ?? requirement.toolSubType} from
            the draft operation and re-sequences remaining tool requirements. No physical crib
            tools are affected.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={async () => {
              setError(null);
              try {
                await onConfirm(requirement.id);
                onOpenChange(false);
              } catch (err) {
                const msg = normalizeProductionPlanApiError(err).message;
                setError(msg);
                toast.error(msg);
              }
            }}
          >
            {isPending ? "Removing…" : "Confirm Remove"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
