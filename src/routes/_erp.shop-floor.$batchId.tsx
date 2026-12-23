import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Cpu, Eye, Info, Lock, MapPin, Wrench } from "lucide-react";

import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { MACHINE_SUBTYPE_LABELS } from "@/components/machines/machine-options";
import { PlanAuditHistorySection } from "@/components/planning/plan-audit-history";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useErp } from "@/context/erp-context";
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import {
  canAccessShopFloorWorkspace,
  useShopFloorBatchDetailQuery,
} from "@/hooks/use-shop-floor-queries";
import { formatUomQuantity } from "@/lib/quantity-precision";
import { normalizeProductionPlanApiError } from "@/services/production-plans-api";

export const Route = createFileRoute("/_erp/shop-floor/$batchId")({
  head: () => ({
    meta: [{ title: "Batch Detail · Shop Floor · Single Window ERP" }],
  }),
  component: ShopFloorBatchDetailPage,
});

function formatStockSpecSummary(rev: {
  stockForm: string | null;
  stockLengthMm: string | null;
  stockWidthMm: string | null;
  stockHeightMm: string | null;
  stockWeightKg: string | null;
}): string {
  const dims = [rev.stockLengthMm, rev.stockWidthMm, rev.stockHeightMm]
    .filter(Boolean)
    .join(" × ");
  const parts = [
    rev.stockForm,
    dims ? `${dims} mm` : null,
    rev.stockWeightKg ? `${rev.stockWeightKg} kg` : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : "Not specified";
}

function ShopFloorBatchDetailPage() {
  const { batchId } = Route.useParams();
  const { isAuthenticated, role, authUser } = useErp();
  const { formatDateOnly, formatTimestampWithTimezone } = useDateTimeFormatter();

  const canAccess = canAccessShopFloorWorkspace(role, authUser?.permissions);
  const detailQuery = useShopFloorBatchDetailQuery(batchId, { enabled: canAccess });

  if (!canAccess) {
    return (
      <Unauthorized message="You do not have permission to view Shop Floor batch details." />
    );
  }

  if (!isAuthenticated) {
    return (
      <EmptyState
        title="Sign in required"
        description="Sign in to view live production batch routing and pinned revision details."
        action={
          <Button asChild size="sm">
            <Link to="/login">Sign in</Link>
          </Button>
        }
      />
    );
  }

  if (detailQuery.isLoading) {
    return <LoadingState rows={8} />;
  }

  if (detailQuery.isError) {
    const normalized = normalizeProductionPlanApiError(detailQuery.error);
    return (
      <ErrorState
        title="Could not load batch details"
        description={normalized.message}
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  const detail = detailQuery.data;
  if (!detail) {
    return (
      <EmptyState
        title="Batch not found"
        description="The requested production batch does not exist or has no released routing."
        action={
          <Button asChild variant="outline" size="sm">
            <Link to="/shop-floor">Back to Shop Floor</Link>
          </Button>
        }
      />
    );
  }

  const { batch, isOverdue, workOrderPart: part, productionPlan: plan, pinnedRevision, activeReleasedRevision, auditEvents } =
    detail;
  const uom = part.unitOfMeasure;
  const batchQtyFormatted = formatUomQuantity(batch.batchQuantity, uom) ?? batch.batchQuantity;
  const reqQtyFormatted = formatUomQuantity(part.requiredQuantity, uom) ?? part.requiredQuantity;
  const revPlannedQtyFormatted =
    formatUomQuantity(pinnedRevision.plannedQuantity, uom) ?? pinnedRevision.plannedQuantity;
  const hasNewerActiveRelease =
    activeReleasedRevision !== null && activeReleasedRevision.id !== pinnedRevision.id;

  const revisionsForAudit = [
    pinnedRevision,
    ...(activeReleasedRevision && activeReleasedRevision.id !== pinnedRevision.id
      ? [activeReleasedRevision]
      : []),
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={
          <Link to="/shop-floor" className="inline-flex items-center gap-1 hover:text-foreground">
            <ArrowLeft className="size-3.5" />
            Shop Floor Queue
          </Link>
        }
        title={`${batch.batchNumber} · ${part.partNumber}`}
        description={[
          `WO ${part.workOrderNumber} (Pos #${part.positionNumber})`,
          part.partName ?? null,
          `${batchQtyFormatted} ${uom}`,
          `Pinned Rev v${pinnedRevision.revisionNumber}`,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={batch.status} />
            <StatusBadge status={part.priority} />
            {isOverdue && <StatusBadge status="OVERDUE" />}
            <span className="inline-flex items-center gap-1 rounded-md border bg-muted/50 px-2 py-1 text-xs font-medium text-muted-foreground">
              <Eye className="size-3.5" />
              Read-Only
            </span>
          </div>
        }
      />

      {hasNewerActiveRelease && (
        <Alert>
          <Info className="size-4" />
          <AlertTitle>Batch Pinned to Historical Revision v{pinnedRevision.revisionNumber}</AlertTitle>
          <AlertDescription className="text-xs">
            This batch remains pinned to Revision v{pinnedRevision.revisionNumber} (
            {pinnedRevision.status}). The production plan&apos;s current active released revision is{" "}
            <span className="font-mono font-semibold">
              v{activeReleasedRevision.revisionNumber}
            </span>
            ; newer revisions apply only to newly created batches.
          </AlertDescription>
        </Alert>
      )}

      {/* A. Batch Information & B. Work Order Part Context */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Batch Information">
          <dl className="px-4 py-1">
            <DetailRow label="Batch Number">
              <span className="font-mono font-semibold">{batch.batchNumber}</span>
            </DetailRow>
            <DetailRow label="Batch Type">
              <Badge variant="outline" className="text-[11px]">
                {batch.batchType}
              </Badge>
            </DetailRow>
            <DetailRow label="Batch Status">
              <StatusBadge status={batch.status} />
            </DetailRow>
            <DetailRow label="Batch Quantity">
              <span className="tabular font-semibold">
                {batchQtyFormatted} {uom}
              </span>
            </DetailRow>
            <DetailRow label="Quantity Accounting (Read-Only)">
              <span className="tabular text-xs text-muted-foreground">
                Good {formatUomQuantity(batch.goodQuantity, uom)} · Rej{" "}
                {formatUomQuantity(batch.rejectedQuantity, uom)} · Rework{" "}
                {formatUomQuantity(batch.reworkQuantity, uom)} · Scrap{" "}
                {formatUomQuantity(batch.scrapQuantity, uom)} {uom}
              </span>
            </DetailRow>
            <DetailRow label="Pinned Revision">
              <span className="inline-flex items-center gap-1.5 font-mono font-semibold">
                <Lock className="size-3 text-muted-foreground" />
                Rev v{pinnedRevision.revisionNumber}
                <StatusBadge status={pinnedRevision.status} />
              </span>
            </DetailRow>
            <DetailRow label="Part Due Date">
              <span className={isOverdue ? "font-semibold text-destructive" : undefined}>
                {formatDateOnly(part.dueDate)}
              </span>
            </DetailRow>
            <DetailRow label="Created At">{formatTimestampWithTimezone(batch.createdAt)}</DetailRow>
            <DetailRow label="Batch Notes">{batch.notes ?? "—"}</DetailRow>
          </dl>
        </Section>

        <Section
          title="Work Order Part Context"
          description="Customer identity and commercial PO details are excluded for Shop Floor."
        >
          <dl className="px-4 py-1">
            <DetailRow label="Work Order #">
              <span className="font-mono font-semibold">{part.workOrderNumber}</span>
            </DetailRow>
            <DetailRow label="Position #">
              <span className="font-mono">#{part.positionNumber}</span>
            </DetailRow>
            <DetailRow label="Part # & Name">
              <span className="font-mono font-semibold">{part.partNumber}</span>
              {part.partName ? ` — ${part.partName}` : ""}
            </DetailRow>
            <DetailRow label="Drawing / Revision">
              {part.drawingNumber ? (
                <span className="font-mono">
                  {part.drawingNumber}
                  {part.drawingRevision ? ` Rev ${part.drawingRevision}` : ""}
                </span>
              ) : (
                "—"
              )}
            </DetailRow>
            <DetailRow label="Material">{part.material}</DetailRow>
            <DetailRow label="Order Required Qty">
              <span className="tabular font-semibold">
                {reqQtyFormatted} {uom}
              </span>
            </DetailRow>
            <DetailRow label="Priority">
              <StatusBadge status={part.priority} />
            </DetailRow>
            <DetailRow label="Work Order Date">
              {formatDateOnly(part.workOrderOrderDate)}
            </DetailRow>
            <DetailRow label="Technical Notes">{part.technicalNotes ?? "—"}</DetailRow>
          </dl>
        </Section>
      </div>

      {/* C. Pinned Production Plan Revision Details */}
      <Section
        title={`Pinned Production Plan Revision · ${plan.planNumber} (Rev v${pinnedRevision.revisionNumber})`}
        description="Immutable released engineering specification pinned to this batch."
        actions={<StatusBadge status={pinnedRevision.status} />}
      >
        <dl className="grid gap-x-8 px-4 py-1 md:grid-cols-2">
          <div>
            <DetailRow label="Production Plan">
              <span className="font-mono">{plan.planNumber}</span>
            </DetailRow>
            <DetailRow label="Pinned Revision">
              <span className="font-mono font-semibold">v{pinnedRevision.revisionNumber}</span>
            </DetailRow>
            <DetailRow label="Revision Planned Qty">
              <span className="tabular font-semibold">
                {revPlannedQtyFormatted} {uom}
              </span>
            </DetailRow>
            <DetailRow label="Released At">
              {formatTimestampWithTimezone(pinnedRevision.releasedAt)}
            </DetailRow>
          </div>
          <div>
            <DetailRow label="Current Active Plan Rev">
              {activeReleasedRevision ? (
                <span className="font-mono">
                  v{activeReleasedRevision.revisionNumber} ({activeReleasedRevision.status})
                </span>
              ) : (
                "None active"
              )}
            </DetailRow>
            <DetailRow label="Raw Stock">{formatStockSpecSummary(pinnedRevision)}</DetailRow>
            <DetailRow label="Stock Notes">{pinnedRevision.stockNotes ?? "—"}</DetailRow>
            <DetailRow label="Revision Totals">
              <span className="font-mono text-xs">
                Setup {pinnedRevision.totalEstimatedSetupMinutes} min · Cycle{" "}
                {pinnedRevision.totalEstimatedCycleMinutesPerPiece} min/pc
              </span>
            </DetailRow>
          </div>
        </dl>
      </Section>

      {/* D. Sequenced Operations, Machines & Tool Requirements (Read-Only) */}
      <Section
        title={`Operations Sequence (${pinnedRevision.operations.length})`}
        description="Authorized shop-floor routing steps, assigned CNC machines, and tool specifications from the pinned revision."
      >
        {pinnedRevision.operations.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="No operations defined"
              description="No operations exist on this pinned revision."
            />
          </div>
        ) : (
          <div className="divide-y">
            {pinnedRevision.operations.map((op) => (
              <div key={op.id} className="space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="font-mono text-[11px]">
                        Seq {op.sequenceOrder}
                      </Badge>
                      <span className="font-mono text-sm font-semibold">{op.operationNumber}</span>
                      <span className="text-sm font-semibold">{op.operationName}</span>
                      <Badge variant="secondary" className="text-[11px]">
                        {op.operationCategory === "CNC_MACHINING"
                          ? "CNC Machining"
                          : "Manual / Non-CNC"}
                      </Badge>
                    </div>
                    {op.description && (
                      <p className="mt-1 text-xs text-muted-foreground">{op.description}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span>
                      Setup:{" "}
                      <strong className="font-mono text-foreground">
                        {op.estimatedSetupMinutes} min
                      </strong>
                    </span>
                    <span>
                      Cycle:{" "}
                      <strong className="font-mono text-foreground">
                        {op.estimatedCycleMinutesPerPiece} min/pc
                      </strong>
                    </span>
                    <StatusBadge status={op.status} />
                  </div>
                </div>

                {op.technicalInstructions && (
                  <div className="rounded-md border bg-muted/30 px-3 py-2 text-xs">
                    <span className="font-medium text-foreground">Instructions: </span>
                    <span className="text-muted-foreground">{op.technicalInstructions}</span>
                  </div>
                )}

                <div className="grid gap-3 md:grid-cols-2">
                  {/* Machine Assignment Card (Read-Only) */}
                  <div className="rounded-md border bg-card p-3 text-xs">
                    <p className="mb-1.5 flex items-center gap-1.5 font-medium text-foreground">
                      <Cpu className="size-3.5 text-muted-foreground" />
                      Assigned Machine
                    </p>
                    {op.assignedMachine ? (
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-semibold">
                            {op.assignedMachine.machineCode} — {op.assignedMachine.machineName}
                          </span>
                          <StatusBadge status={op.assignedMachine.operationalStatus} />
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                          <span>
                            {op.assignedMachine.machineSubtype
                              ? MACHINE_SUBTYPE_LABELS[op.assignedMachine.machineSubtype]
                              : "CNC Center"}
                          </span>
                          <span className="inline-flex items-center gap-1 text-foreground">
                            <MapPin className="size-3 text-muted-foreground" />
                            {op.assignedMachine.shopFloorBay ?? "Unassigned Bay"}
                          </span>
                        </div>
                        {op.maintenanceWarningAcknowledged && op.maintenanceAckNotes && (
                          <p className="text-[11px] text-warning">
                            Planner Maintenance Ack: {op.maintenanceAckNotes}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-muted-foreground">
                        No machine assigned (Manual / Unassigned step)
                      </p>
                    )}
                  </div>

                  {/* CNC Program Card (Read-Only) */}
                  <div className="rounded-md border bg-card p-3 text-xs">
                    <p className="mb-1.5 font-medium text-foreground">CNC Program &amp; Setup</p>
                    {op.operationCategory === "CNC_MACHINING" ? (
                      <div className="space-y-1 text-muted-foreground">
                        <div>
                          Program #:{""}{" "}
                          <span className="font-mono font-semibold text-foreground">
                            {op.cncProgramNumber ?? "—"}
                          </span>
                          {op.cncProgramRevision ? ` (Rev ${op.cncProgramRevision})` : ""}
                        </div>
                        <div>
                          Reference:{" "}
                          <span className="font-mono text-foreground">
                            {op.cncProgramReference ?? "—"}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-muted-foreground">
                        Manual / Non-CNC operation — no CNC program required
                      </p>
                    )}
                  </div>
                </div>

                {/* Tool Requirements (Read-Only) */}
                <div>
                  <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-foreground">
                    <Wrench className="size-3.5 text-muted-foreground" />
                    Tool Requirements ({op.toolRequirements.length})
                  </p>
                  {op.toolRequirements.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No tool requirements defined for this operation.
                    </p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Pocket</TableHead>
                          <TableHead>Tool Type</TableHead>
                          <TableHead>Geometry (mm)</TableHead>
                          <TableHead>Spec / Coating</TableHead>
                          <TableHead>Preferred Tool</TableHead>
                          <TableHead>Required</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {op.toolRequirements.map((req) => (
                          <TableRow key={req.id}>
                            <TableCell className="font-mono text-xs">
                              {req.pocketNumber ?? `#${req.sequenceOrder}`}
                            </TableCell>
                            <TableCell className="text-xs font-medium">{req.toolSubType}</TableCell>
                            <TableCell className="font-mono text-xs">
                              {[
                                req.d1Mm ? `D1 ${req.d1Mm}` : null,
                                req.minLReachMm ? `Reach ≥${req.minLReachMm}` : null,
                                req.minOalMm ? `OAL ≥${req.minOalMm}` : null,
                              ]
                                .filter(Boolean)
                                .join(" · ") || "—"}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {[req.substrate, req.coating, req.coolant]
                                .filter(Boolean)
                                .join(" · ") || "—"}
                            </TableCell>
                            <TableCell className="font-mono text-xs">
                              {req.preferredTool
                                ? `${req.preferredTool.toolCode} (${req.preferredTool.toolName})`
                                : "Any matching tool"}
                            </TableCell>
                            <TableCell className="text-xs">
                              {req.isRequired ? "Required" : "Optional"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* E. Audit History (Read-Only) */}
      <PlanAuditHistorySection auditEvents={auditEvents} revisions={revisionsForAudit} />
    </div>
  );
}
