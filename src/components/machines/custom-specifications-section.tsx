import { Link } from "@tanstack/react-router";
import { Settings2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import type { MachineAttributeDefinitionDto } from "@/types/api";

function isEmptyVal(val: unknown): boolean {
  if (val === undefined || val === null) return true;
  if (typeof val === "string" && val.trim() === "") return true;
  if (Array.isArray(val) && val.length === 0) return true;
  return false;
}

function countDecimalPlaces(num: number): number {
  const s = String(num);
  if (s.includes("e-") || s.includes("E-")) {
    const [, exp] = s.toLowerCase().split("e-");
    return Number(exp ?? 0);
  }
  const idx = s.indexOf(".");
  return idx === -1 ? 0 : s.length - idx - 1;
}

/**
 * Computes initial customAttributes map for MachineForm.
 * - On edit: preserves all existing values (including inactive historical values).
 * - On create: pre-fills active definitions that specify a `defaultValue`.
 */
export function buildInitialCustomAttributes(
  definitions: readonly MachineAttributeDefinitionDto[],
  existingCustomAttributes?: Record<string, unknown> | null,
  isEditing = false,
): Record<string, unknown> {
  if (isEditing) {
    return existingCustomAttributes ? { ...existingCustomAttributes } : {};
  }
  const initial: Record<string, unknown> = existingCustomAttributes
    ? { ...existingCustomAttributes }
    : {};
  for (const def of definitions) {
    if (!def.isActive) continue;
    if (initial[def.key] === undefined && !isEmptyVal(def.defaultValue)) {
      initial[def.key] = def.defaultValue;
    }
  }
  return initial;
}

/**
 * Normalizes custom attribute map for API submission.
 * Removes blank optional strings/arrays and converts numeric inputs cleanly.
 */
export function normalizeCustomAttributesPayload(
  rawValues: Record<string, unknown>,
  definitions: readonly MachineAttributeDefinitionDto[],
  mode: "create" | "update",
  existingValues: Record<string, unknown> = {},
): Record<string, unknown> {
  const defMap = new Map(definitions.map((d) => [d.key, d]));
  const result: Record<string, unknown> = {};

  for (const [key, raw] of Object.entries(rawValues)) {
    const def = defMap.get(key);
    if (!def) continue;

    if (!def.isActive && mode === "create") {
      continue;
    }

    if (isEmptyVal(raw)) {
      if (mode === "update" && existingValues[key] !== undefined) {
        result[key] = null;
      }
      continue;
    }

    if (def.dataType === "NUMBER" || def.dataType === "DECIMAL") {
      const parsed = typeof raw === "number" ? raw : Number(String(raw).trim());
      if (Number.isFinite(parsed)) {
        result[key] = parsed;
      } else {
        result[key] = raw;
      }
    } else if (def.dataType === "TEXT" || def.dataType === "DATE" || def.dataType === "SINGLE_SELECT") {
      result[key] = typeof raw === "string" ? raw.trim() : raw;
    } else {
      result[key] = raw;
    }
  }

  return result;
}

/**
 * Client-side validation mirroring backend rules so users get instant feedback
 * before hitting the API. Returns a map of `key -> errorMessage`.
 */
export function validateCustomAttributesForForm(
  values: Record<string, unknown>,
  definitions: readonly MachineAttributeDefinitionDto[],
  mode: "create" | "update",
  existingValues: Record<string, unknown> = {},
): Record<string, string> {
  const errors: Record<string, string> = {};

  for (const def of definitions) {
    if (!def.isActive) continue;
    const raw = values[def.key];

    if (isEmptyVal(raw)) {
      if (def.isRequired) {
        errors[def.key] = `${def.label} is required`;
      }
      continue;
    }

    const rules = def.validationRules;
    switch (def.dataType) {
      case "TEXT": {
        const text = String(raw).trim();
        const maxLen = rules?.maxLength ?? 2000;
        if (text.length > maxLen) {
          errors[def.key] = `Must be at most ${maxLen} characters`;
        }
        break;
      }
      case "NUMBER": {
        const num = typeof raw === "number" ? raw : Number(String(raw).trim());
        if (!Number.isFinite(num) || !Number.isInteger(num)) {
          errors[def.key] = "Must be a whole number";
          break;
        }
        if (rules?.min !== undefined && rules.min !== null && num < rules.min) {
          errors[def.key] = `Must be at least ${rules.min}`;
        } else if (rules?.max !== undefined && rules.max !== null && num > rules.max) {
          errors[def.key] = `Must be at most ${rules.max}`;
        }
        break;
      }
      case "DECIMAL": {
        const num = typeof raw === "number" ? raw : Number(String(raw).trim());
        if (!Number.isFinite(num)) {
          errors[def.key] = "Must be a valid decimal number";
          break;
        }
        if (
          rules?.decimalPrecision !== undefined &&
          rules.decimalPrecision !== null &&
          countDecimalPlaces(num) > rules.decimalPrecision
        ) {
          errors[def.key] = `Allows at most ${rules.decimalPrecision} decimal places`;
        } else if (rules?.min !== undefined && rules.min !== null && num < rules.min) {
          errors[def.key] = `Must be at least ${rules.min}`;
        } else if (rules?.max !== undefined && rules.max !== null && num > rules.max) {
          errors[def.key] = `Must be at most ${rules.max}`;
        }
        break;
      }
      case "DATE": {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(raw).trim())) {
          errors[def.key] = "Must be a valid YYYY-MM-DD date";
        }
        break;
      }
      case "SINGLE_SELECT": {
        const val = String(raw).trim();
        const activeOpts = new Set((def.options ?? []).filter((o) => o.isActive).map((o) => o.value));
        const isPreservedHistorical =
          mode === "update" && existingValues[def.key] === val;
        if (!activeOpts.has(val) && !isPreservedHistorical) {
          errors[def.key] = `"${val}" is not an active option`;
        }
        break;
      }
      case "MULTI_SELECT": {
        if (!Array.isArray(raw)) {
          errors[def.key] = "Must be a list of options";
          break;
        }
        const activeOpts = new Set((def.options ?? []).filter((o) => o.isActive).map((o) => o.value));
        const prevArr = Array.isArray(existingValues[def.key])
          ? (existingValues[def.key] as unknown[])
          : [];
        for (const item of raw) {
          if (!activeOpts.has(String(item)) && !(mode === "update" && prevArr.includes(item))) {
            errors[def.key] = `"${String(item)}" is not an active option`;
            break;
          }
        }
        break;
      }
      case "BOOLEAN":
        if (typeof raw !== "boolean") {
          errors[def.key] = "Must be Yes or No";
        }
        break;
    }
  }

  return errors;
}

interface CustomSpecificationsSectionProps {
  definitions: readonly MachineAttributeDefinitionDto[];
  values: Record<string, unknown>;
  existingValues?: Record<string, unknown>;
  errors: Record<string, string>;
  canManageDefinitions: boolean;
  onChange: (key: string, nextValue: unknown) => void;
}

export function CustomSpecificationsSection({
  definitions,
  values,
  existingValues = {},
  errors,
  canManageDefinitions,
  onChange,
}: CustomSpecificationsSectionProps) {
  const orderedDefs = [...definitions].sort((a, b) => a.displayOrder - b.displayOrder);
  const visibleDefs = orderedDefs.filter((def) => {
    if (def.isActive) return true;
    // Show inactive definitions only if this machine already stores a historical value
    return !isEmptyVal(existingValues[def.key]) || !isEmptyVal(values[def.key]);
  });

  return (
    <div className="py-5" data-testid="custom-specifications-section">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">6. Custom Specifications</h3>
          <p className="text-xs text-muted-foreground">
            Company-defined CNC attributes validated against your Custom Machine Fields registry.
          </p>
        </div>
        {canManageDefinitions && (
          <Button asChild type="button" variant="outline" size="sm">
            <Link to="/machines/attributes">
              <Settings2 className="mr-1.5 size-3.5" />
              Manage custom fields
            </Link>
          </Button>
        )}
      </div>

      {visibleDefs.length === 0 ? (
        <div className="rounded-md border border-dashed bg-muted/20 px-4 py-4 text-xs text-muted-foreground">
          No active custom machine fields configured for your company yet.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {visibleDefs.map((def) => {
            const val = values[def.key];
            const errorMsg = errors[def.key];
            const isInactive = !def.isActive;
            const labelText = `${def.label}${def.unit ? ` (${def.unit})` : ""}${def.isRequired && def.isActive ? " *" : ""}`;
            const inputId = `custom-attr-${def.key}`;

            return (
              <div key={def.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor={inputId}>{labelText}</Label>
                  {isInactive && (
                    <Badge variant="outline" className="text-[10px] font-normal">
                      Inactive (historical)
                    </Badge>
                  )}
                </div>

                {def.dataType === "BOOLEAN" ? (
                  <div className="flex h-9 items-center justify-between rounded-md border px-3">
                    <span className="text-xs text-muted-foreground">
                      {val === true ? "Yes" : val === false ? "No" : "Not specified"}
                    </span>
                    <div className="flex items-center gap-2">
                      {val !== undefined && val !== null && !def.isRequired && !isInactive && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-1.5 text-[11px]"
                          onClick={() => onChange(def.key, null)}
                        >
                          Clear
                        </Button>
                      )}
                      <Switch
                        id={inputId}
                        aria-label={def.label}
                        disabled={isInactive}
                        checked={val === true}
                        onCheckedChange={(checked) => onChange(def.key, checked)}
                      />
                    </div>
                  </div>
                ) : def.dataType === "SINGLE_SELECT" ? (
                  <Select
                    value={typeof val === "string" && val !== "" ? val : "__EMPTY__"}
                    disabled={isInactive}
                    onValueChange={(next) => onChange(def.key, next === "__EMPTY__" ? "" : next)}
                  >
                    <SelectTrigger id={inputId} aria-label={def.label}>
                      <SelectValue placeholder="Select an option" />
                    </SelectTrigger>
                    <SelectContent>
                      {!def.isRequired && <SelectItem value="__EMPTY__">— None —</SelectItem>}
                      {(def.options ?? [])
                        .filter((opt) => opt.isActive || opt.value === val)
                        .map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                            {!opt.isActive ? " (Inactive option)" : ""}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                ) : def.dataType === "MULTI_SELECT" ? (
                  <div
                    id={inputId}
                    className="flex flex-wrap gap-2 rounded-md border p-2.5"
                    aria-label={def.label}
                  >
                    {(() => {
                      const selected = Array.isArray(val) ? val.map(String) : [];
                      const visibleOpts = (def.options ?? []).filter(
                        (opt) => opt.isActive || selected.includes(opt.value),
                      );
                      return visibleOpts.map((opt) => {
                        const checked = selected.includes(opt.value);
                        return (
                          <label
                            key={opt.value}
                            className="flex cursor-pointer items-center gap-1.5 rounded border px-2 py-1 text-xs"
                          >
                            <Checkbox
                              disabled={isInactive}
                              checked={checked}
                              onCheckedChange={(c) => {
                                const next = c
                                  ? [...selected, opt.value]
                                  : selected.filter((item) => item !== opt.value);
                                onChange(def.key, next);
                              }}
                            />
                            <span>
                              {opt.label}
                              {!opt.isActive ? " (Inactive)" : ""}
                            </span>
                          </label>
                        );
                      });
                    })()}
                  </div>
                ) : (
                  <Input
                    id={inputId}
                    type={
                      def.dataType === "DATE"
                        ? "date"
                        : def.dataType === "NUMBER" || def.dataType === "DECIMAL"
                          ? "number"
                          : "text"
                    }
                    step={
                      def.dataType === "DECIMAL"
                        ? "any"
                        : def.dataType === "NUMBER"
                          ? "1"
                          : undefined
                    }
                    disabled={isInactive}
                    value={val === undefined || val === null ? "" : String(val)}
                    onChange={(e) => onChange(def.key, e.target.value)}
                    placeholder={def.description ?? `Enter ${def.label.toLowerCase()}`}
                  />
                )}

                {def.description && (
                  <p className="text-[11px] text-muted-foreground">{def.description}</p>
                )}
                {errorMsg && <p className="text-[11px] font-medium text-destructive">{errorMsg}</p>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
