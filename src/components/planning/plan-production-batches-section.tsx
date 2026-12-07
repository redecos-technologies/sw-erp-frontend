import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Info,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import {
  evaluateBatchSplitRows,
  normalizeBatchQuantityForSubmit,
  type BatchSplitRowDraft,
} from "@/components/planning/batch-split-utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useErp } from "@/context/erp-context";
import {
  canCreateProductionBatches,
  canReadProductionBatches,
  normalizeProductionPlanApiError,
  useCreateProductionBatchMutation,
  usePlanBatchesQuery,
} from "@/hooks/use-production-plan-queries";
import { formatUomQuantity, isIntegerUom, parseScaledQuantity } from "@/lib/quantity-precision";
import { cn } from "@/lib/utils";
import type {
  PlanRevisionDetailDto,
  ProductionBatchDto,
  ProductionPlanDetailDto,
} from "@/types/production-plans";

let nextRowSeed = 1;
function createEmptySplitRow(initialQty = ""): BatchSplitRowDraft {
  nextRowSeed += 1;
  return {
    key: `split-row-${nextRowSeed}`,
    batchQuantity: initialQty,
    notes: "",
  };
}

function formatBatchTimestamp(value: string): string {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString();
}

export function PlanProductionBatchesSection({
  plan,
  selectedRevision,
  canWritePlans,
  onSelectRevision,
}: {
  plan: ProductionPlanDetailDto;
  selectedRevision: PlanRevisionDetailDto | null;
  canWritePlans: boolean;
  onSelectRevision: (revId: string) => void;
}) {
  const { role, authUser } = useErp();
  const canReadBatches = canReadProductionBatches(role, authUser?.permissions);
  const canCreateInitialBatches =
    canWritePlans && canCreateProductionBatches(role, authUser?.permissions);

  const batchesQuery = usePlanBatchesQuery(plan.id, { enabled: canReadBatches });
  const createBatchMutation = useCreateProductionBatchMutation();

  const [splitRows, setSplitRows] = useState<BatchSplitRowDraft[]>(() => [createEmptySplitRow()]);
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  const [isSubmittingSplit, setIsSubmittingSplit] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [recentlyCreated, setRecentlyCreated] = useState<ProductionBatchDto[]>([]);

  const part = plan.workOrderPart;
  const uom = batchesQuery.data?.unitOfMeasure ?? part.unitOfMeasure;

  const activeReleasedRevId =
    batchesQuery.data?.activeReleasedRevisionId ?? plan.activeReleasedRevisionId;
  const activeReleasedRevision = plan.activeReleasedRevision;

  const plannedQtyRaw =
    batchesQuery.data?.plannedQuantity ??
    activeReleasedRevision?.plannedQuantity ??
    selectedRevision?.plannedQuantity ??
    null;
  const committedQtyRaw = batchesQuery.data?.committedBatchQuantity ?? plan.committedBatchQuantity;
  const remainingQtyRaw =
    batchesQuery.data?.remainingUncommittedQuantity ?? plan.remainingUncommittedQuantity;

  const batches = useMemo(
    () => batchesQuery.data?.items ?? plan.batches ?? [],
    [batchesQuery.data?.items, plan.batches],
  );

  const requiredFormatted =
    formatUomQuantity(part.requiredQuantity, uom) ?? part.requiredQuantity;
  const plannedFormatted = formatUomQuantity(plannedQtyRaw, uom);
  const committedFormatted = formatUomQuantity(committedQtyRaw, uom) ?? committedQtyRaw;
  const remainingFormatted = formatUomQuantity(remainingQtyRaw, uom);

  const remainingScaled = remainingQtyRaw !== null ? parseScaledQuantity(remainingQtyRaw) : null;
  const hasRemainingQty = remainingScaled !== null && remainingScaled > 0n;

  const isViewingActiveReleasedRevision =
    Boolean(selectedRevision) &&
    selectedRevision?.status === "RELEASED" &&
    selectedRevision.id === activeReleasedRevId &&
    plan.status !== "CANCELLED";

  const canShowSplitForm = canCreateInitialBatches && isViewingActiveReleasedRevision;

  const splitEval = useMemo(
    () =>
      evaluateBatchSplitRows({
        rows: splitRows,
        remainingUncommittedQuantity: remainingQtyRaw,
        unitOfMeasure: uom,
      }),
    [splitRows, remainingQtyRaw, uom],
  );

  const addSplitRow = () => {
    setSplitRows((prev) => [...prev, createEmptySplitRow()]);
    setSubmitError(null);
  };

  const removeSplitRow = (key: string) => {
    setSplitRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev));
    setSubmitError(null);
  };

  const updateSplitRow = (key: string, patch: Partial<BatchSplitRowDraft>) => {
    setSplitRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    setSubmitError(null);
  };

  async function handleSubmitSplit(event: React.FormEvent) {
    event.preventDefault();
    if (!canShowSplitForm || isSubmittingSplit) return;

    setShowValidationErrors(true);
    setSubmitError(null);

    if (!splitEval.canSubmit) {
      if (splitEval.exceedsRemaining) {
        setSubmitError(
          `Split total (${splitEval.totalFormatted} ${uom}) exceeds remaining uncommitted quantity (${remainingFormatted ?? "0"} ${uom}).`,
        );
      } else {
        setSubmitError("Fix the highlighted batch quantity fields before creating batches.");
      }
      return;
    }

    setIsSubmittingSplit(true);
    const createdNow: ProductionBatchDto[] = [];
    const remainingQueue = [...splitRows];

    try {
      while (remainingQueue.length > 0) {
        const current = remainingQueue[0]!;
        const qtyStr = normalizeBatchQuantityForSubmit(current.batchQuantity, uom);
        const notesTrimmed = current.notes.trim();

        const res = await createBatchMutation.mutateAsync({
          planId: plan.id,
          body: {
            batchQuantity: qtyStr,
            notes: notesTrimmed === "" ? null : notesTrimmed,
          },
        });
        createdNow.push(res.batch);
        remainingQueue.shift();
      }

      setRecentlyCreated(createdNow);
      setSplitRows([createEmptySplitRow()]);
      setShowValidationErrors(false);
      toast.success(
        createdNow.length === 1
          ? `Created batch ${createdNow[0]!.batchNumber} (${createdNow[0]!.batchQuantity} ${uom})`
          : `Created ${createdNow.length} production batches (${createdNow.map((b) => b.batchNumber).join(", ")})`,
      );
    } catch (err) {
      const normalized = normalizeProductionPlanApiError(err);
      if (createdNow.length > 0) {
        setRecentlyCreated(createdNow);
      }
      setSplitRows(remainingQueue.length > 0 ? remainingQueue : [createEmptySplitRow()]);
      setSubmitError(normalized.message);
      toast.error(normalized.message);
      void batchesQuery.refetch();
    } finally {
      setIsSubmittingSplit(false);
    }
  }

  return (
    <Section
      title="Production Batches & Initial Split"
      description={`${part.workOrderNumber} · ${part.partNumber} (Pos #${part.positionNumber}) · Batches pin permanently to their active released revision at creation.`}
      actions={
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="tabular text-[11px]">
            {batches.length} {batches.length === 1 ? "Batch" : "Batches"}
          </Badge>
          {canReadBatches && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              disabled={batchesQuery.isFetching}
              onClick={() => void batchesQuery.refetch()}
            >
              <RefreshCw
                className={cn("mr-1 size-3", batchesQuery.isFetching && "animate-spin")}
              />
              Refresh
            </Button>
          )}
        </div>
      }
    >
      {/* Quantity & Pinning Summary Strip */}
      <div className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-md border bg-muted/20 p-3">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Work Order Part
          </div>
          <div className="mt-1 font-mono text-xs font-semibold">{part.workOrderNumber}</div>
          <div className="text-[11px] text-muted-foreground">
            {part.partNumber} · Pos #{part.positionNumber}
          </div>
        </div>

        <div className="rounded-md border bg-muted/20 p-3">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Target Release Revision
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            {activeReleasedRevision ? (
              <>
                <span className="font-mono text-sm font-semibold">
                  Rev v{activeReleasedRevision.revisionNumber}
                </span>
                <StatusBadge status="RELEASED" />
              </>
            ) : (
              <span className="text-xs text-muted-foreground">No active release</span>
            )}
          </div>
        </div>

        <div className="rounded-md border bg-muted/20 p-3">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Required vs Planned
          </div>
          <div className="tabular mt-1 text-sm font-semibold">
            {plannedFormatted ? `${plannedFormatted} ${uom}` : "—"}
          </div>
          <div className="tabular text-[11px] text-muted-foreground">
            WO Required: {requiredFormatted} {uom}
          </div>
        </div>

        <div className="rounded-md border bg-muted/20 p-3">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Committed Batches
          </div>
          <div className="tabular mt-1 text-sm font-semibold">
            {committedFormatted} {uom}
          </div>
          <div className="text-[11px] text-muted-foreground">
            Pinned across released revisions
          </div>
        </div>

        <div className="rounded-md border bg-muted/20 p-3">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Remaining Uncommitted
          </div>
          <div className="tabular mt-1 text-sm font-semibold">
            {remainingFormatted !== null ? `${remainingFormatted} ${uom}` : "—"}
          </div>
          <div className="text-[11px] text-muted-foreground">
            {hasRemainingQty ? "Available to batch" : "Fully allocated / unreleased"}
          </div>
        </div>
      </div>

      {/* Batch Creation Controls or Contextual Lock Explanations */}
      <div className="border-b px-4 py-3">
        {!canReadBatches ? (
          <Alert className="bg-muted/30">
            <Lock className="size-4" />
            <AlertDescription className="text-xs text-muted-foreground">
              You do not have permission (`production_batch:read`) to view production batches.
            </AlertDescription>
          </Alert>
        ) : !isViewingActiveReleasedRevision ? (
          <Alert className="bg-muted/30">
            <Lock className="size-4" />
            <AlertTitle className="text-xs font-semibold">
              Batch creation locked on{" "}
              {selectedRevision ? `Revision v${selectedRevision.revisionNumber} (${selectedRevision.status})` : "this plan"}
            </AlertTitle>
            <AlertDescription className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {plan.status === "CANCELLED" || selectedRevision?.status === "CANCELLED"
                  ? "Initial batch creation is disabled for CANCELLED revisions and plans."
                  : selectedRevision?.status === "SUPERSEDED"
                    ? "SUPERSEDED revisions are historical records. Switch to the active RELEASED revision to create new batches."
                    : activeReleasedRevision
                      ? `DRAFT revisions cannot receive batches until released. New batches created now pin to Active Released Rev v${activeReleasedRevision.revisionNumber}.`
                      : "Release Revision v1 first before creating initial production batches."}
              </span>
              {activeReleasedRevision &&
                selectedRevision?.id !== activeReleasedRevision.id &&
                plan.status !== "CANCELLED" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onSelectRevision(activeReleasedRevision.id)}
                  >
                    Switch to Active Rev v{activeReleasedRevision.revisionNumber}
                  </Button>
                )}
            </AlertDescription>
          </Alert>
        ) : !canCreateInitialBatches ? (
          <Alert className="bg-muted/30">
            <Lock className="size-4" />
            <AlertDescription className="text-xs text-muted-foreground">
              Read-only batch view. Programmer / Planner permission (`production_batch:create`) is
              required to create initial production batches from the Planner workspace.
            </AlertDescription>
          </Alert>
        ) : (
          <form onSubmit={handleSubmitSplit} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-semibold">
                  Define Initial Batch Split · Rev v{activeReleasedRevision?.revisionNumber}
                </h4>
                <p className="text-[11px] text-muted-foreground">
                  Each batch row creates a PLANNED batch pinned to Rev v
                  {activeReleasedRevision?.revisionNumber}.{" "}
                  {isIntegerUom(uom) ? "Whole integers only." : "Up to 3 decimal places."} Shop
                  Floor release &amp; execution happen in a separate phase.
                </p>
              </div>

              <div className="flex items-center gap-2">
                {hasRemainingQty && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs"
                    disabled={isSubmittingSplit}
                    onClick={() => {
                      setSplitRows([createEmptySplitRow(remainingFormatted ?? "")]);
                      setSubmitError(null);
                    }}
                  >
                    Fill remaining ({remainingFormatted} {uom})
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  disabled={isSubmittingSplit || !hasRemainingQty}
                  onClick={addSplitRow}
                >
                  <Plus className="mr-1 size-3" />
                  Add Batch Row
                </Button>
              </div>
            </div>

            {!hasRemainingQty && (
              <Alert className="bg-muted/30">
                <Info className="size-4" />
                <AlertDescription className="text-xs text-muted-foreground">
                  The entire planned quantity ({plannedFormatted ?? committedFormatted} {uom}) is
                  already committed to existing batches.
                </AlertDescription>
              </Alert>
            )}

            {recentlyCreated.length > 0 && (
              <Alert className="border-success/50 bg-success/5">
                <CheckCircle2 className="size-4 text-success" />
                <AlertTitle className="text-xs font-semibold text-success">
                  Created {recentlyCreated.length}{" "}
                  {recentlyCreated.length === 1 ? "Batch" : "Batches"}
                </AlertTitle>
                <AlertDescription className="text-xs text-muted-foreground">
                  {recentlyCreated
                    .map(
                      (b) =>
                        `${b.batchNumber} (${formatUomQuantity(b.batchQuantity, uom) ?? b.batchQuantity} ${uom}, Rev v${b.planRevisionNumber}, ${b.status})`,
                    )
                    .join(" · ")}
                </AlertDescription>
              </Alert>
            )}

            {submitError && (
              <Alert variant="destructive">
                <AlertTriangle className="size-4" />
                <AlertTitle className="text-xs font-semibold">Batch creation failed</AlertTitle>
                <AlertDescription className="text-xs">{submitError}</AlertDescription>
              </Alert>
            )}

            {hasRemainingQty && (
              <>
                <div className="space-y-2">
                  {splitRows.map((row, index) => {
                    const rowErr = splitEval.rowErrors[row.key];
                    const showErr = Boolean(
                      rowErr && (showValidationErrors || row.batchQuantity.trim() !== ""),
                    );

                    return (
                      <div
                        key={row.key}
                        className="grid gap-2 rounded-md border bg-muted/10 p-2.5 sm:grid-cols-[180px_minmax(0,1fr)_auto]"
                      >
                        <div className="space-y-1">
                          <Label htmlFor={`split-qty-${row.key}`} className="text-[11px]">
                            Batch #{index + 1} Qty ({uom}) *
                          </Label>
                          <Input
                            id={`split-qty-${row.key}`}
                            aria-label={`Batch ${index + 1} Quantity (${uom})`}
                            inputMode={isIntegerUom(uom) ? "numeric" : "decimal"}
                            placeholder={isIntegerUom(uom) ? "e.g. 40" : "e.g. 12.500"}
                            value={row.batchQuantity}
                            disabled={isSubmittingSplit}
                            onChange={(e) =>
                              updateSplitRow(row.key, { batchQuantity: e.target.value })
                            }
                            aria-invalid={showErr}
                          />
                          {showErr && (
                            <p className="text-[11px] font-medium text-destructive">{rowErr}</p>
                          )}
                        </div>

                        <div className="space-y-1">
                          <Label htmlFor={`split-notes-${row.key}`} className="text-[11px]">
                            Batch Notes (optional)
                          </Label>
                          <Input
                            id={`split-notes-${row.key}`}
                            aria-label={`Batch ${index + 1} Notes`}
                            placeholder="Priority lot, material heat number, or shift split note…"
                            value={row.notes}
                            disabled={isSubmittingSplit}
                            onChange={(e) => updateSplitRow(row.key, { notes: e.target.value })}
                          />
                        </div>

                        <div className="flex items-end pb-0.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 text-destructive hover:text-destructive"
                            aria-label={`Remove Batch ${index + 1}`}
                            disabled={splitRows.length <= 1 || isSubmittingSplit}
                            onClick={() => removeSplitRow(row.key)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted/20 px-3 py-2 text-xs">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="tabular">
                      Split Total:{" "}
                      <strong
                        className={cn(splitEval.exceedsRemaining && "text-destructive")}
                      >
                        {splitEval.totalFormatted} {uom}
                      </strong>
                    </span>
                    {splitEval.remainingAfterFormatted !== null && (
                      <span
                        className={cn(
                          "tabular",
                          splitEval.exceedsRemaining ? "font-semibold text-destructive" : "text-muted-foreground",
                        )}
                      >
                        {splitEval.exceedsRemaining
                          ? `Exceeds limit by ${splitEval.remainingAfterFormatted.replace("-", "")} ${uom}`
                          : `Remaining After Split: ${splitEval.remainingAfterFormatted} ${uom}`}
                      </span>
                    )}
                  </div>

                  <Button
                    type="submit"
                    size="sm"
                    disabled={isSubmittingSplit || !hasRemainingQty}
                  >
                    <Boxes className="mr-1.5 size-4" />
                    {isSubmittingSplit
                      ? "Creating Batches…"
                      : `Create ${splitRows.length} ${splitRows.length === 1 ? "Batch" : "Batches"}`}
                  </Button>
                </div>
              </>
            )}
          </form>
        )}
      </div>

      {/* Created Batches & Revision Pinning Table */}
      {canReadBatches && (
        <div>
          {batchesQuery.isLoading && batches.length === 0 ? (
            <LoadingState rows={3} />
          ) : batchesQuery.isError && batches.length === 0 ? (
            <ErrorState
              title="Could not load production batches"
              description={normalizeProductionPlanApiError(batchesQuery.error).message}
              onRetry={() => void batchesQuery.refetch()}
            />
          ) : batches.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="No production batches created yet"
                description={
                  isViewingActiveReleasedRevision
                    ? "Use the batch split form above to reserve initial PLANNED batches against this released revision."
                    : "Batches created against released revisions will appear here with their pinned revision number."
                }
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Batch #</TableHead>
                  <TableHead>Pinned Revision</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Type &amp; Status</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead>Created At</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batches.map((batch) => {
                  const qtyDisplay =
                    formatUomQuantity(batch.batchQuantity, uom) ?? batch.batchQuantity;
                  const isActiveRev = batch.planRevisionId === activeReleasedRevId;

                  return (
                    <TableRow key={batch.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        {batch.batchNumber}
                      </TableCell>

                      <TableCell className="align-top">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-medium">
                            Rev v{batch.planRevisionNumber}
                          </span>
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[10px]",
                              isActiveRev ? "border-primary/40 text-primary" : "text-muted-foreground",
                            )}
                          >
                            {isActiveRev ? "Active Release" : "Historical Pin"}
                          </Badge>
                        </div>
                      </TableCell>

                      <TableCell className="tabular text-xs font-medium">
                        {qtyDisplay} {uom}
                      </TableCell>

                      <TableCell className="align-top">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" className="text-[10px]">
                            {batch.batchType}
                          </Badge>
                          <StatusBadge status={batch.status} />
                        </div>
                      </TableCell>

                      <TableCell className="max-w-[240px] text-xs text-muted-foreground">
                        {batch.notes ?? "—"}
                      </TableCell>

                      <TableCell className="tabular text-[11px] text-muted-foreground">
                        {formatBatchTimestamp(batch.createdAt)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>
      )}
    </Section>
  );
}
