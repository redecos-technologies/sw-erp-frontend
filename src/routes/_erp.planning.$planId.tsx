import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  GitBranchPlus,
  Layers,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import {
  AbandonDraftRevisionDialog,
  CancelProductionPlanDialog,
  CreatePlanRevisionDialog,
} from "@/components/planning/plan-lifecycle-dialogs";
import { PlanAuditHistorySection } from "@/components/planning/plan-audit-history";
import { PlanOperationsSection } from "@/components/planning/plan-operations-section";
import { PlanProductionBatchesSection } from "@/components/planning/plan-production-batches-section";
import { PlanRevisionEditorForm } from "@/components/planning/plan-revision-editor-form";
import { PlanRevisionHistory } from "@/components/planning/plan-revision-history";
import { RevisionReadinessAndReleasePanel } from "@/components/planning/plan-validation-release-panel";
import {
  buildFormValuesFromRevision,
  buildUpdateRevisionPayload,
  validateRevisionForm,
  type RevisionFormFieldErrors,
  type RevisionFormValues,
} from "@/components/planning/revision-form-utils";
import { WorkOrderPartContextSection } from "@/components/planning/work-order-part-context";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { useErp } from "@/context/erp-context";
import {
  canAccessPlannerWorkspace,
  canWriteProductionPlans,
  normalizeProductionPlanApiError,
  useAbandonDraftPlanRevisionMutation,
  useCancelProductionPlanMutation,
  useCreatePlanRevisionMutation,
  usePlanRevisionQuery,
  usePlanRevisionsQuery,
  useProductionPlanQuery,
  useUpdatePlanRevisionMutation,
} from "@/hooks/use-production-plan-queries";
import { formatUomQuantity } from "@/lib/quantity-precision";
import type { PlanRevisionDetailDto } from "@/types/production-plans";

export const Route = createFileRoute("/_erp/planning/$planId")({
  component: ProductionPlanDetailPage,
});

function ProductionPlanDetailPage() {
  const { planId } = Route.useParams();
  const { isAuthenticated, role, authUser } = useErp();

  const canAccessWorkspace = canAccessPlannerWorkspace(role, authUser?.permissions);
  const canWritePlans = canWriteProductionPlans(role, authUser?.permissions);

  const planQuery = useProductionPlanQuery(planId, { enabled: canAccessWorkspace });
  const revisionsQuery = usePlanRevisionsQuery(planId, { enabled: canAccessWorkspace });

  const plan = planQuery.data;
  const revisions = revisionsQuery.data ?? plan?.revisions ?? [];

  const [selectedRevisionId, setSelectedRevisionId] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<RevisionFormValues | null>(null);
  const [fieldErrors, setFieldErrors] = useState<RevisionFormFieldErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  const [createRevOpen, setCreateRevOpen] = useState(false);
  const [abandonDraftOpen, setAbandonDraftOpen] = useState(false);
  const [cancelPlanOpen, setCancelPlanOpen] = useState(false);
  const [opFocusTarget, setOpFocusTarget] = useState<{
    operationId?: string | undefined;
    toolRequirementId?: string | undefined;
    expandTools?: boolean | undefined;
    nonce: number;
  } | null>(null);

  const createRevisionMutation = useCreatePlanRevisionMutation();
  const updateRevisionMutation = useUpdatePlanRevisionMutation();
  const abandonDraftMutation = useAbandonDraftPlanRevisionMutation();
  const cancelPlanMutation = useCancelProductionPlanMutation();

  // Keep selectedRevisionId synchronized with current/active revisions when plan first loads or resets
  useEffect(() => {
    if (!plan) return;
    const stillExists =
      selectedRevisionId !== null && revisions.some((r) => r.id === selectedRevisionId);
    if (!stillExists) {
      setSelectedRevisionId(
        plan.currentRevisionId ?? plan.activeReleasedRevisionId ?? revisions[0]?.id ?? null,
      );
    }
  }, [plan, revisions, selectedRevisionId]);

  const effectiveRevisionId =
    selectedRevisionId ??
    plan?.currentRevisionId ??
    plan?.activeReleasedRevisionId ??
    revisions[0]?.id ??
    "";

  const selectedSummary = revisions.find((r) => r.id === effectiveRevisionId) ?? null;

  const revisionQuery = usePlanRevisionQuery(planId, effectiveRevisionId, {
    enabled: canAccessWorkspace && Boolean(effectiveRevisionId),
    isDraftRevision: selectedSummary?.status === "DRAFT",
  });

  const embeddedFallback: PlanRevisionDetailDto | null =
    plan?.currentRevision?.id === effectiveRevisionId
      ? plan.currentRevision
      : plan?.activeReleasedRevision?.id === effectiveRevisionId
        ? plan.activeReleasedRevision
        : null;

  const selectedRevision = revisionQuery.data ?? embeddedFallback;

  useEffect(() => {
    if (!selectedRevision || !plan) return;
    setFormValues(buildFormValuesFromRevision(selectedRevision, plan.workOrderPart.unitOfMeasure));
    setFieldErrors({});
    setSaveError(null);
  }, [selectedRevision, plan]);

  if (!canAccessWorkspace) {
    return (
      <Unauthorized message="You do not have permission to access Production Plan details." />
    );
  }

  const breadcrumbs = (
    <Breadcrumb>
      <BreadcrumbList className="text-xs">
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link to="/planning">Production Planning</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>{plan?.planNumber ?? "Plan Detail"}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );

  if (!isAuthenticated) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow={breadcrumbs}
          title="Production Plan Detail"
          actions={
            <Button asChild size="sm" variant="outline">
              <Link to="/planning">
                <ArrowLeft className="mr-1.5 size-4" />
                Back to Queue
              </Link>
            </Button>
          }
        />
        <Section
          title="Authentication Required"
          description="Sign in to view production plan details and revision history."
        >
          <div className="p-4 text-xs text-muted-foreground">
            Your ERP session is not active. Re-authenticate to inspect this production plan.
          </div>
        </Section>
      </div>
    );
  }

  if (planQuery.isLoading) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow={breadcrumbs} title="Loading Production Plan…" />
        <Section title="Production Plan">
          <LoadingState rows={6} />
        </Section>
      </div>
    );
  }

  if (planQuery.isError) {
    const normalized = normalizeProductionPlanApiError(planQuery.error);
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow={breadcrumbs}
          title="Production Plan Unavailable"
          actions={
            <Button asChild size="sm" variant="outline">
              <Link to="/planning">
                <ArrowLeft className="mr-1.5 size-4" />
                Back to Queue
              </Link>
            </Button>
          }
        />
        <Section title="Error Loading Production Plan">
          <ErrorState
            title="Could not load production plan"
            description={normalized.message}
            onRetry={() => void planQuery.refetch()}
          />
        </Section>
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow={breadcrumbs} title="Production Plan Not Found" />
        <Section title="Not Found">
          <EmptyState
            title="Production plan not found"
            description="The requested production plan does not exist in this workspace."
            action={
              <Button asChild size="sm" variant="outline">
                <Link to="/planning">Return to Planning Queue</Link>
              </Button>
            }
          />
        </Section>
      </div>
    );
  }

  const part = plan.workOrderPart;
  const uom = part.unitOfMeasure;
  const committedFormatted =
    formatUomQuantity(plan.committedBatchQuantity, uom) ?? plan.committedBatchQuantity;
  const remainingFormatted = formatUomQuantity(plan.remainingUncommittedQuantity, uom);
  const draftRevisionSummary = revisions.find((r) => r.status === "DRAFT") ?? null;
  const maxRevisionNumber = revisions.reduce((max, r) => Math.max(max, r.revisionNumber), 1);

  const canCreateRevision =
    canWritePlans &&
    plan.status === "RELEASED" &&
    Boolean(plan.activeReleasedRevision) &&
    !draftRevisionSummary;

  const canAbandonSelectedDraft =
    canWritePlans &&
    plan.status !== "CANCELLED" &&
    selectedRevision?.status === "DRAFT" &&
    Boolean(plan.activeReleasedRevisionId) &&
    Boolean(plan.activeReleasedRevision);

  const canCancelPlan = canWritePlans && plan.status !== "CANCELLED";

  const isSelectedEditable =
    canWritePlans && plan.status !== "CANCELLED" && selectedRevision?.status === "DRAFT";

  const getReadOnlyBanner = (): string | null => {
    if (!selectedRevision) return null;
    if (selectedRevision.status === "RELEASED") {
      return `Revision v${selectedRevision.revisionNumber} is RELEASED and immutable. Create a new revision to change planned quantity or raw stock specifications; existing batches remain pinned to their original revision.`;
    }
    if (selectedRevision.status === "SUPERSEDED") {
      return `Revision v${selectedRevision.revisionNumber} is SUPERSEDED and preserved as a historical record.`;
    }
    if (selectedRevision.status === "CANCELLED" || plan.status === "CANCELLED") {
      return `Revision v${selectedRevision.revisionNumber} is CANCELLED and cannot be modified.`;
    }
    if (!canWritePlans) {
      return "Read-only access. Programmer / Planner permission is required to edit draft revisions.";
    }
    return null;
  };

  async function handleSaveDraft(event: React.FormEvent) {
    event.preventDefault();
    if (!plan || !selectedRevision || !formValues || !isSelectedEditable) return;

    const clientErrors = validateRevisionForm({
      values: formValues,
      requiredQuantity: part.requiredQuantity,
      committedBatchQuantity: plan.committedBatchQuantity,
      unitOfMeasure: uom,
    });
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setSaveError("Resolve the highlighted fields before saving draft changes.");
      return;
    }

    setFieldErrors({});
    setSaveError(null);

    try {
      const payload = buildUpdateRevisionPayload(
        formValues,
        uom,
        selectedRevision.revisionNumber > 1,
      );
      await updateRevisionMutation.mutateAsync({
        planId: plan.id,
        revId: selectedRevision.id,
        body: payload,
      });
      toast.success(`Saved Draft Revision v${selectedRevision.revisionNumber}`);
    } catch (err) {
      const normalized = normalizeProductionPlanApiError(err);
      const mappedFieldErrors: RevisionFormFieldErrors = {};
      for (const [key, messages] of Object.entries(normalized.fieldErrors)) {
        if (messages[0]) {
          mappedFieldErrors[key as keyof RevisionFormValues] = messages[0];
        }
      }
      setFieldErrors(mappedFieldErrors);
      setSaveError(normalized.message);
      toast.error(normalized.message);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={breadcrumbs}
        title={`${plan.planNumber} · ${part.partNumber}`}
        description={`${part.workOrderNumber} Pos #${part.positionNumber} · ${part.partName ?? part.material}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canCreateRevision && (
              <Button type="button" size="sm" onClick={() => setCreateRevOpen(true)}>
                <GitBranchPlus className="mr-1.5 size-4" />
                Create New Revision
              </Button>
            )}
            {canAbandonSelectedDraft && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setAbandonDraftOpen(true)}
              >
                <Trash2 className="mr-1.5 size-4" />
                Abandon Draft v{selectedRevision?.revisionNumber}
              </Button>
            )}
            {canCancelPlan && (
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => setCancelPlanOpen(true)}
              >
                <Ban className="mr-1.5 size-4" />
                Cancel Plan
              </Button>
            )}
            <Button asChild size="sm" variant="outline">
              <Link to="/planning">
                <ArrowLeft className="mr-1.5 size-4" />
                Planning Queue
              </Link>
            </Button>
          </div>
        }
      />

      {/* Plan Status & Active vs Draft Overview Strip */}
      <Section
        title="Plan Status & Revision Overview"
        description="Tracks overall plan lifecycle, active released revision, open draft revision, and committed shop floor batches."
        actions={<StatusBadge status={plan.status} />}
      >
        <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-md border bg-muted/20 p-3">
            <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Active Released Revision
            </div>
            <div className="mt-1 flex items-center gap-2">
              {plan.activeReleasedRevision ? (
                <>
                  <span className="font-mono text-sm font-semibold">
                    Rev v{plan.activeReleasedRevision.revisionNumber}
                  </span>
                  <StatusBadge status={plan.activeReleasedRevision.status} />
                </>
              ) : (
                <span className="text-xs text-muted-foreground">Not yet released</span>
              )}
            </div>
            {plan.activeReleasedRevision && (
              <p className="tabular mt-1 text-xs text-muted-foreground">
                Planned:{" "}
                {formatUomQuantity(plan.activeReleasedRevision.plannedQuantity, uom) ??
                  plan.activeReleasedRevision.plannedQuantity}{" "}
                {uom}
              </p>
            )}
          </div>

          <div className="rounded-md border bg-muted/20 p-3">
            <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Current Revision
            </div>
            <div className="mt-1 flex items-center gap-2">
              {plan.currentRevision ? (
                <>
                  <span className="font-mono text-sm font-semibold">
                    Rev v{plan.currentRevision.revisionNumber}
                  </span>
                  <StatusBadge status={plan.currentRevision.status} />
                </>
              ) : (
                <span className="text-xs text-muted-foreground">—</span>
              )}
            </div>
            {plan.currentRevision && (
              <p className="tabular mt-1 text-xs text-muted-foreground">
                Planned:{" "}
                {formatUomQuantity(plan.currentRevision.plannedQuantity, uom) ??
                  plan.currentRevision.plannedQuantity}{" "}
                {uom}
              </p>
            )}
          </div>

          <div className="rounded-md border bg-muted/20 p-3">
            <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Committed Batches
            </div>
            <div className="tabular mt-1 text-sm font-semibold">
              {committedFormatted} {uom}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {plan.batches.length} {plan.batches.length === 1 ? "batch" : "batches"} pinned to
              released revisions
            </p>
          </div>

          <div className="rounded-md border bg-muted/20 p-3">
            <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Remaining Uncommitted
            </div>
            <div className="tabular mt-1 text-sm font-semibold">
              {remainingFormatted !== null ? `${remainingFormatted} ${uom}` : "—"}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {plan.status === "REVISION_IN_PROGRESS"
                ? "Active released revision can still issue batches"
                : "Available on active released revision"}
            </p>
          </div>
        </div>

        {plan.status === "REVISION_IN_PROGRESS" &&
          plan.activeReleasedRevision &&
          draftRevisionSummary && (
            <div className="border-t px-4 py-3">
              <Alert className="bg-muted/30">
                <CheckCircle2 className="size-4" />
                <AlertTitle className="text-xs font-semibold">
                  Revision in progress (Draft Rev v{draftRevisionSummary.revisionNumber} alongside
                  Active Rev v{plan.activeReleasedRevision.revisionNumber})
                </AlertTitle>
                <AlertDescription className="text-xs text-muted-foreground">
                  Existing batches remain linked to Rev v
                  {plan.activeReleasedRevision.revisionNumber} until Rev v
                  {draftRevisionSummary.revisionNumber} is validated and released.
                </AlertDescription>
              </Alert>
            </div>
          )}
      </Section>

      <WorkOrderPartContextSection
        part={part}
        committedBatchQuantity={plan.committedBatchQuantity}
      />

      {/* Stage 3D Part 2E — Revision Readiness, Backend Validation & Release */}
      {selectedRevision && (
        <RevisionReadinessAndReleasePanel
          plan={plan}
          revision={selectedRevision}
          canWritePlans={canWritePlans}
          onNavigateToRevisionEditor={() => {
            document.getElementById("plan-revision-editor-section")?.scrollIntoView?.({
              behavior: "smooth",
              block: "start",
            });
          }}
          onNavigateToOperationsSection={() => {
            document.getElementById("plan-operations-section")?.scrollIntoView?.({
              behavior: "smooth",
              block: "start",
            });
          }}
          onNavigateToOperation={(operationId) => {
            setOpFocusTarget({ operationId, expandTools: false, nonce: Date.now() });
          }}
          onNavigateToToolRequirement={(operationId, toolRequirementId) => {
            setOpFocusTarget({
              operationId,
              toolRequirementId,
              expandTools: true,
              nonce: Date.now(),
            });
          }}
        />
      )}

      <PlanRevisionHistory
        revisions={revisions}
        selectedRevisionId={effectiveRevisionId || null}
        activeReleasedRevisionId={plan.activeReleasedRevisionId}
        currentRevisionId={plan.currentRevisionId}
        unitOfMeasure={uom}
        onSelectRevision={(revId) => setSelectedRevisionId(revId)}
      />

      {/* Selected Revision Detail / Draft Editor */}
      <div id="plan-revision-editor-section">
        <Section
        title={
          selectedRevision
            ? `Revision v${selectedRevision.revisionNumber} Specification`
            : "Revision Specification"
        }
        description={
          selectedRevision
            ? `${selectedRevision.operationCount} ${selectedRevision.operationCount === 1 ? "operation" : "operations"} · ${isSelectedEditable ? "Editable DRAFT revision" : "Immutable revision view"}`
            : "Select a revision from Revision History above"
        }
        actions={
          selectedRevision && (
            <div className="flex items-center gap-1.5">
              {selectedRevision.id === plan.activeReleasedRevisionId && (
                <Badge variant="outline" className="text-[10px] text-primary">
                  Active Released
                </Badge>
              )}
              <StatusBadge status={selectedRevision.status} />
            </div>
          )
        }
      >
        {revisionQuery.isLoading && !selectedRevision ? (
          <LoadingState rows={5} />
        ) : revisionQuery.isError && !selectedRevision ? (
          <ErrorState
            title="Could not load revision details"
            description={normalizeProductionPlanApiError(revisionQuery.error).message}
            onRetry={() => void revisionQuery.refetch()}
          />
        ) : !selectedRevision || !formValues ? (
          <EmptyState
            title="No revision selected"
            description="Select a revision from the Revision History table to inspect its planned quantity and raw stock specs."
          />
        ) : (
          <>
            {saveError && (
              <div className="px-4 pt-4">
                <Alert variant="destructive">
                  <AlertTriangle className="size-4" />
                  <AlertTitle className="text-xs font-semibold">Could not save revision</AlertTitle>
                  <AlertDescription className="text-xs">{saveError}</AlertDescription>
                </Alert>
              </div>
            )}

            <PlanRevisionEditorForm
              values={formValues}
              onChange={(next) => {
                setFormValues(next);
                setFieldErrors({});
                setSaveError(null);
              }}
              fieldErrors={fieldErrors}
              requiredQuantity={part.requiredQuantity}
              committedBatchQuantity={plan.committedBatchQuantity}
              unitOfMeasure={uom}
              readOnly={!isSelectedEditable || updateRevisionMutation.isPending}
              readOnlyBanner={getReadOnlyBanner()}
              showChangeReason={selectedRevision.revisionNumber > 1}
              onSubmit={handleSaveDraft}
              footerActions={
                isSelectedEditable ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={updateRevisionMutation.isPending}
                      onClick={() => {
                        setFormValues(buildFormValuesFromRevision(selectedRevision, uom));
                        setFieldErrors({});
                        setSaveError(null);
                      }}
                    >
                      Reset Changes
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={updateRevisionMutation.isPending}
                    >
                      <Save className="mr-1.5 size-4" />
                      {updateRevisionMutation.isPending
                        ? "Saving Draft…"
                        : `Save Draft Rev v${selectedRevision.revisionNumber}`}
                    </Button>
                  </>
                ) : (
                  <span className="text-xs text-muted-foreground">
                    Revision v{selectedRevision.revisionNumber} is read-only.
                  </span>
                )
              }
            />
          </>
        )}
        </Section>
      </div>

      {/* Stage 3D Part 2B / 2C / 2D — Production Operation & Tooling Builder */}
      <div id="plan-operations-section">
        <PlanOperationsSection
          planId={plan.id}
          planStatus={plan.status}
          revision={selectedRevision}
          canWritePlans={canWritePlans}
          isLoading={revisionQuery.isLoading}
          focusTarget={opFocusTarget}
        />
      </div>

      {/* Stage 3D Part 2F — Initial Production Batch Split & Revision-Pinned History */}
      <PlanProductionBatchesSection
        plan={plan}
        selectedRevision={selectedRevision}
        canWritePlans={canWritePlans}
        onSelectRevision={(revId) => setSelectedRevisionId(revId)}
      />

      {/* Stage 3D Part 2E — Append-Only Plan Audit History */}
      <PlanAuditHistorySection auditEvents={plan.auditEvents} revisions={revisions} />

      {/* Scoped Next Phase Deferral Context */}
      <Section
        title="Operation Attachments & Downstream Execution (Next Phases)"
        description="Operation file attachments, Shop Floor execution, physical tool allocation, QC inspection, and Dispatch/Billing arrive in subsequent stages."
      >
        <div className="flex items-center gap-3 px-4 py-3 text-xs text-muted-foreground">
          <Layers className="size-4 shrink-0 text-primary" />
          <span>
            This Programmer / Planner view stops at initial PLANNED batch reservation. Shop Floor
            machine execution, tool issue/consumption, QC inspection, and Dispatch/Invoicing belong
            to downstream operational workspaces.
          </span>
        </div>
      </Section>

      {plan.activeReleasedRevision && (
        <CreatePlanRevisionDialog
          open={createRevOpen}
          onOpenChange={setCreateRevOpen}
          planNumber={plan.planNumber}
          activeReleasedRevision={plan.activeReleasedRevision}
          nextRevisionNumber={maxRevisionNumber + 1}
          requiredQuantity={part.requiredQuantity}
          committedBatchQuantity={plan.committedBatchQuantity}
          unitOfMeasure={uom}
          isPending={createRevisionMutation.isPending}
          onConfirm={async (body) => {
            const createdRev = await createRevisionMutation.mutateAsync({
              planId: plan.id,
              body,
            });
            setSelectedRevisionId(createdRev.id);
            toast.success(`Draft Revision v${createdRev.revisionNumber} created`);
          }}
        />
      )}

      {selectedRevision?.status === "DRAFT" && plan.activeReleasedRevision && (
        <AbandonDraftRevisionDialog
          open={abandonDraftOpen}
          onOpenChange={setAbandonDraftOpen}
          planNumber={plan.planNumber}
          draftRevisionNumber={selectedRevision.revisionNumber}
          activeReleasedRevisionNumber={plan.activeReleasedRevision.revisionNumber}
          isPending={abandonDraftMutation.isPending}
          onConfirm={async (body) => {
            const updatedPlan = await abandonDraftMutation.mutateAsync({
              planId: plan.id,
              revId: selectedRevision.id,
              body,
            });
            setSelectedRevisionId(updatedPlan.currentRevisionId ?? updatedPlan.activeReleasedRevisionId);
            toast.success(
              `Abandoned Draft Rev v${selectedRevision.revisionNumber}; ${plan.planNumber} restored to RELEASED`,
            );
          }}
        />
      )}

      <CancelProductionPlanDialog
        open={cancelPlanOpen}
        onOpenChange={setCancelPlanOpen}
        planNumber={plan.planNumber}
        hasActiveReleasedRevision={Boolean(plan.activeReleasedRevisionId)}
        isPending={cancelPlanMutation.isPending}
        onConfirm={async (body) => {
          const cancelled = await cancelPlanMutation.mutateAsync({
            planId: plan.id,
            body,
          });
          setSelectedRevisionId(
            cancelled.currentRevisionId ?? cancelled.activeReleasedRevisionId ?? selectedRevisionId,
          );
          toast.success(`Production plan ${plan.planNumber} cancelled`);
        }}
      />
    </div>
  );
}
