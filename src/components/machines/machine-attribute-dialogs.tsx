import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type {
  CreateMachineAttributeRequest,
  MachineAttributeDataType,
  MachineAttributeDefinitionDto,
  MachineAttributeOptionDto,
  MachineAttributeValidationRulesDto,
  UpdateMachineAttributeRequest,
} from "@/types/api";

export const ATTRIBUTE_DATA_TYPE_OPTIONS: Array<{
  value: MachineAttributeDataType;
  label: string;
}> = [
  { value: "TEXT", label: "Text" },
  { value: "NUMBER", label: "Whole Number" },
  { value: "DECIMAL", label: "Decimal" },
  { value: "BOOLEAN", label: "Boolean (Yes / No)" },
  { value: "DATE", label: "Date" },
  { value: "SINGLE_SELECT", label: "Single-Select Dropdown" },
  { value: "MULTI_SELECT", label: "Multi-Select Options" },
];

export const ATTRIBUTE_DATA_TYPE_LABELS: Record<MachineAttributeDataType, string> =
  Object.fromEntries(ATTRIBUTE_DATA_TYPE_OPTIONS.map((o) => [o.value, o.label])) as Record<
    MachineAttributeDataType,
    string
  >;

const KEY_REGEX = /^[a-z][a-z0-9_]{1,63}$/;

function slugifyAttributeKey(label: string): string {
  const normalized = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/^[^a-z]+/, "");
  return normalized.slice(0, 64);
}

interface MachineAttributeFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialDefinition?: MachineAttributeDefinitionDto | null;
  onCreate: (body: CreateMachineAttributeRequest) => Promise<void>;
  onUpdate: (attributeId: string, body: UpdateMachineAttributeRequest) => Promise<void>;
}

export function MachineAttributeFormDialog({
  open,
  onOpenChange,
  initialDefinition,
  onCreate,
  onUpdate,
}: MachineAttributeFormDialogProps) {
  const isEditing = Boolean(initialDefinition);
  const isKeyOrTypeLocked = Boolean(initialDefinition && initialDefinition.usageCount > 0);

  const [label, setLabel] = useState("");
  const [key, setKey] = useState("");
  const [keyManuallyEdited, setKeyManuallyEdited] = useState(false);
  const [description, setDescription] = useState("");
  const [dataType, setDataType] = useState<MachineAttributeDataType>("TEXT");
  const [unit, setUnit] = useState("");
  const [isRequired, setIsRequired] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [isSearchable, setIsSearchable] = useState(false);
  const [isFilterable, setIsFilterable] = useState(false);
  const [minVal, setMinVal] = useState("");
  const [maxVal, setMaxVal] = useState("");
  const [decimalPrecision, setDecimalPrecision] = useState("");
  const [maxLength, setMaxLength] = useState("");
  const [defaultValueStr, setDefaultValueStr] = useState("");
  const [defaultBool, setDefaultBool] = useState<"NONE" | "TRUE" | "FALSE">("NONE");
  const [defaultMulti, setDefaultMulti] = useState<string[]>([]);
  const [options, setOptions] = useState<MachineAttributeOptionDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialDefinition) {
      setLabel(initialDefinition.label);
      setKey(initialDefinition.key);
      setKeyManuallyEdited(true);
      setDescription(initialDefinition.description ?? "");
      setDataType(initialDefinition.dataType);
      setUnit(initialDefinition.unit ?? "");
      setIsRequired(initialDefinition.isRequired);
      setIsVisible(initialDefinition.isVisible);
      setIsSearchable(initialDefinition.isSearchable);
      setIsFilterable(initialDefinition.isFilterable);
      setMinVal(
        initialDefinition.validationRules?.min !== undefined &&
          initialDefinition.validationRules?.min !== null
          ? String(initialDefinition.validationRules.min)
          : "",
      );
      setMaxVal(
        initialDefinition.validationRules?.max !== undefined &&
          initialDefinition.validationRules?.max !== null
          ? String(initialDefinition.validationRules.max)
          : "",
      );
      setDecimalPrecision(
        initialDefinition.validationRules?.decimalPrecision !== undefined &&
          initialDefinition.validationRules?.decimalPrecision !== null
          ? String(initialDefinition.validationRules.decimalPrecision)
          : "",
      );
      setMaxLength(
        initialDefinition.validationRules?.maxLength !== undefined &&
          initialDefinition.validationRules?.maxLength !== null
          ? String(initialDefinition.validationRules.maxLength)
          : "",
      );
      setOptions(
        initialDefinition.options
          ? initialDefinition.options.map((o) => ({ ...o }))
          : [],
      );
      if (initialDefinition.dataType === "BOOLEAN") {
        setDefaultBool(
          initialDefinition.defaultValue === true
            ? "TRUE"
            : initialDefinition.defaultValue === false
              ? "FALSE"
              : "NONE",
        );
        setDefaultValueStr("");
        setDefaultMulti([]);
      } else if (initialDefinition.dataType === "MULTI_SELECT") {
        setDefaultMulti(
          Array.isArray(initialDefinition.defaultValue)
            ? initialDefinition.defaultValue.filter((v): v is string => typeof v === "string")
            : [],
        );
        setDefaultValueStr("");
        setDefaultBool("NONE");
      } else {
        setDefaultValueStr(
          initialDefinition.defaultValue !== null && initialDefinition.defaultValue !== undefined
            ? String(initialDefinition.defaultValue)
            : "",
        );
        setDefaultBool("NONE");
        setDefaultMulti([]);
      }
    } else {
      setLabel("");
      setKey("");
      setKeyManuallyEdited(false);
      setDescription("");
      setDataType("TEXT");
      setUnit("");
      setIsRequired(false);
      setIsVisible(true);
      setIsSearchable(false);
      setIsFilterable(false);
      setMinVal("");
      setMaxVal("");
      setDecimalPrecision("");
      setMaxLength("");
      setDefaultValueStr("");
      setDefaultBool("NONE");
      setDefaultMulti([]);
      setOptions([]);
    }
  }, [open, initialDefinition]);

  const isSelectType = dataType === "SINGLE_SELECT" || dataType === "MULTI_SELECT";
  const isNumericType = dataType === "NUMBER" || dataType === "DECIMAL";

  function handleLabelChange(nextLabel: string) {
    setLabel(nextLabel);
    if (!isEditing && !keyManuallyEdited) {
      setKey(slugifyAttributeKey(nextLabel));
    }
  }

  function addOptionRow() {
    setOptions((prev) => [...prev, { value: "", label: "", isActive: true }]);
  }

  function updateOptionRow(index: number, patch: Partial<MachineAttributeOptionDto>) {
    setOptions((prev) =>
      prev.map((opt, idx) => (idx === index ? { ...opt, ...patch } : opt)),
    );
  }

  function removeOptionRow(index: number) {
    setOptions((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const trimmedLabel = label.trim();
    const normalizedKey = key.trim().toLowerCase();
    if (!trimmedLabel) {
      setError("Field label is required.");
      return;
    }
    if (!KEY_REGEX.test(normalizedKey)) {
      setError(
        "Field key must be 2–64 lowercase letters, digits, or underscores starting with a letter.",
      );
      return;
    }

    let cleanedOptions: MachineAttributeOptionDto[] | null = null;
    if (isSelectType) {
      cleanedOptions = options
        .map((o) => ({
          value: o.value.trim(),
          label: (o.label.trim() || o.value.trim()),
          isActive: o.isActive,
        }))
        .filter((o) => o.value !== "");
      if (cleanedOptions.length === 0) {
        setError("Add at least one dropdown option.");
        return;
      }
      if (!cleanedOptions.some((o) => o.isActive)) {
        setError("At least one dropdown option must be active.");
        return;
      }
    }

    const rules: MachineAttributeValidationRulesDto = {};
    if (isNumericType) {
      if (minVal.trim() !== "") {
        const parsed = Number(minVal.trim());
        if (!Number.isFinite(parsed) || (dataType === "NUMBER" && !Number.isInteger(parsed))) {
          setError(
            dataType === "NUMBER"
              ? "Minimum value must be a whole integer."
              : "Minimum value must be a valid number.",
          );
          return;
        }
        rules.min = parsed;
      }
      if (maxVal.trim() !== "") {
        const parsed = Number(maxVal.trim());
        if (!Number.isFinite(parsed) || (dataType === "NUMBER" && !Number.isInteger(parsed))) {
          setError(
            dataType === "NUMBER"
              ? "Maximum value must be a whole integer."
              : "Maximum value must be a valid number.",
          );
          return;
        }
        rules.max = parsed;
      }
      if (
        rules.min !== undefined &&
        rules.min !== null &&
        rules.max !== undefined &&
        rules.max !== null &&
        rules.min > rules.max
      ) {
        setError("Maximum value must be greater than or equal to minimum value.");
        return;
      }
      if (dataType === "DECIMAL" && decimalPrecision.trim() !== "") {
        const prec = Number(decimalPrecision.trim());
        if (!Number.isInteger(prec) || prec < 0 || prec > 6) {
          setError("Decimal precision must be a whole number between 0 and 6.");
          return;
        }
        rules.decimalPrecision = prec;
      }
    } else if (dataType === "TEXT" && maxLength.trim() !== "") {
      const ml = Number(maxLength.trim());
      if (!Number.isInteger(ml) || ml < 1 || ml > 2000) {
        setError("Maximum text length must be between 1 and 2000.");
        return;
      }
      rules.maxLength = ml;
    }

    let defaultValue: unknown = null;
    if (dataType === "BOOLEAN") {
      defaultValue = defaultBool === "TRUE" ? true : defaultBool === "FALSE" ? false : null;
    } else if (dataType === "MULTI_SELECT") {
      defaultValue = defaultMulti.length > 0 ? defaultMulti : null;
    } else if (defaultValueStr.trim() !== "") {
      if (isNumericType) {
        const num = Number(defaultValueStr.trim());
        if (!Number.isFinite(num)) {
          setError("Default value must be a valid number.");
          return;
        }
        defaultValue = num;
      } else {
        defaultValue = defaultValueStr.trim();
      }
    }

    const validationRules = Object.keys(rules).length > 0 ? rules : null;

    setSubmitting(true);
    try {
      if (initialDefinition) {
        const body: UpdateMachineAttributeRequest = {
          label: trimmedLabel,
          description: description.trim() || null,
          unit: unit.trim() || null,
          isRequired,
          isVisible,
          isSearchable,
          isFilterable,
          defaultValue,
          options: cleanedOptions,
          validationRules,
          ...(!isKeyOrTypeLocked ? { key: normalizedKey, dataType } : {}),
        };
        await onUpdate(initialDefinition.id, body);
      } else {
        const body: CreateMachineAttributeRequest = {
          label: trimmedLabel,
          key: normalizedKey,
          description: description.trim() || null,
          dataType,
          unit: unit.trim() || null,
          isRequired,
          isVisible,
          isSearchable,
          isFilterable,
          defaultValue,
          options: cleanedOptions,
          validationRules,
        };
        await onCreate(body);
      }
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save custom field definition.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? `Edit Custom Field — ${initialDefinition?.label}` : "Create Custom Machine Field"}
          </DialogTitle>
          <DialogDescription>
            Define a company-scoped custom specification rendered in the Custom Specifications section of Machine forms.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {error && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="attr-label">Field Label *</Label>
              <Input
                id="attr-label"
                placeholder="Rotary Table Diameter"
                value={label}
                onChange={(e) => handleLabelChange(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="attr-key">Stable Key *</Label>
              <Input
                id="attr-key"
                className="font-mono text-xs"
                placeholder="rotary_table_diameter"
                value={key}
                disabled={isKeyOrTypeLocked}
                onChange={(e) => {
                  setKeyManuallyEdited(true);
                  setKey(e.target.value.toLowerCase());
                }}
                required
              />
              <p className="text-[11px] text-muted-foreground">
                {isKeyOrTypeLocked
                  ? `Locked (${initialDefinition?.usageCount} machine(s) store values under this key).`
                  : "Lowercase snake_case identifier. Cannot collide with standard machine columns."}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="attr-type">Data Type *</Label>
              <Select
                value={dataType}
                disabled={isKeyOrTypeLocked}
                onValueChange={(value) => {
                  const next = value as MachineAttributeDataType;
                  setDataType(next);
                  setDefaultValueStr("");
                  setDefaultBool("NONE");
                  setDefaultMulti([]);
                  if (
                    (next === "SINGLE_SELECT" || next === "MULTI_SELECT") &&
                    options.length === 0
                  ) {
                    setOptions([{ value: "", label: "", isActive: true }]);
                  }
                }}
              >
                <SelectTrigger id="attr-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ATTRIBUTE_DATA_TYPE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {isKeyOrTypeLocked && (
                <p className="text-[11px] text-muted-foreground">
                  Locked while existing machines reference this field.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="attr-unit">Unit (Optional)</Label>
              <Input
                id="attr-unit"
                placeholder="mm, mm/min, bar, kg"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="attr-desc">Description / Help Text</Label>
              <Textarea
                id="attr-desc"
                rows={2}
                placeholder="Guidance shown below the field in Machine forms"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          {isNumericType && (
            <div className="grid gap-3 rounded-md border bg-muted/20 p-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="attr-min">Minimum Value</Label>
                <Input
                  id="attr-min"
                  type="number"
                  step={dataType === "NUMBER" ? "1" : "any"}
                  placeholder="Optional"
                  value={minVal}
                  onChange={(e) => setMinVal(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="attr-max">Maximum Value</Label>
                <Input
                  id="attr-max"
                  type="number"
                  step={dataType === "NUMBER" ? "1" : "any"}
                  placeholder="Optional"
                  value={maxVal}
                  onChange={(e) => setMaxVal(e.target.value)}
                />
              </div>
              {dataType === "DECIMAL" && (
                <div className="space-y-1.5">
                  <Label htmlFor="attr-prec">Decimal Precision</Label>
                  <Input
                    id="attr-prec"
                    type="number"
                    min={0}
                    max={6}
                    placeholder="e.g. 2"
                    value={decimalPrecision}
                    onChange={(e) => setDecimalPrecision(e.target.value)}
                  />
                </div>
              )}
            </div>
          )}

          {dataType === "TEXT" && (
            <div className="rounded-md border bg-muted/20 p-3">
              <div className="max-w-[220px] space-y-1.5">
                <Label htmlFor="attr-maxlen">Max Text Length</Label>
                <Input
                  id="attr-maxlen"
                  type="number"
                  min={1}
                  max={2000}
                  placeholder="Default 2000"
                  value={maxLength}
                  onChange={(e) => setMaxLength(e.target.value)}
                />
              </div>
            </div>
          )}

          {isSelectType && (
            <div className="space-y-2 rounded-md border bg-muted/20 p-3">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Dropdown Options *</Label>
                  <p className="text-[11px] text-muted-foreground">
                    Deactivating an option hides it for new selections while preserving existing machine values.
                  </p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={addOptionRow}>
                  <Plus className="mr-1 size-3.5" />
                  Add option
                </Button>
              </div>
              <div className="space-y-2">
                {options.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Input
                      className="font-mono text-xs"
                      placeholder="Value (e.g. LINEAR)"
                      value={opt.value}
                      onChange={(e) => updateOptionRow(idx, { value: e.target.value })}
                    />
                    <Input
                      placeholder="Display Label (e.g. Linear Guideway)"
                      value={opt.label}
                      onChange={(e) => updateOptionRow(idx, { label: e.target.value })}
                    />
                    <label className="flex shrink-0 items-center gap-1.5 text-xs">
                      <Checkbox
                        checked={opt.isActive}
                        onCheckedChange={(checked) =>
                          updateOptionRow(idx, { isActive: Boolean(checked) })
                        }
                      />
                      Active
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove option"
                      onClick={() => removeOptionRow(idx)}
                      disabled={options.length <= 1}
                    >
                      <Trash2 className="size-3.5 text-muted-foreground" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Optional Default Value */}
          <div className="space-y-1.5">
            <Label htmlFor="attr-default">Default Value (Optional)</Label>
            {dataType === "BOOLEAN" ? (
              <Select
                value={defaultBool}
                onValueChange={(v) => setDefaultBool(v as "NONE" | "TRUE" | "FALSE")}
              >
                <SelectTrigger id="attr-default">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">No default</SelectItem>
                  <SelectItem value="TRUE">Yes (true)</SelectItem>
                  <SelectItem value="FALSE">No (false)</SelectItem>
                </SelectContent>
              </Select>
            ) : dataType === "SINGLE_SELECT" ? (
              <Select
                value={defaultValueStr || "__NONE__"}
                onValueChange={(v) => setDefaultValueStr(v === "__NONE__" ? "" : v)}
              >
                <SelectTrigger id="attr-default">
                  <SelectValue placeholder="No default" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__NONE__">No default</SelectItem>
                  {options
                    .filter((o) => o.isActive && o.value.trim() !== "")
                    .map((o) => (
                      <SelectItem key={o.value} value={o.value.trim()}>
                        {o.label.trim() || o.value.trim()}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            ) : dataType === "MULTI_SELECT" ? (
              <div className="flex flex-wrap gap-2 rounded-md border p-2.5">
                {options.filter((o) => o.isActive && o.value.trim() !== "").length === 0 ? (
                  <span className="text-xs text-muted-foreground">
                    Add active options above to pick defaults.
                  </span>
                ) : (
                  options
                    .filter((o) => o.isActive && o.value.trim() !== "")
                    .map((o) => {
                      const val = o.value.trim();
                      const checked = defaultMulti.includes(val);
                      return (
                        <label
                          key={val}
                          className="flex cursor-pointer items-center gap-1.5 rounded border px-2 py-1 text-xs"
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(c) =>
                              setDefaultMulti((prev) =>
                                c ? [...prev, val] : prev.filter((item) => item !== val),
                              )
                            }
                          />
                          {o.label.trim() || val}
                        </label>
                      );
                    })
                )}
              </div>
            ) : (
              <Input
                id="attr-default"
                type={dataType === "DATE" ? "date" : isNumericType ? "number" : "text"}
                step={dataType === "DECIMAL" ? "any" : dataType === "NUMBER" ? "1" : undefined}
                placeholder="Optional default value"
                value={defaultValueStr}
                onChange={(e) => setDefaultValueStr(e.target.value)}
              />
            )}
          </div>

          <div className="grid gap-3 rounded-md border p-3 sm:grid-cols-2">
            <label className="flex items-center justify-between gap-2 text-xs">
              <span>Required field</span>
              <Switch checked={isRequired} onCheckedChange={setIsRequired} />
            </label>
            <label className="flex items-center justify-between gap-2 text-xs">
              <span>Visible in machine details</span>
              <Switch checked={isVisible} onCheckedChange={setIsVisible} />
            </label>
            <label className="flex items-center justify-between gap-2 text-xs">
              <span>Searchable</span>
              <Switch checked={isSearchable} onCheckedChange={setIsSearchable} />
            </label>
            <label className="flex items-center justify-between gap-2 text-xs">
              <span>Filterable (future Planner)</span>
              <Switch checked={isFilterable} onCheckedChange={setIsFilterable} />
            </label>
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
              {submitting ? "Saving…" : isEditing ? "Save changes" : "Create field"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
