import { Fragment, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Eye,
  Lock,
  Pencil,
  Plus,
  Trash2,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";

import { Section } from "@/components/common/page-header";
import { EmptyState, LoadingState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import {
  DeleteOperationDialog,
  OperationDetailDialog,
  OperationFormDialog,
} from "@/components/planning/operation-dialogs";
import { OperationToolRequirementsPanel } from "@/components/planning/operation-tool-requirements-panel";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import {
  normalizeProductionPlanApiError,
  useAddOperationMutation,
  useRemoveOperationMutation,
  useReorderOperationsMutation,
  useUpdateOperationMutation,
} from "@/hooks/use-production-plan-queries";
import { cn } from "@/lib/utils";
import type {
  PlanRevisionDetailDto,
  ProductionOperationDto,
  ProductionPlanStatus,
} from "@/types/production-plans";

export function PlanOperationsSection({
  planId,
  planStatus,
  revision,
  canWritePlans,
  isLoading,
  focusTarget,
}: {
  planId: string;
  planStatus: ProductionPlanStatus;
  revision: PlanRevisionDetailDto | null;
  canWritePlans: boolean;
  isLoading: boolean;
  focusTarget?:
    | {
        operationId?: string | undefined;
        toolRequirementId?: string | undefined;
        expandTools?: boolean | undefined;
        nonce: number;
      }
    | null
    | undefined;
}) {
  const addOpMutation = useAddOperationMutation();
  const updateOpMutation = useUpdateOperationMutation();
  const removeOpMutation = useRemoveOperationMutation();
  const reorderOpsMutation = useReorderOperationsMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editingOp, setEditingOp] = useState<ProductionOperationDto | null>(null);
  const [viewingOp, setViewingOp] = useState<ProductionOperationDto | null>(null);
  const [deletingOp, setDeletingOp] = useState<ProductionOperationDto | null>(null);
  const [expandedToolOpIds, setExpandedToolOpIds] = useState<Record<string, boolean>>({});
  const [reorderError, setReorderError] = useState<string | null>(null);

  useEffect(() => {
    if (!focusTarget?.operationId) return;
    if (focusTarget.expandTools) {
      setExpandedToolOpIds((prev) => ({ ...prev, [focusTarget.operationId!]: true }));
    }
    const targetDomId = focusTarget.toolRequirementId
      ? `plan-tool-req-${focusTarget.toolRequirementId}`
      : `plan-op-row-${focusTarget.operationId}`;
    const timer = setTimeout(() => {
      document.getElementById(targetDomId)?.scrollIntoView?.({
        behavior: "smooth",
        block: "center",
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [focusTarget]);

  const toggleToolPanel = (opId: string) => {
    setExpandedToolOpIds((prev) => ({ ...prev, [opId]: !prev[opId] }));
  };

  const isRevisionDraft = revision?.status === "DRAFT" && planStatus !== "CANCELLED";
  const isEditable = canWritePlans && isRevisionDraft;

  const operations = useMemo(() => {
    const raw = revision?.operations ?? [];
    return [...raw].sort((a, b) => a.sequenceOrder - b.sequenceOrder);
  }, [revision?.operations]);

  async function handleMove(index: number, direction: -1 | 1) {
    if (!revision || !isEditable || reorderOpsMutation.isPending) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= operations.length) return;

    const nextIds = operations.map((op) => op.id);
    const [moved] = nextIds.splice(index, 1);
    if (!moved) return;
    nextIds.splice(targetIndex, 0, moved);

    setReorderError(null);
    try {
      await reorderOpsMutation.mutateAsync({
        planId,
        revId: revision.id,
        body: { orderedOperationIds: nextIds },
      });
      toast.success("Operation sequence updated");
    } catch (err) {
      const normalized = normalizeProductionPlanApiError(err);
      setReorderError(normalized.message);
      toast.error(normalized.message);
    }
  }

  return (
    <Section
      title={
        revision
          ? `Production Operations · Rev v${revision.revisionNumber}`
          : "Production Operations"
      }
      description={
        revision
          ? `${operations.length} ${operations.length === 1 ? "operation" : "operations"} · Setup total ${revision.totalEstimatedSetupMinutes} min · Cycle ${revision.totalEstimatedCycleMinutesPerPiece} min/pc`
          : "Select a revision to view or edit operations"
      }
      actions={
        isEditable && revision ? (
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setFormMode("create");
              setEditingOp(null);
              setFormOpen(true);
            }}
          >
            <Plus className="mr-1.5 size-4" />
            Add Operation
          </Button>
        ) : undefined
      }
    >
      {isLoading && !revision ? (
        <LoadingState rows={4} />
      ) : !revision ? (
        <EmptyState
          title="No revision selected"
          description="Select a revision from Revision History above to inspect its operation sequence."
        />
      ) : (
        <>
          {!isEditable && (
            <div className="px-4 pt-3">
              <Alert className="bg-muted/40">
                <Lock className="size-4" />
                <AlertDescription className="text-xs">
                  {planStatus === "CANCELLED" || revision.status === "CANCELLED"
                    ? `Revision v${revision.revisionNumber} is CANCELLED. Operations are read-only.`
                    : revision.status !== "DRAFT"
                      ? `Revision v${revision.revisionNumber} is ${revision.status}. Operations cannot be added, edited, deleted, or reordered.`
                      : "Read-only access. Programmer / Planner permission is required to modify draft operations."}
                </AlertDescription>
              </Alert>
            </div>
          )}

          {reorderError && (
            <div className="px-4 pt-3">
              <Alert variant="destructive">
                <AlertTriangle className="size-4" />
                <AlertDescription className="text-xs">{reorderError}</AlertDescription>
              </Alert>
            </div>
          )}

          {operations.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="No operations defined"
                description={
                  isEditable
                    ? "Add CNC machining or manual operations to build the manufacturing sequence for this draft revision."
                    : "No operations were recorded on this revision."
                }
                action={
                  isEditable ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setFormMode("create");
                        setEditingOp(null);
                        setFormOpen(true);
                      }}
                    >
                      <Plus className="mr-1.5 size-4" />
                      Add First Operation
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[105px]">Seq</TableHead>
                  <TableHead>Op # &amp; Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Assigned Machine</TableHead>
                  <TableHead>Setup / Cycle</TableHead>
                  <TableHead>Tooling</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {operations.map((op, index) => {
                  const isCnc = op.operationCategory === "CNC_MACHINING";
                  const needsReleaseAttention =
                    op.status === "DRAFT" &&
                    (!op.assignedMachineId || (isCnc && !op.cncProgramNumber));
                  const toolReqs = op.toolRequirements ?? [];
                  const isToolsExpanded = Boolean(expandedToolOpIds[op.id]);
                  const hasToolWarning = toolReqs.some(
                    (req) => req.isRequired && req.availableMatchingToolsCount === 0,
                  );

                  const isHighlightedOp = focusTarget?.operationId === op.id;

                  return (
                    <Fragment key={op.id}>
                      <TableRow
                        id={`plan-op-row-${op.id}`}
                        className={cn(isHighlightedOp && "bg-warning/10")}
                      >
                        <TableCell className="align-top">
                          <div className="flex items-center gap-1">
                            <span className="tabular font-mono text-xs font-semibold">
                              #{op.sequenceOrder}
                            </span>
                            {isEditable && (
                              <div className="flex items-center">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="size-6"
                                  aria-label={`Move ${op.operationNumber} up`}
                                  disabled={index === 0 || reorderOpsMutation.isPending}
                                  onClick={() => void handleMove(index, -1)}
                                >
                                  <ArrowUp className="size-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="size-6"
                                  aria-label={`Move ${op.operationNumber} down`}
                                  disabled={
                                    index === operations.length - 1 || reorderOpsMutation.isPending
                                  }
                                  onClick={() => void handleMove(index, 1)}
                                >
                                  <ArrowDown className="size-3.5" />
                                </Button>
                              </div>
                            )}
                          </div>
                        </TableCell>

                        <TableCell className="align-top">
                          <div className="font-mono text-xs font-semibold">{op.operationNumber}</div>
                          <div className="text-xs font-medium text-foreground">
                            {op.operationName}
                          </div>
                          {op.description && (
                            <p className="mt-0.5 line-clamp-2 max-w-[260px] text-[11px] text-muted-foreground">
                              {op.description}
                            </p>
                          )}
                          {op.cncProgramNumber && (
                            <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                              Prog: {op.cncProgramNumber}
                              {op.cncProgramRevision ? ` (${op.cncProgramRevision})` : ""}
                            </div>
                          )}
                        </TableCell>

                        <TableCell className="align-top">
                          <Badge variant="outline" className="text-[11px] font-medium">
                            {isCnc ? "CNC Machining" : "Non-CNC Manual"}
                          </Badge>
                        </TableCell>

                        <TableCell className="align-top text-xs">
                          {op.assignedMachine ? (
                            <div>
                              <div className="font-mono font-medium">
                                {op.assignedMachine.machineCode}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {op.assignedMachine.machineName}
                              </div>
                              {op.assignedMachine.operationalStatus === "MAINTENANCE" && (
                                <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium text-warning">
                                  <Wrench className="size-2.5" />
                                  Maintenance ack
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">Unassigned</span>
                          )}
                        </TableCell>

                        <TableCell className="tabular align-top text-xs">
                          <div>Setup: {op.estimatedSetupMinutes} min</div>
                          <div className="text-[11px] text-muted-foreground">
                            Cycle: {op.estimatedCycleMinutesPerPiece} min/pc
                          </div>
                        </TableCell>

                        <TableCell className="align-top">
                          <Button
                            type="button"
                            size="sm"
                            variant={isToolsExpanded ? "secondary" : "outline"}
                            className="h-7 text-xs"
                            aria-expanded={isToolsExpanded}
                            aria-label={`Manage tool requirements for ${op.operationNumber}`}
                            onClick={() => toggleToolPanel(op.id)}
                          >
                            {isToolsExpanded ? (
                              <ChevronDown className="mr-1 size-3" />
                            ) : (
                              <ChevronRight className="mr-1 size-3" />
                            )}
                            <Wrench className="mr-1 size-3" />
                            Tools ({toolReqs.length})
                            {hasToolWarning && (
                              <AlertTriangle
                                className="ml-1 size-3 text-warning"
                                aria-label="Tool availability warning"
                              />
                            )}
                          </Button>
                        </TableCell>

                        <TableCell className="align-top">
                          <StatusBadge status={op.status} />
                          {needsReleaseAttention && (
                            <p className="mt-1 max-w-[140px] text-[10px] text-muted-foreground">
                              {isCnc
                                ? !op.assignedMachineId && !op.cncProgramNumber
                                  ? "Needs machine & CNC prog #"
                                  : !op.assignedMachineId
                                    ? "Needs assigned machine"
                                    : "Needs CNC prog #"
                                : "Needs machine assignment"}
                            </p>
                          )}
                        </TableCell>

                        <TableCell className="text-right align-top">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-7"
                              aria-label={`View ${op.operationNumber} details`}
                              onClick={() => setViewingOp(op)}
                            >
                              <Eye className="size-3.5" />
                            </Button>
                            {isEditable && (
                              <>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="size-7"
                                  aria-label={`Edit ${op.operationNumber}`}
                                  onClick={() => {
                                    setFormMode("edit");
                                    setEditingOp(op);
                                    setFormOpen(true);
                                  }}
                                >
                                  <Pencil className="size-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="size-7 text-destructive hover:text-destructive"
                                  aria-label={`Delete ${op.operationNumber}`}
                                  onClick={() => setDeletingOp(op)}
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                      {isToolsExpanded && (
                        <TableRow className="bg-muted/5 hover:bg-muted/5">
                          <TableCell colSpan={8} className="p-3">
                            <OperationToolRequirementsPanel
                              planId={planId}
                              revId={revision.id}
                              planStatus={planStatus}
                              revisionStatus={revision.status}
                              operation={op}
                              canWritePlans={canWritePlans}
                              isEditable={isEditable}
                              highlightedToolRequirementId={
                                focusTarget?.operationId === op.id
                                  ? focusTarget.toolRequirementId
                                  : null
                              }
                            />
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </>
      )}

      {revision && (
        <OperationFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          mode={formMode}
          planId={planId}
          revId={revision.id}
          revisionNumber={revision.revisionNumber}
          initialOperation={editingOp}
          isPending={addOpMutation.isPending || updateOpMutation.isPending}
          onCreate={async (body) => {
            const created = await addOpMutation.mutateAsync({
              planId,
              revId: revision.id,
              body,
            });
            toast.success(`Added operation ${created.operationNumber}`);
          }}
          onUpdate={async (opId, body) => {
            const updated = await updateOpMutation.mutateAsync({
              planId,
              revId: revision.id,
              opId,
              body,
            });
            toast.success(`Updated operation ${updated.operationNumber}`);
          }}
        />
      )}

      <OperationDetailDialog
        operation={viewingOp}
        onOpenChange={(open) => {
          if (!open) setViewingOp(null);
        }}
      />

      <DeleteOperationDialog
        operation={deletingOp}
        onOpenChange={(open) => {
          if (!open) setDeletingOp(null);
        }}
        isPending={removeOpMutation.isPending}
        onConfirm={async (opId) => {
          if (!revision) return;
          await removeOpMutation.mutateAsync({
            planId,
            revId: revision.id,
            opId,
          });
          toast.success(`Deleted operation ${deletingOp?.operationNumber ?? ""}`);
        }}
      />
    </Section>
  );
}
