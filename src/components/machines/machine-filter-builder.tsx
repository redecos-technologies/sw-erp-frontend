import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  Copy,
  Filter,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import {
  buildAvailableFilterFields,
  defaultValueForCondition,
  normalizeConditionForApi,
  OPERATOR_LABELS,
  OPERATORS_BY_DATA_TYPE,
  resolveFilterField,
  validateConditionInput,
  type FilterFieldDefinition,
} from "@/components/machines/machine-filter-catalog";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type {
  MachineAttributeDefinitionDto,
  MachineFilterConditionDto,
  MachineFilterConfigDto,
  MachineFilterOperator,
  MachineFilterSetDto,
  MachineFilterWarningDto,
} from "@/types/api";

export interface DraftFilterCondition extends MachineFilterConditionDto {
  uid: string;
}

function makeUid(): string {
  return Math.random().toString(36).slice(2, 10);
}

function encodeFieldKey(source: "STANDARD" | "CUSTOM", field: string): string {
  return `${source}:${field}`;
}

function decodeFieldKey(encoded: string): { source: "STANDARD" | "CUSTOM"; field: string } {
  const idx = encoded.indexOf(":");
  if (idx === -1) return { source: "STANDARD", field: encoded };
  return {
    source: encoded.slice(0, idx) as "STANDARD" | "CUSTOM",
    field: encoded.slice(idx + 1),
  };
}

interface SaveFilterSetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  initialName?: string;
  initialDescription?: string;
  onSave: (data: { name: string; description: string | null }) => Promise<void>;
}

function SaveFilterSetDialog({
  open,
  onOpenChange,
  mode,
  initialName = "",
  initialDescription = "",
  onSave,
}: SaveFilterSetDialogProps) {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(initialName);
    setDescription(initialDescription);
    setError(null);
  }, [open, initialName, initialDescription]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Filter set name is required.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSave({
        name: trimmed,
        description: description.trim() || null,
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save filter set.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>
            {mode === "edit" ? "Update Saved Filter Set" : "Save Machine Filter Set"}
          </DialogTitle>
          <DialogDescription>
            Save these AND conditions for quick reuse by your company team.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {error && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="filter-set-name">Filter Set Name *</Label>
            <Input
              id="filter-set-name"
              placeholder="Precision 5-Axis Machines"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="filter-set-desc">Description (Optional)</Label>
            <Textarea
              id="filter-set-desc"
              rows={2}
              placeholder="5-axis machines >= 12,000 RPM with TSC and 30+ ATC pockets"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving…" : mode === "edit" ? "Update filter set" : "Save filter set"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface MachineFilterBuilderProps {
  customDefinitions: readonly MachineAttributeDefinitionDto[];
  savedFilterSets: readonly MachineFilterSetDto[];
  selectedFilterSetId: string | null;
  appliedConfig: MachineFilterConfigDto | null;
  appliedWarnings: readonly MachineFilterWarningDto[];
  matchingCount: number | null;
  isFiltering: boolean;
  canManageFilterSets: boolean;
  onSelectFilterSet: (filterSet: MachineFilterSetDto | null) => void;
  onApplyFilter: (config: MachineFilterConfigDto, filterSetId?: string | null) => void;
  onClearAll: () => void;
  onCreateFilterSet: (payload: {
    name: string;
    description: string | null;
    filterConfig: MachineFilterConfigDto;
  }) => Promise<MachineFilterSetDto>;
  onUpdateFilterSet: (
    id: string,
    payload: {
      name: string;
      description: string | null;
      filterConfig: MachineFilterConfigDto;
    },
  ) => Promise<MachineFilterSetDto>;
  onDuplicateFilterSet: (id: string) => Promise<MachineFilterSetDto>;
  onDeleteFilterSet: (id: string) => Promise<void>;
}

export function MachineFilterBuilder({
  customDefinitions,
  savedFilterSets,
  selectedFilterSetId,
  appliedConfig,
  appliedWarnings,
  matchingCount,
  isFiltering,
  canManageFilterSets,
  onSelectFilterSet,
  onApplyFilter,
  onClearAll,
  onCreateFilterSet,
  onUpdateFilterSet,
  onDuplicateFilterSet,
  onDeleteFilterSet,
}: MachineFilterBuilderProps) {
  const availableFields = useMemo(
    () => buildAvailableFilterFields(customDefinitions),
    [customDefinitions],
  );
  const standardFields = useMemo(
    () => availableFields.filter((f) => f.source === "STANDARD"),
    [availableFields],
  );
  const customFields = useMemo(
    () => availableFields.filter((f) => f.source === "CUSTOM"),
    [availableFields],
  );

  const [draftConditions, setDraftConditions] = useState<DraftFilterCondition[]>(() =>
    appliedConfig
      ? appliedConfig.conditions.map((c) => ({ ...c, uid: makeUid() }))
      : [],
  );
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [saveMode, setSaveMode] = useState<"create" | "edit">("create");

  const activeSavedSet = useMemo(
    () => savedFilterSets.find((s) => s.id === selectedFilterSetId) ?? null,
    [savedFilterSets, selectedFilterSetId],
  );

  // Sync draft conditions when an external saved filter set is loaded or cleared
  useEffect(() => {
    if (activeSavedSet) {
      setDraftConditions(
        activeSavedSet.filterConfig.conditions.map((c) => ({ ...c, uid: makeUid() })),
      );
      setRowErrors({});
    } else if (!appliedConfig) {
      setDraftConditions([]);
      setRowErrors({});
    }
  }, [activeSavedSet, appliedConfig]);

  const activeWarnings = useMemo(() => {
    if (appliedWarnings.length > 0) return appliedWarnings;
    if (activeSavedSet && activeSavedSet.warnings.length > 0) return activeSavedSet.warnings;
    return [];
  }, [appliedWarnings, activeSavedSet]);

  const warningByField = useMemo(
    () => new Map(activeWarnings.map((w) => [w.field, w])),
    [activeWarnings],
  );

  function addCondition() {
    const defaultField = availableFields.find((f) => f.field === "machineSubtype") ?? availableFields[0];
    if (!defaultField) return;
    const defaultOp = OPERATORS_BY_DATA_TYPE[defaultField.dataType][0]!;
    setDraftConditions((prev) => [
      ...prev,
      {
        uid: makeUid(),
        source: defaultField.source,
        field: defaultField.field,
        operator: defaultOp,
        value: defaultValueForCondition(defaultField.dataType, defaultOp),
      },
    ]);
  }

  function removeCondition(uid: string) {
    setDraftConditions((prev) => prev.filter((c) => c.uid !== uid));
    setRowErrors((prev) => {
      if (!prev[uid]) return prev;
      const copy = { ...prev };
      delete copy[uid];
      return copy;
    });
  }

  function updateConditionField(uid: string, encodedField: string) {
    const { source, field } = decodeFieldKey(encodedField);
    const meta = availableFields.find((f) => f.source === source && f.field === field);
    if (!meta) return;
    const nextOp = OPERATORS_BY_DATA_TYPE[meta.dataType][0]!;
    const nextVal = defaultValueForCondition(meta.dataType, nextOp);

    setDraftConditions((prev) =>
      prev.map((c) =>
        c.uid === uid
          ? { uid, source: meta.source, field: meta.field, operator: nextOp, value: nextVal }
          : c,
      ),
    );
    setRowErrors((prev) => {
      const copy = { ...prev };
      delete copy[uid];
      return copy;
    });
  }

  function updateConditionOperator(
    uid: string,
    nextOp: MachineFilterOperator,
    fieldMeta: FilterFieldDefinition | undefined,
  ) {
    setDraftConditions((prev) =>
      prev.map((c) => {
        if (c.uid !== uid) return c;
        const wasBetween = c.operator === "BETWEEN";
        const isBetween = nextOp === "BETWEEN";
        const nextValue =
          fieldMeta && (wasBetween !== isBetween || fieldMeta.dataType === "MULTI_SELECT" || fieldMeta.dataType === "BOOLEAN")
            ? defaultValueForCondition(fieldMeta.dataType, nextOp)
            : c.value;
        return { ...c, operator: nextOp, value: nextValue };
      }),
    );
    setRowErrors((prev) => {
      const copy = { ...prev };
      delete copy[uid];
      return copy;
    });
  }

  function updateConditionValue(uid: string, nextValue: unknown) {
    setDraftConditions((prev) =>
      prev.map((c) => (c.uid === uid ? { ...c, value: nextValue } : c)),
    );
    setRowErrors((prev) => {
      if (!prev[uid]) return prev;
      const copy = { ...prev };
      delete copy[uid];
      return copy;
    });
  }

  function validateAndBuildConfig(): MachineFilterConfigDto | null {
    if (draftConditions.length === 0) {
      return { logic: "AND", conditions: [] };
    }

    const errors: Record<string, string> = {};
    const normalized: MachineFilterConditionDto[] = [];

    for (const cond of draftConditions) {
      const meta = resolveFilterField(cond, customDefinitions);
      const err = validateConditionInput(cond, meta);
      if (err) {
        errors[cond.uid] = err;
        continue;
      }
      if (meta) {
        normalized.push(normalizeConditionForApi(cond, meta));
      }
    }

    if (Object.keys(errors).length > 0) {
      setRowErrors(errors);
      return null;
    }

    setRowErrors({});
    return { logic: "AND", conditions: normalized };
  }

  function handleApply() {
    if (draftConditions.length === 0) {
      onClearAll();
      return;
    }
    const cfg = validateAndBuildConfig();
    if (!cfg) return;
    onApplyFilter(cfg, selectedFilterSetId);
  }

  function openSaveDialog(mode: "create" | "edit") {
    if (draftConditions.length === 0) {
      setRowErrors({ _root: "Add at least one condition before saving a filter set." });
      return;
    }
    const cfg = validateAndBuildConfig();
    if (!cfg) return;
    setSaveMode(mode);
    setSaveDialogOpen(true);
  }

  async function handleSaveFilterSet(meta: { name: string; description: string | null }) {
    const cfg = validateAndBuildConfig();
    if (!cfg) return;
    if (saveMode === "edit" && activeSavedSet) {
      const updated = await onUpdateFilterSet(activeSavedSet.id, {
        name: meta.name,
        description: meta.description,
        filterConfig: cfg,
      });
      onSelectFilterSet(updated);
    } else {
      const created = await onCreateFilterSet({
        name: meta.name,
        description: meta.description,
        filterConfig: cfg,
      });
      onSelectFilterSet(created);
    }
  }

  const hasConditions = draftConditions.length > 0;

  return (
    <div className="space-y-3 rounded-lg border bg-card p-4 shadow-card" data-testid="machine-filter-builder">
      {/* Top row: Saved Filter Sets selector + quick actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-sm font-semibold">
            <Filter className="size-4 text-primary" />
            <span>Dynamic Filter Builder</span>
          </div>
          <Badge variant="outline" className="text-[11px]">
            ALL conditions (AND)
          </Badge>
          {isFiltering && matchingCount !== null && (
            <Badge variant="secondary" data-testid="matching-machines-count">
              {matchingCount} {matchingCount === 1 ? "matching machine" : "matching machines"}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <Bookmark className="size-3.5 text-muted-foreground" />
            <Select
              value={selectedFilterSetId ?? "__NONE__"}
              onValueChange={(value) => {
                if (value === "__NONE__") {
                  onSelectFilterSet(null);
                  return;
                }
                const found = savedFilterSets.find((s) => s.id === value) ?? null;
                onSelectFilterSet(found);
              }}
            >
              <SelectTrigger aria-label="Saved filter sets" className="h-8 w-[240px] text-xs">
                <SelectValue placeholder="Load saved filter set…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__NONE__">No saved filter selected</SelectItem>
                {savedFilterSets.map((set) => (
                  <SelectItem key={set.id} value={set.id}>
                    {set.name} ({set.filterConfig.conditions.length})
                    {set.warnings.length > 0 ? " ⚠" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {canManageFilterSets && activeSavedSet && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => openSaveDialog("edit")}
              >
                <Save className="mr-1 size-3.5" />
                Update saved
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => void onDuplicateFilterSet(activeSavedSet.id)}
              >
                <Copy className="mr-1 size-3.5" />
                Duplicate
              </Button>
              <ConfirmDialog
                trigger={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs text-destructive hover:text-destructive"
                  >
                    <Trash2 className="mr-1 size-3.5" />
                    Delete
                  </Button>
                }
                title={`Delete "${activeSavedSet.name}"?`}
                description="This saved filter set will be permanently deleted for your company."
                confirmLabel="Delete filter set"
                destructive
                onConfirm={() => void onDeleteFilterSet(activeSavedSet.id)}
              />
            </>
          )}
        </div>
      </div>

      {/* Saved set description or inactive-field warnings */}
      {activeSavedSet?.description && (
        <p className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{activeSavedSet.name}:</span>{" "}
          {activeSavedSet.description}
        </p>
      )}

      {activeWarnings.length > 0 && (
        <Alert data-testid="inactive-filter-warning">
          <AlertTriangle className="size-4" />
          <AlertDescription className="text-xs">
            <strong>Inactive or unavailable custom attribute warning:</strong>{" "}
            {activeWarnings.map((w) => w.message).join(" ")}
          </AlertDescription>
        </Alert>
      )}

      {rowErrors["_root"] && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {rowErrors["_root"]}
        </div>
      )}

      {/* Condition Rows */}
      {!hasConditions ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-dashed bg-muted/20 px-3 py-3 text-xs text-muted-foreground">
          <span>
            No dynamic conditions configured. Add conditions across standard CNC specs and filterable custom attributes.
          </span>
          <Button type="button" variant="outline" size="sm" onClick={addCondition}>
            <Plus className="mr-1.5 size-3.5" />
            Add condition
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {draftConditions.map((cond, index) => {
            const fieldMeta = resolveFilterField(cond, customDefinitions);
            const inactiveWarning =
              cond.source === "CUSTOM" ? warningByField.get(cond.field) : undefined;
            const isHistoricalInactive = Boolean(
              inactiveWarning || (fieldMeta && (!fieldMeta.isActive || !fieldMeta.isFilterable)),
            );
            const allowedOps = fieldMeta
              ? OPERATORS_BY_DATA_TYPE[fieldMeta.dataType]
              : ([cond.operator] as const);
            const rowErr = rowErrors[cond.uid];

            return (
              <div
                key={cond.uid}
                data-testid={`filter-condition-row-${index}`}
                className="rounded-md border bg-muted/15 p-2.5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-12 shrink-0 text-center font-mono text-[11px] font-semibold uppercase text-muted-foreground">
                    {index === 0 ? "WHERE" : "AND"}
                  </span>

                  {/* Field Selector */}
                  {isHistoricalInactive ? (
                    <div className="flex h-8 min-w-[210px] items-center justify-between gap-2 rounded-md border bg-muted px-2.5 text-xs">
                      <span>{fieldMeta?.label ?? cond.field}</span>
                      <Badge variant="outline" className="text-[10px]">
                        Inactive field
                      </Badge>
                    </div>
                  ) : (
                    <Select
                      value={encodeFieldKey(cond.source, cond.field)}
                      onValueChange={(val) => updateConditionField(cond.uid, val)}
                    >
                      <SelectTrigger aria-label={`Field ${index + 1}`} className="h-8 w-[220px] text-xs">
                        <SelectValue placeholder="Select field" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectLabel>Standard Machine Fields</SelectLabel>
                          {standardFields.map((f) => (
                            <SelectItem key={encodeFieldKey(f.source, f.field)} value={encodeFieldKey(f.source, f.field)}>
                              {f.label}
                              {f.unit ? ` (${f.unit})` : ""}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                        {customFields.length > 0 && (
                          <SelectGroup>
                            <SelectLabel>Custom Machine Attributes</SelectLabel>
                            {customFields.map((f) => (
                              <SelectItem key={encodeFieldKey(f.source, f.field)} value={encodeFieldKey(f.source, f.field)}>
                                {f.label}
                                {f.unit ? ` (${f.unit})` : ""}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        )}
                      </SelectContent>
                    </Select>
                  )}

                  {/* Operator Selector */}
                  <Select
                    value={cond.operator}
                    disabled={isHistoricalInactive}
                    onValueChange={(op) =>
                      updateConditionOperator(cond.uid, op as MachineFilterOperator, fieldMeta)
                    }
                  >
                    <SelectTrigger aria-label={`Operator ${index + 1}`} className="h-8 w-[195px] text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {allowedOps.map((op) => (
                        <SelectItem key={op} value={op}>
                          {OPERATOR_LABELS[op]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {/* Dynamic Value Control */}
                  <div className="min-w-[200px] flex-1">
                    {renderValueInput({
                      cond,
                      index,
                      fieldMeta,
                      disabled: isHistoricalInactive,
                      onChange: (val) => updateConditionValue(cond.uid, val),
                    })}
                  </div>

                  {/* Remove Condition */}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    aria-label={`Remove condition ${index + 1}`}
                    onClick={() => removeCondition(cond.uid)}
                  >
                    <X className="size-4 text-muted-foreground" />
                  </Button>
                </div>

                {rowErr && (
                  <p className="mt-1 pl-14 text-[11px] font-medium text-destructive">{rowErr}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={addCondition}>
            <Plus className="mr-1.5 size-3.5" />
            Add condition
          </Button>

          {hasConditions && (
            <>
              <Button type="button" size="sm" onClick={handleApply}>
                Apply filter
              </Button>
              {canManageFilterSets && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openSaveDialog("create")}
                >
                  <Save className="mr-1.5 size-3.5" />
                  {activeSavedSet ? "Save as new" : "Save filter set"}
                </Button>
              )}
              <Button type="button" variant="ghost" size="sm" onClick={onClearAll}>
                Clear all
              </Button>
            </>
          )}
        </div>
      </div>

      <SaveFilterSetDialog
        open={saveDialogOpen}
        onOpenChange={setSaveDialogOpen}
        mode={saveMode}
        initialName={saveMode === "edit" ? (activeSavedSet?.name ?? "") : ""}
        initialDescription={saveMode === "edit" ? (activeSavedSet?.description ?? "") : ""}
        onSave={handleSaveFilterSet}
      />
    </div>
  );
}

function renderValueInput(params: {
  cond: DraftFilterCondition;
  index: number;
  fieldMeta: FilterFieldDefinition | undefined;
  disabled: boolean;
  onChange: (nextValue: unknown) => void;
}) {
  const { cond, index, fieldMeta, disabled, onChange } = params;
  if (!fieldMeta) {
    return (
      <span className="text-xs text-muted-foreground">
        {cond.value !== undefined ? String(cond.value) : "—"}
      </span>
    );
  }

  switch (fieldMeta.dataType) {
    case "BOOLEAN":
      return (
        <span className="inline-flex h-8 items-center rounded border bg-muted/40 px-2.5 text-xs text-muted-foreground">
          {cond.operator === "IS_TRUE" ? "Matches Yes (true)" : "Matches No (false)"}
        </span>
      );

    case "TEXT":
      return (
        <Input
          aria-label={`Value ${index + 1}`}
          className="h-8 text-xs"
          disabled={disabled}
          placeholder={`Enter ${fieldMeta.label.toLowerCase()}…`}
          value={typeof cond.value === "string" ? cond.value : ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );

    case "NUMBER":
    case "DECIMAL": {
      const step = fieldMeta.dataType === "DECIMAL" ? "any" : "1";
      if (cond.operator === "BETWEEN") {
        const obj = (cond.value ?? {}) as Record<string, unknown>;
        return (
          <div className="flex items-center gap-1.5">
            <Input
              aria-label={`Min value ${index + 1}`}
              type="number"
              step={step}
              disabled={disabled}
              className="h-8 text-xs"
              placeholder="Min"
              value={obj["min"] === undefined || obj["min"] === null ? "" : String(obj["min"])}
              onChange={(e) => onChange({ ...obj, min: e.target.value })}
            />
            <span className="text-xs text-muted-foreground">to</span>
            <Input
              aria-label={`Max value ${index + 1}`}
              type="number"
              step={step}
              disabled={disabled}
              className="h-8 text-xs"
              placeholder="Max"
              value={obj["max"] === undefined || obj["max"] === null ? "" : String(obj["max"])}
              onChange={(e) => onChange({ ...obj, max: e.target.value })}
            />
            {fieldMeta.unit && (
              <span className="shrink-0 text-[11px] text-muted-foreground">{fieldMeta.unit}</span>
            )}
          </div>
        );
      }
      return (
        <div className="flex items-center gap-1.5">
          <Input
            aria-label={`Value ${index + 1}`}
            type="number"
            step={step}
            disabled={disabled}
            className="h-8 text-xs"
            placeholder={`Enter ${fieldMeta.label.toLowerCase()}…`}
            value={cond.value === undefined || cond.value === null ? "" : String(cond.value)}
            onChange={(e) => onChange(e.target.value)}
          />
          {fieldMeta.unit && (
            <span className="shrink-0 text-[11px] text-muted-foreground">{fieldMeta.unit}</span>
          )}
        </div>
      );
    }

    case "DATE": {
      if (cond.operator === "BETWEEN") {
        const obj = (cond.value ?? {}) as Record<string, unknown>;
        return (
          <div className="flex items-center gap-1.5">
            <Input
              aria-label={`From date ${index + 1}`}
              type="date"
              disabled={disabled}
              className="h-8 text-xs"
              value={typeof obj["from"] === "string" ? obj["from"] : ""}
              onChange={(e) => onChange({ ...obj, from: e.target.value })}
            />
            <span className="text-xs text-muted-foreground">to</span>
            <Input
              aria-label={`To date ${index + 1}`}
              type="date"
              disabled={disabled}
              className="h-8 text-xs"
              value={typeof obj["to"] === "string" ? obj["to"] : ""}
              onChange={(e) => onChange({ ...obj, to: e.target.value })}
            />
          </div>
        );
      }
      return (
        <Input
          aria-label={`Date value ${index + 1}`}
          type="date"
          disabled={disabled}
          className="h-8 text-xs"
          value={typeof cond.value === "string" ? cond.value : ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    }

    case "SINGLE_SELECT": {
      const options = (fieldMeta.options ?? []).filter(
        (o) => o.isActive !== false || o.value === cond.value,
      );
      return (
        <Select
          value={typeof cond.value === "string" && cond.value !== "" ? cond.value : undefined}
          disabled={disabled}
          onValueChange={(v) => onChange(v)}
        >
          <SelectTrigger aria-label={`Option value ${index + 1}`} className="h-8 text-xs">
            <SelectValue placeholder="Select option…" />
          </SelectTrigger>
          <SelectContent>
            {options.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    }

    case "MULTI_SELECT": {
      const options = (fieldMeta.options ?? []).filter((o) => o.isActive !== false);
      if (cond.operator === "CONTAINS") {
        return (
          <Select
            value={typeof cond.value === "string" && cond.value !== "" ? cond.value : undefined}
            disabled={disabled}
            onValueChange={(v) => onChange(v)}
          >
            <SelectTrigger aria-label={`Option value ${index + 1}`} className="h-8 text-xs">
              <SelectValue placeholder="Select option…" />
            </SelectTrigger>
            <SelectContent>
              {options.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      }

      const selected = Array.isArray(cond.value) ? cond.value.map(String) : [];
      return (
        <div
          className="flex flex-wrap gap-1.5 rounded-md border bg-background p-1.5"
          aria-label={`Multi-select options ${index + 1}`}
        >
          {options.map((opt) => {
            const checked = selected.includes(opt.value);
            return (
              <label
                key={opt.value}
                className="flex cursor-pointer items-center gap-1 rounded border px-1.5 py-0.5 text-[11px]"
              >
                <Checkbox
                  disabled={disabled}
                  checked={checked}
                  onCheckedChange={(c) => {
                    const next = c
                      ? [...selected, opt.value]
                      : selected.filter((item) => item !== opt.value);
                    onChange(next);
                  }}
                />
                <span>{opt.label}</span>
              </label>
            );
          })}
        </div>
      );
    }
  }
}
