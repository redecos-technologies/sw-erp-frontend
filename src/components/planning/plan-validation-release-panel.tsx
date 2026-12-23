import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Info,
  Rocket,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Section } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  normalizeProductionPlanApiError,
  productionPlanKeys,
  usePlanValidationStateQuery,
  useReleasePlanRevisionMutation,
  useValidatePlanRevisionMutation,
  type CachedPlanValidationState,
} from "@/hooks/use-production-plan-queries";
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import { formatUomQuantity } from "@/lib/quantity-precision";
import { cn } from "@/lib/utils";
import type {
  PlanRevisionDetailDto,
  PlanValidationIssue,
  ProductionPlanDetailDto,
  ReleasePlanRevisionRequest,
} from "@/types/production-plans";

export function RevisionReadinessAndReleasePanel({
  plan,
  revision,
  canWritePlans,
  onNavigateToRevisionEditor,
  onNavigateToOperationsSection,
  onNavigateToOperation,
  onNavigateToToolRequirement,
}: {
  plan: ProductionPlanDetailDto;
  revision: PlanRevisionDetailDto;
  canWritePlans: boolean;
  onNavigateToRevisionEditor: () => void;
  onNavigateToOperationsSection: () => void;
  onNavigateToOperation: (operationId: string) => void;
  onNavigateToToolRequirement: (operationId: string, toolRequirementId?: string) => void;
}) {
  const queryClient = useQueryClient();
  const { formatTimestampWithTimezone } = useDateTimeFormatter();
  const validationStateQuery = usePlanValidationStateQuery(plan.id, revision.id);
  const validateMutation = useValidatePlanRevisionMutation();
  const releaseMutation = useReleasePlanRevisionMutation();

  const [releaseDialogOpen, setReleaseDialogOpen] = useState(false);

  const validationState = validationStateQuery.data ?? null;
  const part = plan.workOrderPart;
  const uom = part.unitOfMeasure;

  const isDraft = revision.status === "DRAFT" && plan.status !== "CANCELLED";
  const isEditable = canWritePlans && isDraft;

  const ops = revision.operations ?? [];
  const assignedMachinesCount = ops.filter((op) => Boolean(op.assignedMachineId)).length;
  const unassignedMachinesCount = ops.length - assignedMachinesCount;
  const totalToolReqs = ops.reduce((sum, op) => sum + (op.toolRequirements?.length ?? 0), 0);
  const mandatoryToolReqs = ops.reduce(
    (sum, op) => sum + (op.toolRequirements?.filter((r) => r.isRequired).length ?? 0),
    0,
  );
  const zeroMatchReqs = ops.reduce(
    (sum, op) =>
      sum +
      (op.toolRequirements?.filter((r) => r.isRequired && r.availableMatchingToolsCount === 0)
        .length ?? 0),
    0,
  );

  const plannedFormatted = formatUomQuantity(revision.plannedQuantity, uom) ?? revision.plannedQuantity;
  const requiredFormatted = formatUomQuantity(part.requiredQuantity, uom) ?? part.requiredQuantity;
  const committedFormatted =
    formatUomQuantity(plan.committedBatchQuantity, uom) ?? plan.committedBatchQuantity;
  const remainingFormatted = formatUomQuantity(plan.remainingUncommittedQuantity, uom);

  const hasFreshResult = Boolean(validationState && !validationState.isStale);
  const isFreshValid = Boolean(hasFreshResult && validationState?.result.valid);
  const canOpenRelease = isEditable && isFreshValid && !validateMutation.isPending;

  const getValidationBadge = (): {
    label: string;
    toneClass: string;
  } => {
    if (revision.status === "RELEASED") {
      return {
        label: "Released",
        toneClass: "border-primary/40 bg-primary/10 text-primary",
      };
    }
    if (!isDraft) {
      return {
        label: revision.status,
        toneClass: "border-border bg-muted text-muted-foreground",
      };
    }
    if (!validationState) {
      return {
        label: "Not Validated",
        toneClass: "border-border bg-muted text-muted-foreground",
      };
    }
    if (validationState.isStale) {
      return {
        label: "Validation Required",
        toneClass: "border-warning/50 bg-warning/10 text-warning",
      };
    }
    if (!validationState.result.valid) {
      return {
        label: "Blocking Issues",
        toneClass: "border-destructive/50 bg-destructive/10 text-destructive",
      };
    }
    if (validationState.result.warnings.length > 0) {
      return {
        label: "Warnings",
        toneClass: "border-warning/50 bg-warning/10 text-warning",
      };
    }
    return {
      label: "Ready for Release",
      toneClass: "border-success/50 bg-success/10 text-success",
    };
  };

  const badge = getValidationBadge();
  const validateError = validateMutation.isError
    ? normalizeProductionPlanApiError(validateMutation.error)
    : null;

  async function handleRunValidation() {
    if (!isEditable || validateMutation.isPending) return;
    try {
      const res = await validateMutation.mutateAsync({ planId: plan.id, revId: revision.id });
      if (res.valid && res.warnings.length === 0) {
        toast.success(`Revision v${res.revisionNumber} passed validation — Ready for Release`);
      } else if (res.valid) {
        toast.warning(
          `Revision v${res.revisionNumber} passed with ${res.warnings.length} warning(s)`,
        );
      } else {
        toast.error(
          `Validation found ${res.errors.length} blocking ${res.errors.length === 1 ? "issue" : "issues"}`,
        );
      }
    } catch (err) {
      const normalized = normalizeProductionPlanApiError(err);
      toast.error(normalized.message);
    }
  }

  function renderIssueNavAction(issue: PlanValidationIssue) {
    if (issue.scope === "TOOL" && issue.operationId) {
      return (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-6 shrink-0 px-2 text-[11px]"
          onClick={() => onNavigateToToolRequirement(issue.operationId!, issue.toolRequirementId)}
        >
          Go to Tool Req
          <ArrowRight className="ml-1 size-3" />
        </Button>
      );
    }
    if ((issue.scope === "OPERATION" || issue.scope === "MACHINE") && issue.operationId) {
      return (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-6 shrink-0 px-2 text-[11px]"
          onClick={() => onNavigateToOperation(issue.operationId!)}
        >
          Go to {issue.operationNumber ?? "Operation"}
          <ArrowRight className="ml-1 size-3" />
        </Button>
      );
    }
    if (issue.scope === "REVISION") {
      return (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-6 shrink-0 px-2 text-[11px]"
          onClick={() =>
            issue.code === "NO_OPERATIONS"
              ? onNavigateToOperationsSection()
              : onNavigateToRevisionEditor()
          }
        >
          {issue.code === "NO_OPERATIONS" ? "Go to Operations" : "Go to Revision Specs"}
          <ArrowRight className="ml-1 size-3" />
        </Button>
      );
    }
    return null;
  }

  return (
    <Section
      title={`Revision Readiness & Release · Rev v${revision.revisionNumber}`}
      description="Backend pre-release validation and immutable release control. Releasing authorizes batching separately."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className={cn("text-[11px] font-semibold", badge.toneClass)}>
            {badge.label}
          </Badge>

          {isEditable && (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={validateMutation.isPending || releaseMutation.isPending}
                onClick={() => void handleRunValidation()}
              >
                <ClipboardCheck className="mr-1.5 size-4" />
                {validateMutation.isPending
                  ? "Validating…"
                  : validationState?.isStale
                    ? "Re-run Validation"
                    : "Run Validation"}
              </Button>

              <Button
                type="button"
                size="sm"
                disabled={!canOpenRelease || releaseMutation.isPending}
                title={
                  canOpenRelease
                    ? `Release Revision v${revision.revisionNumber}`
                    : "Run backend validation with zero blocking issues before releasing"
                }
                onClick={() => setReleaseDialogOpen(true)}
              >
                <Rocket className="mr-1.5 size-4" />
                Release Revision
              </Button>
            </>
          )}
        </div>
      }
    >
      <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-md border bg-muted/20 p-3">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Revision Status
          </div>
          <div className="mt-1 flex items-center gap-2">
            <span className="font-mono text-sm font-semibold">Rev v{revision.revisionNumber}</span>
            <StatusBadge status={revision.status} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {revision.releasedAt
              ? `Released ${formatTimestampWithTimezone(revision.releasedAt)}`
              : "Pre-release engineering draft"}
          </p>
        </div>

        <div className="rounded-md border bg-muted/20 p-3">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Quantity Coverage ({uom})
          </div>
          <div className="tabular mt-1 text-sm font-semibold">
            Plan: {plannedFormatted} {uom}
          </div>
          <p className="tabular mt-1 text-xs text-muted-foreground">
            Req: {requiredFormatted} · Committed: {committedFormatted}
            {remainingFormatted !== null ? ` · Rem: ${remainingFormatted}` : ""}
          </p>
        </div>

        <div className="rounded-md border bg-muted/20 p-3">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Operations &amp; Machines
          </div>
          <div className="tabular mt-1 text-sm font-semibold">
            {ops.length} {ops.length === 1 ? "Operation" : "Operations"}
          </div>
          <p className="tabular mt-1 text-xs text-muted-foreground">
            {assignedMachinesCount} assigned · {unassignedMachinesCount} unassigned
          </p>
        </div>

        <div className="rounded-md border bg-muted/20 p-3">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Tool Requirements
          </div>
          <div className="tabular mt-1 text-sm font-semibold">
            {totalToolReqs} {totalToolReqs === 1 ? "Requirement" : "Requirements"}
          </div>
          <p className="tabular mt-1 text-xs text-muted-foreground">
            {mandatoryToolReqs} mandatory
            {zeroMatchReqs > 0 ? ` · ${zeroMatchReqs} with 0 crib match` : ""}
          </p>
        </div>
      </div>

      {/* Validation State & Issue Feedback */}
      <div className="space-y-3 border-t px-4 py-3">
        {validateError && (
          <Alert variant="destructive">
            <AlertTriangle className="size-4" />
            <AlertTitle className="text-xs font-semibold">
              Could not complete revision validation
            </AlertTitle>
            <AlertDescription className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>{validateError.message}</span>
              {isEditable && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleRunValidation()}
                >
                  Retry Validation
                </Button>
              )}
            </AlertDescription>
          </Alert>
        )}

        {revision.status === "RELEASED" ? (
          <Alert className="border-primary/40 bg-primary/5">
            <ShieldCheck className="size-4 text-primary" />
            <AlertTitle className="text-xs font-semibold">
              Revision v{revision.revisionNumber} is Released
            </AlertTitle>
            <AlertDescription className="text-xs text-muted-foreground">
              Released {revision.releasedAt ? formatTimestampWithTimezone(revision.releasedAt) : ""}.
              This revision is immutable; production batch creation and Shop Floor execution occur in
              separate phases.
            </AlertDescription>
          </Alert>
        ) : !isDraft ? (
          <Alert className="bg-muted/30">
            <Info className="size-4" />
            <AlertDescription className="text-xs text-muted-foreground">
              Revision v{revision.revisionNumber} is {revision.status} and cannot be validated or
              released.
            </AlertDescription>
          </Alert>
        ) : !validationState ? (
          <Alert className="bg-muted/30">
            <Info className="size-4" />
            <AlertTitle className="text-xs font-semibold">Not Validated</AlertTitle>
            <AlertDescription className="text-xs text-muted-foreground">
              {canWritePlans
                ? "Run backend validation to check release preconditions across quantity rules, operations, assigned machines, and tool references."
                : "Read-only oversight view. A Programmer / Planner must validate and release DRAFT revisions."}
            </AlertDescription>
          </Alert>
        ) : validationState.isStale ? (
          <Alert className="border-warning/50 bg-warning/5">
            <AlertTriangle className="size-4 text-warning" />
            <AlertTitle className="text-xs font-semibold text-warning">
              Validation Required — Draft Modified
            </AlertTitle>
            <AlertDescription className="text-xs text-muted-foreground">
              Changes were saved to Revision v{revision.revisionNumber} after the last validation
              check. Re-run validation before releasing this revision.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-2.5">
            {validationState.result.valid ? (
              <Alert className="border-success/50 bg-success/5">
                <CheckCircle2 className="size-4 text-success" />
                <AlertTitle className="text-xs font-semibold text-success">
                  Ready for Release
                  {validationState.result.warnings.length > 0
                    ? ` (with ${validationState.result.warnings.length} non-blocking warning${validationState.result.warnings.length === 1 ? "" : "s"})`
                    : ""}
                </AlertTitle>
                <AlertDescription className="text-xs text-muted-foreground">
                  Backend validation passed for Revision v{validationState.result.revisionNumber} with
                  zero blocking errors. Click <strong>Release Revision</strong> to freeze and release
                  this plan revision.
                </AlertDescription>
              </Alert>
            ) : (
              <Alert variant="destructive">
                <XCircle className="size-4" />
                <AlertTitle className="text-xs font-semibold">
                  Blocking Issues ({validationState.result.errors.length}) — Release Blocked
                </AlertTitle>
                <AlertDescription className="text-xs">
                  This revision cannot be released until all blocking errors below are resolved and
                  validation is re-run.
                </AlertDescription>
              </Alert>
            )}

            {validationState.result.errors.length > 0 && (
              <div className="space-y-1.5 rounded-md border border-destructive/40 bg-destructive/5 p-3">
                <div className="text-xs font-semibold text-destructive">
                  Blocking Errors ({validationState.result.errors.length})
                </div>
                <ul className="space-y-1.5">
                  {validationState.result.errors.map((issue, idx) => (
                    <li
                      key={`${issue.code}-${issue.operationId ?? ""}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-destructive/20 bg-background px-2.5 py-2 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" className="font-mono text-[10px] text-destructive">
                            {issue.code}
                          </Badge>
                          <span className="text-[11px] font-medium text-muted-foreground">
                            Scope: {issue.scope}
                          </span>
                        </div>
                        <p className="text-foreground">{issue.message}</p>
                      </div>
                      {renderIssueNavAction(issue)}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {validationState.result.warnings.length > 0 && (
              <div className="space-y-1.5 rounded-md border border-warning/40 bg-warning/5 p-3">
                <div className="text-xs font-semibold text-warning">
                  Non-Blocking Warnings ({validationState.result.warnings.length})
                </div>
                <ul className="space-y-1.5">
                  {validationState.result.warnings.map((issue, idx) => (
                    <li
                      key={`${issue.code}-${issue.operationId ?? ""}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-warning/25 bg-background px-2.5 py-2 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" className="font-mono text-[10px] text-warning">
                            {issue.code}
                          </Badge>
                          <span className="text-[11px] font-medium text-muted-foreground">
                            Scope: {issue.scope}
                          </span>
                        </div>
                        <p className="text-foreground">{issue.message}</p>
                      </div>
                      {renderIssueNavAction(issue)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      <ReleasePlanRevisionDialog
        open={releaseDialogOpen}
        onOpenChange={setReleaseDialogOpen}
        planNumber={plan.planNumber}
        partNumber={part.partNumber}
        revision={revision}
        plannedFormatted={`${plannedFormatted} ${uom}`}
        activeReleasedRevisionNumber={plan.activeReleasedRevision?.revisionNumber ?? null}
        warnings={hasFreshResult ? (validationState?.result.warnings ?? []) : []}
        isPending={releaseMutation.isPending}
        onConfirm={async (body) => {
          try {
            const releasedPlan = await releaseMutation.mutateAsync({
              planId: plan.id,
              revId: revision.id,
              body,
            });
            toast.success(
              `${releasedPlan.planNumber} Revision v${revision.revisionNumber} released`,
            );
          } catch (err) {
            const normalized = normalizeProductionPlanApiError(err);
            if (normalized.validationErrors.length > 0) {
              queryClient.setQueryData<CachedPlanValidationState>(
                productionPlanKeys.validation(plan.id, revision.id),
                {
                  result: {
                    valid: false,
                    planId: plan.id,
                    revisionId: revision.id,
                    revisionNumber: revision.revisionNumber,
                    errors: normalized.validationErrors,
                    warnings: normalized.validationWarnings,
                  },
                  isStale: false,
                },
              );
            }
            throw err;
          }
        }}
      />
    </Section>
  );
}

export function ReleasePlanRevisionDialog({
  open,
  onOpenChange,
  planNumber,
  partNumber,
  revision,
  plannedFormatted,
  activeReleasedRevisionNumber,
  warnings,
  isPending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  planNumber: string;
  partNumber: string;
  revision: PlanRevisionDetailDto;
  plannedFormatted: string;
  activeReleasedRevisionNumber: number | null;
  warnings: PlanValidationIssue[];
  isPending: boolean;
  onConfirm: (body: ReleasePlanRevisionRequest) => Promise<void>;
}) {
  const [notes, setNotes] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [blockingErrors, setBlockingErrors] = useState<PlanValidationIssue[]>([]);

  useEffect(() => {
    if (!open) return;
    setNotes("");
    setErrorMsg(null);
    setBlockingErrors([]);
  }, [open]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (isPending) return;

    setErrorMsg(null);
    setBlockingErrors([]);

    try {
      const trimmed = notes.trim();
      await onConfirm(trimmed ? { notes: trimmed } : {});
      onOpenChange(false);
    } catch (err) {
      const normalized = normalizeProductionPlanApiError(err);
      setErrorMsg(normalized.message);
      setBlockingErrors(normalized.validationErrors);
      toast.error(normalized.message);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Release {planNumber} · Revision v{revision.revisionNumber}
          </DialogTitle>
          <DialogDescription>
            Confirm releasing Part <span className="font-mono">{partNumber}</span> with Planned Qty{" "}
            <strong className="tabular">{plannedFormatted}</strong> and {revision.operationCount}{" "}
            {revision.operationCount === 1 ? "operation" : "operations"}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <Alert className="bg-muted/30">
            <Info className="size-4" />
            <AlertDescription className="text-xs text-muted-foreground">
              <ul className="list-disc space-y-1 pl-4">
                <li>Revision v{revision.revisionNumber} and its operations become permanently immutable.</li>
                {activeReleasedRevisionNumber !== null &&
                  activeReleasedRevisionNumber !== revision.revisionNumber && (
                    <li>
                      Prior released Revision v{activeReleasedRevisionNumber} will transition to{" "}
                      <strong>SUPERSEDED</strong> while preserving its existing batches.
                    </li>
                  )}
                <li>
                  Releasing does <strong>not</strong> create production batches or allocate physical
                  tools automatically.
                </li>
              </ul>
            </AlertDescription>
          </Alert>

          {warnings.length > 0 && (
            <Alert className="border-warning/40 bg-warning/5">
              <AlertTriangle className="size-4 text-warning" />
              <AlertTitle className="text-xs font-semibold text-warning">
                Non-Blocking Warnings ({warnings.length})
              </AlertTitle>
              <AlertDescription className="text-xs">
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {warnings.map((w, idx) => (
                    <li key={`${w.code}-${idx}`}>{w.message}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}

          {errorMsg && (
            <Alert variant="destructive">
              <XCircle className="size-4" />
              <AlertTitle className="text-xs font-semibold">Release Blocked</AlertTitle>
              <AlertDescription className="text-xs">
                <p>{errorMsg}</p>
                {blockingErrors.length > 0 && (
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                    {blockingErrors.map((e, idx) => (
                      <li key={`${e.code}-${idx}`}>{e.message}</li>
                    ))}
                  </ul>
                )}
              </AlertDescription>
            </Alert>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="release-rev-notes">Release Audit Remarks (optional)</Label>
            <Textarea
              id="release-rev-notes"
              rows={2}
              placeholder="Optional engineering sign-off remarks for audit history…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              <Rocket className="mr-1.5 size-4" />
              {isPending ? "Releasing…" : `Confirm Release Rev v${revision.revisionNumber}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
