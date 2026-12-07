import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Eye, Lock, Pencil, Plus, Trash2, Wrench } from "lucide-react";
import { toast } from "sonner";

import { EmptyState, LoadingState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import {
  DeleteToolRequirementDialog,
  ToolRequirementDetailDialog,
  ToolRequirementFormDialog,
} from "@/components/planning/tool-requirement-dialogs";
import {
  TOOL_COATING_OPTIONS,
  TOOL_COOLANT_OPTIONS,
  TOOL_SUBSTRATE_OPTIONS,
  TOOL_SUB_TYPE_OPTIONS,
} from "@/components/tools/tool-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  useAddToolRequirementMutation,
  useRemoveToolRequirementMutation,
  useUpdateToolRequirementMutation,
} from "@/hooks/use-production-plan-queries";
import { cn } from "@/lib/utils";
import type {
  PlanRevisionStatus,
  ProductionOperationDto,
  ProductionOperationToolRequirementDto,
  ProductionPlanStatus,
} from "@/types/production-plans";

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

export function OperationToolRequirementsPanel({
  planId,
  revId,
  planStatus,
  revisionStatus,
  operation,
  canWritePlans,
  isEditable,
  isLoading = false,
  highlightedToolRequirementId,
}: {
  planId: string;
  revId: string;
  planStatus: ProductionPlanStatus;
  revisionStatus: PlanRevisionStatus;
  operation: ProductionOperationDto;
  canWritePlans: boolean;
  isEditable: boolean;
  isLoading?: boolean | undefined;
  highlightedToolRequirementId?: string | null | undefined;
}) {
  const addMutation = useAddToolRequirementMutation();
  const updateMutation = useUpdateToolRequirementMutation();
  const removeMutation = useRemoveToolRequirementMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editingReq, setEditingReq] = useState<ProductionOperationToolRequirementDto | null>(null);
  const [viewingReq, setViewingReq] = useState<ProductionOperationToolRequirementDto | null>(null);
  const [deletingReq, setDeletingReq] = useState<ProductionOperationToolRequirementDto | null>(null);

  const requirements = useMemo(
    () =>
      [...(operation.toolRequirements ?? [])].sort((a, b) => a.sequenceOrder - b.sequenceOrder),
    [operation.toolRequirements],
  );

  const operationLabel = `${operation.operationNumber} · ${operation.operationName}`;

  if (isLoading) {
    return <LoadingState rows={2} />;
  }

  return (
    <div
      data-testid={`op-tool-reqs-${operation.operationNumber}`}
      className="space-y-3 rounded-md border bg-muted/15 p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Wrench className="size-3.5 text-primary" />
            <span>
              Tool Requirements · {operation.operationNumber} ({requirements.length})
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Technical cutter &amp; geometry specifications only — physical tool crib allocation
            remains separate during Shop Floor execution.
          </p>
        </div>

        {isEditable && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            onClick={() => {
              setFormMode("create");
              setEditingReq(null);
              setFormOpen(true);
            }}
          >
            <Plus className="mr-1 size-3" />
            Add Tool Requirement
          </Button>
        )}
      </div>

      {!isEditable && (
        <Alert className="bg-muted/40">
          <Lock className="size-3.5" />
          <AlertDescription className="text-xs">
            {planStatus === "CANCELLED" || revisionStatus !== "DRAFT"
              ? `Tool requirements are locked because this revision is ${revisionStatus}.`
              : !canWritePlans
                ? "Read-only access. Programmer / Planner permission is required to modify tool requirements."
                : "Tool requirements are read-only."}
          </AlertDescription>
        </Alert>
      )}

      {requirements.length === 0 ? (
        <EmptyState
          title={`No tool requirements for ${operation.operationNumber}`}
          description={
            isEditable
              ? "Specify cutting tools, minimum reach/ap_max geometry in mm, coolant, and ISO material grades."
              : "No tool specifications were recorded for this operation."
          }
          action={
            isEditable ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setFormMode("create");
                  setEditingReq(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="mr-1.5 size-3.5" />
                Add Tool Requirement
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2">
          {requirements.map((req) => {
            const pref = req.preferredTool;
            const prefWarning =
              pref &&
              (pref.archivedAt !== null ||
                pref.status !== "AVAILABLE" ||
                isZeroOrEmptyDecimal(pref.remainingLifeHours));
            const noCribMatch =
              req.availableMatchingToolsCount !== undefined &&
              req.availableMatchingToolsCount === 0;

            const geometryParts = [
              req.d1Mm ? `D1 ${req.d1Mm}mm` : null,
              req.rMm ? `R ${req.rMm}mm` : null,
              req.flutes !== null ? `${req.flutes}F` : null,
              req.minApMaxMm ? `ap≥${req.minApMaxMm}mm` : null,
              req.minLReachMm ? `reach≥${req.minLReachMm}mm` : null,
              req.d2ShankMm ? `D2 ${req.d2ShankMm}mm` : null,
              req.minOalMm ? `OAL≥${req.minOalMm}mm` : null,
            ].filter(Boolean);

            const specParts = [
              req.substrate ? SUBSTRATE_LABELS[req.substrate] ?? req.substrate : null,
              req.coating ? COATING_LABELS[req.coating] ?? req.coating : null,
              req.coolant ? COOLANT_LABELS[req.coolant] ?? req.coolant : null,
            ].filter(Boolean);

            const isHighlighted = highlightedToolRequirementId === req.id;

            return (
              <div
                key={req.id}
                id={`plan-tool-req-${req.id}`}
                data-testid={`tool-req-card-${req.sequenceOrder}`}
                className={cn(
                  "rounded-md border bg-background p-2.5",
                  isHighlighted && "border-warning ring-2 ring-warning/40",
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="tabular font-mono text-xs font-semibold">
                        #{req.sequenceOrder}
                      </span>
                      {req.pocketNumber && (
                        <Badge variant="outline" className="font-mono text-[10px]">
                          Pocket {req.pocketNumber}
                        </Badge>
                      )}
                      <span className="text-xs font-semibold">
                        {SUB_TYPE_LABELS[req.toolSubType] ?? req.toolSubType}
                      </span>
                      <Badge
                        variant={req.isRequired ? "default" : "outline"}
                        className="text-[10px]"
                      >
                        {req.isRequired ? "Mandatory" : "Optional"}
                      </Badge>

                      {req.availableMatchingToolsCount !== undefined && (
                        <Badge
                          variant="outline"
                          className={
                            noCribMatch && req.isRequired
                              ? "gap-1 border-warning/50 bg-warning/10 text-[10px] text-warning"
                              : "gap-1 border-success/40 bg-success/10 text-[10px] text-success"
                          }
                        >
                          {noCribMatch ? (
                            <AlertTriangle className="size-2.5" />
                          ) : (
                            <CheckCircle2 className="size-2.5" />
                          )}
                          {req.availableMatchingToolsCount} AVAILABLE crib{" "}
                          {req.availableMatchingToolsCount === 1 ? "match" : "matches"}
                        </Badge>
                      )}
                    </div>

                    {geometryParts.length > 0 && (
                      <div className="tabular font-mono text-[11px] text-foreground">
                        {geometryParts.join(" · ")}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      {specParts.length > 0 && <span>{specParts.join(" · ")}</span>}
                      {req.isoGroups && req.isoGroups.length > 0 && (
                        <span className="font-mono">ISO: {req.isoGroups.join(", ")}</span>
                      )}
                      {req.estimatedCuttingMinutes && (
                        <span className="tabular">Cut: {req.estimatedCuttingMinutes} min</span>
                      )}
                    </div>

                    {pref && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                        <span className="text-muted-foreground">Preferred ref:</span>
                        <span className="font-mono font-medium">{pref.toolCode}</span>
                        <span>({pref.toolName})</span>
                        <StatusBadge status={pref.status} />
                        {prefWarning && (
                          <span className="text-warning">
                            · Unavailable/low-life ({pref.remainingLifeHours}h left; Shop Floor may
                            substitute matching tool)
                          </span>
                        )}
                      </div>
                    )}

                    {req.technicalNotes && (
                      <p className="text-[11px] text-muted-foreground">{req.technicalNotes}</p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      aria-label={`View tool requirement #${req.sequenceOrder}`}
                      onClick={() => setViewingReq(req)}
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
                          aria-label={`Edit tool requirement #${req.sequenceOrder}`}
                          onClick={() => {
                            setFormMode("edit");
                            setEditingReq(req);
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
                          aria-label={`Remove tool requirement #${req.sequenceOrder}`}
                          onClick={() => setDeletingReq(req)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ToolRequirementFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        mode={formMode}
        operationLabel={operationLabel}
        initialRequirement={editingReq}
        isPending={addMutation.isPending || updateMutation.isPending}
        onCreate={async (body) => {
          const created = await addMutation.mutateAsync({
            planId,
            revId,
            opId: operation.id,
            body,
          });
          toast.success(`Added tool requirement #${created.sequenceOrder}`);
        }}
        onUpdate={async (reqId, body) => {
          const updated = await updateMutation.mutateAsync({
            planId,
            revId,
            opId: operation.id,
            reqId,
            body,
          });
          toast.success(`Updated tool requirement #${updated.sequenceOrder}`);
        }}
      />

      <ToolRequirementDetailDialog
        requirement={viewingReq}
        onOpenChange={(open) => {
          if (!open) setViewingReq(null);
        }}
      />

      <DeleteToolRequirementDialog
        requirement={deletingReq}
        onOpenChange={(open) => {
          if (!open) setDeletingReq(null);
        }}
        isPending={removeMutation.isPending}
        onConfirm={async (reqId) => {
          await removeMutation.mutateAsync({
            planId,
            revId,
            opId: operation.id,
            reqId,
          });
          toast.success("Tool requirement removed");
        }}
      />
    </div>
  );
}
