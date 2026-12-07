import type { ReactNode } from "react";
import { Lock } from "lucide-react";

import { FormSection } from "@/components/common/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import {
  isQuantityAboveRequired,
  STOCK_FORM_OPTIONS,
  UNSPECIFIED_STOCK_FORM,
  type RevisionFormFieldErrors,
  type RevisionFormValues,
} from "@/components/planning/revision-form-utils";
import { formatUomQuantity, isIntegerUom, subtractUomQuantities } from "@/lib/quantity-precision";
import type { WorkOrderUnitOfMeasure } from "@/types/api";
import type { StockForm } from "@/types/production-plans";

interface PlanRevisionEditorFormProps {
  values: RevisionFormValues;
  onChange: (next: RevisionFormValues) => void;
  fieldErrors: RevisionFormFieldErrors;
  requiredQuantity: string;
  committedBatchQuantity?: string | null | undefined;
  unitOfMeasure: WorkOrderUnitOfMeasure;
  readOnly: boolean;
  readOnlyBanner?: string | null | undefined;
  showChangeReason?: boolean | undefined;
  requireChangeReason?: boolean | undefined;
  onSubmit: (event: React.FormEvent) => void;
  footerActions: ReactNode;
  formId?: string | undefined;
}

export function PlanRevisionEditorForm({
  values,
  onChange,
  fieldErrors,
  requiredQuantity,
  committedBatchQuantity,
  unitOfMeasure,
  readOnly,
  readOnlyBanner,
  showChangeReason = false,
  requireChangeReason = false,
  onSubmit,
  footerActions,
  formId = "plan-revision-editor-form",
}: PlanRevisionEditorFormProps) {
  const requiredFormatted = formatUomQuantity(requiredQuantity, unitOfMeasure) ?? requiredQuantity;
  const committedFormatted = committedBatchQuantity
    ? formatUomQuantity(committedBatchQuantity, unitOfMeasure)
    : null;
  const aboveRequired = isQuantityAboveRequired(values.plannedQuantity, requiredQuantity);
  const deltaAboveRequired = aboveRequired
    ? subtractUomQuantities(values.plannedQuantity, requiredQuantity, unitOfMeasure, {
        clampZero: true,
      })
    : null;

  const setField = <K extends keyof RevisionFormValues>(field: K, value: RevisionFormValues[K]) => {
    onChange({ ...values, [field]: value });
  };

  return (
    <form id={formId} onSubmit={onSubmit} className="px-4 py-2">
      {readOnly && readOnlyBanner && (
        <Alert className="my-3 bg-muted/40">
          <Lock className="size-4" />
          <AlertDescription className="text-xs">{readOnlyBanner}</AlertDescription>
        </Alert>
      )}

      <FormSection
        title="Planned Quantity & Allowance"
        description="Defaults to the Work Order Part required quantity. Increases for setup allowance or scrap require a documented reason and cannot fall below required or committed quantities."
      >
        <div className="space-y-1.5">
          <Label htmlFor="rev-planned-qty">
            Planned Quantity ({unitOfMeasure}) *
          </Label>
          <Input
            id="rev-planned-qty"
            name="plannedQuantity"
            type="text"
            inputMode={isIntegerUom(unitOfMeasure) ? "numeric" : "decimal"}
            value={values.plannedQuantity}
            disabled={readOnly}
            onChange={(e) => setField("plannedQuantity", e.target.value)}
            aria-invalid={Boolean(fieldErrors.plannedQuantity)}
          />
          <p className="text-[11px] text-muted-foreground">
            Required: <span className="tabular font-medium">{requiredFormatted} {unitOfMeasure}</span>
            {committedFormatted !== null && (
              <>
                {" "}· Committed batches:{" "}
                <span className="tabular font-medium">{committedFormatted} {unitOfMeasure}</span>
              </>
            )}
            {" "}·{" "}
            {isIntegerUom(unitOfMeasure) ? "Whole integers only" : "Up to 3 decimal places"}
          </p>
          {fieldErrors.plannedQuantity && (
            <p className="text-xs font-medium text-destructive">{fieldErrors.plannedQuantity}</p>
          )}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="rev-qty-increase-reason">
            Quantity Increase Reason {aboveRequired ? "*" : "(optional)"}
          </Label>
          <Textarea
            id="rev-qty-increase-reason"
            name="quantityIncreaseReason"
            rows={2}
            disabled={readOnly}
            placeholder={
              aboveRequired
                ? "Document setup pieces, first-article allowance, or expected scrap buffer…"
                : "Required only if planned quantity exceeds required quantity"
            }
            value={values.quantityIncreaseReason}
            onChange={(e) => setField("quantityIncreaseReason", e.target.value)}
            aria-invalid={Boolean(fieldErrors.quantityIncreaseReason)}
          />
          {aboveRequired && deltaAboveRequired && (
            <p className="text-[11px] font-medium text-primary">
              Additional allowance above Work Order requirement: +{deltaAboveRequired} {unitOfMeasure}
            </p>
          )}
          {fieldErrors.quantityIncreaseReason && (
            <p className="text-xs font-medium text-destructive">
              {fieldErrors.quantityIncreaseReason}
            </p>
          )}
        </div>
      </FormSection>

      <FormSection
        title="Raw Stock / Billet Specifications"
        description="Record incoming raw material form, dimensions (mm), and weight (kg) used for machining envelopes."
      >
        <div className="space-y-1.5">
          <Label htmlFor="rev-stock-form">Stock Form</Label>
          <Select
            value={values.stockForm || UNSPECIFIED_STOCK_FORM}
            disabled={readOnly}
            onValueChange={(value) =>
              setField("stockForm", value === UNSPECIFIED_STOCK_FORM ? "" : (value as StockForm))
            }
          >
            <SelectTrigger id="rev-stock-form" aria-label="Stock Form">
              <SelectValue placeholder="Select stock form" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={UNSPECIFIED_STOCK_FORM}>Unspecified</SelectItem>
              {STOCK_FORM_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="rev-stock-weight">Stock Weight (kg)</Label>
          <Input
            id="rev-stock-weight"
            name="stockWeightKg"
            type="text"
            inputMode="decimal"
            placeholder="e.g. 14.250"
            value={values.stockWeightKg}
            disabled={readOnly}
            onChange={(e) => setField("stockWeightKg", e.target.value)}
            aria-invalid={Boolean(fieldErrors.stockWeightKg)}
          />
          {fieldErrors.stockWeightKg && (
            <p className="text-xs font-medium text-destructive">{fieldErrors.stockWeightKg}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="rev-stock-length">Stock Length (mm)</Label>
          <Input
            id="rev-stock-length"
            name="stockLengthMm"
            type="text"
            inputMode="decimal"
            placeholder="e.g. 220.00"
            value={values.stockLengthMm}
            disabled={readOnly}
            onChange={(e) => setField("stockLengthMm", e.target.value)}
            aria-invalid={Boolean(fieldErrors.stockLengthMm)}
          />
          {fieldErrors.stockLengthMm && (
            <p className="text-xs font-medium text-destructive">{fieldErrors.stockLengthMm}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="rev-stock-width">Stock Width (mm)</Label>
          <Input
            id="rev-stock-width"
            name="stockWidthMm"
            type="text"
            inputMode="decimal"
            placeholder="e.g. 160.00"
            value={values.stockWidthMm}
            disabled={readOnly}
            onChange={(e) => setField("stockWidthMm", e.target.value)}
            aria-invalid={Boolean(fieldErrors.stockWidthMm)}
          />
          {fieldErrors.stockWidthMm && (
            <p className="text-xs font-medium text-destructive">{fieldErrors.stockWidthMm}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="rev-stock-height">Stock Height / Dia (mm)</Label>
          <Input
            id="rev-stock-height"
            name="stockHeightMm"
            type="text"
            inputMode="decimal"
            placeholder="e.g. 95.00"
            value={values.stockHeightMm}
            disabled={readOnly}
            onChange={(e) => setField("stockHeightMm", e.target.value)}
            aria-invalid={Boolean(fieldErrors.stockHeightMm)}
          />
          {fieldErrors.stockHeightMm && (
            <p className="text-xs font-medium text-destructive">{fieldErrors.stockHeightMm}</p>
          )}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="rev-stock-notes">Stock Notes</Label>
          <Textarea
            id="rev-stock-notes"
            name="stockNotes"
            rows={2}
            disabled={readOnly}
            placeholder="Saw cut tolerance, heat-treat condition, mill certificate reference, or clamping allowance…"
            value={values.stockNotes}
            onChange={(e) => setField("stockNotes", e.target.value)}
            aria-invalid={Boolean(fieldErrors.stockNotes)}
          />
          {fieldErrors.stockNotes && (
            <p className="text-xs font-medium text-destructive">{fieldErrors.stockNotes}</p>
          )}
        </div>
      </FormSection>

      <FormSection
        title="Revision Documentation"
        description="Engineering notes carried on this revision for review and traceability."
      >
        {showChangeReason && (
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="rev-change-reason">
              Revision Change Reason {requireChangeReason ? "*" : "(optional)"}
            </Label>
            <Textarea
              id="rev-change-reason"
              name="changeReason"
              rows={2}
              disabled={readOnly}
              placeholder="Describe what changed compared to the previous released revision…"
              value={values.changeReason}
              onChange={(e) => setField("changeReason", e.target.value)}
              aria-invalid={Boolean(fieldErrors.changeReason)}
            />
            {fieldErrors.changeReason && (
              <p className="text-xs font-medium text-destructive">{fieldErrors.changeReason}</p>
            )}
          </div>
        )}

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="rev-notes">Engineering &amp; Planning Notes</Label>
          <Textarea
            id="rev-notes"
            name="notes"
            rows={2}
            disabled={readOnly}
            placeholder="General fixture strategy, datum notes, or handoff instructions…"
            value={values.notes}
            onChange={(e) => setField("notes", e.target.value)}
            aria-invalid={Boolean(fieldErrors.notes)}
          />
          {fieldErrors.notes && (
            <p className="text-xs font-medium text-destructive">{fieldErrors.notes}</p>
          )}
        </div>
      </FormSection>

      <div className="flex flex-wrap items-center justify-end gap-2 py-4">{footerActions}</div>
    </form>
  );
}
