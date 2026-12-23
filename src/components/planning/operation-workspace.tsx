import { useCallback, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  Info,
  Lock,
  Ruler,
  Save,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";

import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { EligibleMachinePicker } from "@/components/planning/eligible-machine-picker";
import {
  buildCreateOperationPayload,
  buildEmptyOperationForm,
  buildOperationFormFromDto,
  buildUpdateOperationPayload,
  OPERATION_CATEGORY_OPTIONS,
  validateOperationForm,
  type OperationFormFieldErrors,
  type OperationFormValues,
  type SelectedMachineValidationInput,
} from "@/components/planning/operation-form-utils";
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
import { Textarea } from "@/components/ui/textarea";
import { useErp } from "@/context/erp-context";
import {
  canAccessPlannerWorkspace,
  canWriteProductionPlans,
  normalizeProductionPlanApiError,
  productionPlanKeys,
  useAddOperationMutation,
  usePlanRevisionQuery,
  useProductionPlanQuery,
  useUpdateOperationMutation,
} from "@/hooks/use-production-plan-queries";
import { formatUomQuantity } from "@/lib/quantity-precision";
import type {
  EligibleMachineEvaluationDto,
  OperationCategory,
  PlanRevisionDetailDto,
  ProductionOperationDto,
} from "@/types/production-plans";

function makeSnapshotFromOperation(
  op: ProductionOperationDto | null,
): SelectedMachineValidationInput | null {
  if (!op?.assignedMachine) return null;
  return {
    machineCode: op.assignedMachine.machineCode,
    operationalStatus: op.assignedMachine.operationalStatus,
    archivedAt: op.assignedMachine.archivedAt,
  };
}

export function OperationWorkspace({
  mode,
  planId,
  revId,
  operationId,
}: {
  mode: "create" | "edit";
  planId: string;
  revId: string;
  operationId?: string | undefined;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated, role, authUser } = useErp();

  const canAccessWorkspace = canAccessPlannerWorkspace(role, authUser?.permissions);
  const canWritePlans = canWriteProductionPlans(role, authUser?.permissions);
  const canAuthor = canAccessWorkspace && canWritePlans;

  const planQuery = useProductionPlanQuery(planId, { enabled: canAuthor });
  const plan = planQuery.data;

  const revSummary = plan?.revisions.find((r) => r.id === revId) ?? null;
  const revisionQuery = usePlanRevisionQuery(planId, revId, {
    enabled: canAuthor && Boolean(planId && revId),
    isDraftRevision: revSummary ? revSummary.status === "DRAFT" : true,
  });

  const embeddedFallback: PlanRevisionDetailDto | null =
    plan?.currentRevision?.id === revId
      ? plan.currentRevision
      : plan?.activeReleasedRevision?.id === revId
        ? plan.activeReleasedRevision
        : null;

  const revision = revisionQuery.data ?? embeddedFallback;
  const initialOperation: ProductionOperationDto | null = useMemo(() => {
    if (mode !== "edit" || !operationId || !revision) return null;
    return revision.operations.find((op) => op.id === operationId) ?? null;
  }, [mode, operationId, revision]);

  const addOpMutation = useAddOperationMutation();
  const updateOpMutation = useUpdateOperationMutation();
  const isPending = addOpMutation.isPending || updateOpMutation.isPending;

  const initialFormBaseline = useMemo<OperationFormValues>(() => {
    if (mode === "edit" && initialOperation) {
      return buildOperationFormFromDto(initialOperation);
    }
    return buildEmptyOperationForm();
  }, [mode, initialOperation]);

  const [values, setValues] = useState<OperationFormValues>(() => initialFormBaseline);
  const [selectedSnapshot, setSelectedSnapshot] =
    useState<SelectedMachineValidationInput | null>(() =>
      mode === "edit" ? makeSnapshotFromOperation(initialOperation) : null,
    );
  const [evaluatedSelection, setEvaluatedSelection] =
    useState<EligibleMachineEvaluationDto | null>(null);
  const [fieldErrors, setFieldErrors] = useState<OperationFormFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);

  // Sync form state whenever the route parameters or fetched initial operation resolve
  useEffect(() => {
    if (mode === "edit" && initialOperation) {
      setValues(buildOperationFormFromDto(initialOperation));
      setSelectedSnapshot(makeSnapshotFromOperation(initialOperation));
    } else if (mode === "create") {
      setValues(buildEmptyOperationForm());
      setSelectedSnapshot(null);
    }
    setEvaluatedSelection(null);
    setFieldErrors({});
    setSubmitError(null);
  }, [mode, planId, revId, operationId, initialOperation]);

  const isDirty = useMemo(
    () => JSON.stringify(values) !== JSON.stringify(initialFormBaseline),
    [values, initialFormBaseline],
  );

  useEffect(() => {
    if (!isDirty || isPending) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty, isPending]);

  const effectiveSelectedMachine: SelectedMachineValidationInput | null =
    values.assignedMachineId === ""
      ? null
      : evaluatedSelection && evaluatedSelection.machineId === values.assignedMachineId
        ? {
            machineCode: evaluatedSelection.machineCode,
            operationalStatus: evaluatedSelection.operationalStatus,
            archivedAt: null,
            eligible: evaluatedSelection.eligible,
            failedReasons: evaluatedSelection.failedReasons,
          }
        : selectedSnapshot;

  const isMaintenanceMachine =
    effectiveSelectedMachine?.operationalStatus === "MAINTENANCE";
  const isBlockedMachine =
    effectiveSelectedMachine !== null &&
    (effectiveSelectedMachine.archivedAt !== null ||
      effectiveSelectedMachine.operationalStatus === "BREAKDOWN" ||
      effectiveSelectedMachine.eligible === false);
  const isCnc = values.operationCategory === "CNC_MACHINING";

  const setField = <K extends keyof OperationFormValues>(field: K, value: OperationFormValues[K]) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
    setSubmitError(null);
  };

  const handleSelectEligibleMachine = useCallback(
    (machine: EligibleMachineEvaluationDto | null) => {
      if (!machine) {
        setValues((prev) => ({
          ...prev,
          assignedMachineId: "",
          maintenanceWarningAcknowledged: false,
          maintenanceAckNotes: "",
        }));
        setSelectedSnapshot(null);
      } else {
        if (!machine.eligible || machine.operationalStatus === "BREAKDOWN") {
          return;
        }
        setValues((prev) => {
          const machineChanged = prev.assignedMachineId !== machine.machineId;
          return {
            ...prev,
            assignedMachineId: machine.machineId,
            ...(machineChanged
              ? {
                  maintenanceWarningAcknowledged: false,
                  maintenanceAckNotes: "",
                }
              : {}),
          };
        });
        setSelectedSnapshot({
          machineCode: machine.machineCode,
          operationalStatus: machine.operationalStatus,
          archivedAt: null,
          eligible: machine.eligible,
          failedReasons: machine.failedReasons,
        });
      }
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.assignedMachineId;
        delete next.maintenanceWarningAcknowledged;
        delete next.maintenanceAckNotes;
        return next;
      });
      setSubmitError(null);
    },
    [],
  );

  const navigateBackToPlan = useCallback(() => {
    void navigate({ to: "/planning/$planId", params: { planId } });
  }, [navigate, planId]);

  const handleRequestLeave = useCallback(() => {
    if (isDirty && !isPending) {
      setDiscardDialogOpen(true);
      return;
    }
    navigateBackToPlan();
  }, [isDirty, isPending, navigateBackToPlan]);

  if (!canAccessWorkspace) {
    return (
      <Unauthorized message="You do not have permission to access Production Planning operations." />
    );
  }

  if (!canWritePlans) {
    return (
      <Unauthorized message="Programmer / Planner permission is required to create or edit operations. Owner and Admin roles have read-only planning oversight." />
    );
  }

  const pageTitle = mode === "create" ? "Add Production Operation" : "Edit Production Operation";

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
          <BreadcrumbLink asChild>
            <Link to="/planning/$planId" params={{ planId }}>
              {plan?.planNumber ?? planId}
            </Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link to="/planning/$planId" params={{ planId }}>
              {revision ? `Rev v${revision.revisionNumber}` : revId}
            </Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>
            {mode === "create"
              ? "Add Operation"
              : initialOperation
                ? `Edit ${initialOperation.operationNumber}`
                : "Edit Operation"}
          </BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );

  if (!isAuthenticated) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow={breadcrumbs}
          title={pageTitle}
          actions={
            <Button asChild size="sm" variant="outline">
              <Link to="/planning/$planId" params={{ planId }}>
                <ArrowLeft className="mr-1.5 size-4" />
                Back to Plan
              </Link>
            </Button>
          }
        />
        <Section title="Authentication Required">
          <div className="p-4 text-xs text-muted-foreground">
            Sign in as an authorized Programmer / Planner to manage draft operations.
          </div>
        </Section>
      </div>
    );
  }

  if ((planQuery.isLoading || revisionQuery.isLoading) && (!plan || !revision)) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow={breadcrumbs} title={pageTitle} />
        <Section title="Loading Operation Workspace">
          <LoadingState rows={6} />
        </Section>
      </div>
    );
  }

  if (planQuery.isError || (revisionQuery.isError && !revision)) {
    const normalized = normalizeProductionPlanApiError(planQuery.error ?? revisionQuery.error);
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow={breadcrumbs}
          title={pageTitle}
          actions={
            <Button asChild size="sm" variant="outline">
              <Link to="/planning/$planId" params={{ planId }}>
                <ArrowLeft className="mr-1.5 size-4" />
                Back to Plan
              </Link>
            </Button>
          }
        />
        <Section title="Unable to Load Operation Context">
          <ErrorState
            title="Could not load plan or revision"
            description={normalized.message}
            onRetry={() => {
              void planQuery.refetch();
              void revisionQuery.refetch();
            }}
          />
        </Section>
      </div>
    );
  }

  if (!plan || !revision) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow={breadcrumbs}
          title={pageTitle}
          actions={
            <Button asChild size="sm" variant="outline">
              <Link to="/planning/$planId" params={{ planId }}>
                <ArrowLeft className="mr-1.5 size-4" />
                Back to Plan
              </Link>
            </Button>
          }
        />
        <Section title="Plan Revision Not Found">
          <EmptyState
            title="Requested revision does not exist"
            description="Return to the Production Plan detail page and select an active draft revision."
            action={
              <Button asChild size="sm" variant="outline">
                <Link to="/planning/$planId" params={{ planId }}>
                  Back to Plan
                </Link>
              </Button>
            }
          />
        </Section>
      </div>
    );
  }

  if (mode === "edit" && !initialOperation) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow={breadcrumbs}
          title={pageTitle}
          actions={
            <Button asChild size="sm" variant="outline">
              <Link to="/planning/$planId" params={{ planId }}>
                <ArrowLeft className="mr-1.5 size-4" />
                Back to Plan
              </Link>
            </Button>
          }
        />
        <Section title="Operation Not Found">
          <EmptyState
            title="Requested operation does not exist in this revision"
            description="It may have been removed or belongs to another revision."
            action={
              <Button asChild size="sm" variant="outline">
                <Link to="/planning/$planId" params={{ planId }}>
                  Back to Plan
                </Link>
              </Button>
            }
          />
        </Section>
      </div>
    );
  }

  const part = plan.workOrderPart;
  const uom = part.unitOfMeasure;
  const requiredQtyLabel = formatUomQuantity(part.requiredQuantity, uom) ?? part.requiredQuantity;
  const plannedQtyLabel = formatUomQuantity(revision.plannedQuantity, uom) ?? revision.plannedQuantity;
  const isDraftRevision = revision.status === "DRAFT" && plan.status !== "CANCELLED";

  if (!isDraftRevision) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow={breadcrumbs}
          title={pageTitle}
          description={`WO ${part.workOrderNumber} · Pos #${part.positionNumber} · ${part.partNumber} (${part.partName})`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="font-mono text-xs">
                {plan.planNumber} · Rev v{revision.revisionNumber}
              </Badge>
              <StatusBadge status={revision.status} />
              <Button asChild size="sm" variant="outline">
                <Link to="/planning/$planId" params={{ planId }}>
                  <ArrowLeft className="mr-1.5 size-4" />
                  Back to Plan
                </Link>
              </Button>
            </div>
          }
        />

        <Alert className="bg-muted/40">
          <Lock className="size-4" />
          <AlertTitle className="text-xs font-semibold">Revision Is Immutable</AlertTitle>
          <AlertDescription className="text-xs">
            {plan.status === "CANCELLED" || revision.status === "CANCELLED"
              ? `Revision v${revision.revisionNumber} is CANCELLED and cannot be modified.`
              : `Revision v${revision.revisionNumber} is ${revision.status}. Operations can only be created or edited on an open DRAFT revision.`}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    const errors = validateOperationForm({
      values,
      selectedMachine: effectiveSelectedMachine,
    });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSubmitError("Resolve the highlighted fields before saving this operation.");
      return;
    }

    setFieldErrors({});
    setSubmitError(null);

    try {
      if (mode === "create") {
        const created = await addOpMutation.mutateAsync({
          planId,
          revId,
          body: buildCreateOperationPayload(values),
        });
        toast.success(`Added operation ${created.operationNumber}`);
      } else if (mode === "edit" && initialOperation) {
        const updated = await updateOpMutation.mutateAsync({
          planId,
          revId,
          opId: initialOperation.id,
          body: buildUpdateOperationPayload(values),
        });
        toast.success(`Updated operation ${updated.operationNumber}`);
      }
      navigateBackToPlan();
    } catch (err) {
      const normalized = normalizeProductionPlanApiError(err);
      const mapped: OperationFormFieldErrors = {};
      for (const [key, messages] of Object.entries(normalized.fieldErrors)) {
        if (messages[0]) {
          mapped[key as keyof OperationFormValues] = messages[0];
        }
      }
      setFieldErrors(mapped);
      setSubmitError(normalized.message);
      toast.error(normalized.message);
      if (normalized.category === "conflict") {
        void queryClient.invalidateQueries({
          queryKey: productionPlanKeys.eligibleMachinesRoot(planId, revId),
        });
      }
    }
  }

  const hasWorkpieceOverrides =
    Boolean(values.workpieceLengthMm.trim()) ||
    Boolean(values.workpieceWidthMm.trim()) ||
    Boolean(values.workpieceHeightMm.trim()) ||
    Boolean(values.workpieceWeightKg.trim());

  const assignedDisplayName =
    evaluatedSelection && evaluatedSelection.machineId === values.assignedMachineId
      ? `${evaluatedSelection.machineCode} · ${evaluatedSelection.machineName}`
      : initialOperation?.assignedMachine &&
          initialOperation.assignedMachine.id === values.assignedMachineId
        ? `${initialOperation.assignedMachine.machineCode} · ${initialOperation.assignedMachine.machineName}`
        : null;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <PageHeader
        eyebrow={breadcrumbs}
        title={pageTitle}
        description={`WO ${part.workOrderNumber} · Pos #${part.positionNumber} · ${part.partNumber} (${part.partName}) · Req ${requiredQtyLabel} ${uom} · Planned ${plannedQtyLabel} ${uom}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="font-mono text-xs">
              {plan.planNumber} · Rev v{revision.revisionNumber}
            </Badge>
            <StatusBadge status={revision.status} />
            {isDirty && (
              <Badge variant="outline" className="border-warning/50 bg-warning/10 text-xs text-warning">
                Unsaved changes
              </Badge>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isPending}
              onClick={handleRequestLeave}
            >
              <ArrowLeft className="mr-1.5 size-4" />
              Back to Plan
            </Button>
          </div>
        }
      />

      {submitError && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertTitle className="text-xs font-semibold">Cannot save operation</AlertTitle>
          <AlertDescription className="text-xs">{submitError}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Left Main Engineering Column */}
        <div className="min-w-0 space-y-5">
          {/* 1. Operation Details */}
          <Section
            title="Operation Details & Timing"
            description="Define sequence number, manufacturing category, setup/cycle timing, and operator instructions."
          >
            <div className="space-y-4 p-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="op-number">Operation Number (optional)</Label>
                  <Input
                    id="op-number"
                    name="operationNumber"
                    placeholder="Auto (e.g. OP-010)"
                    value={values.operationNumber}
                    onChange={(e) => setField("operationNumber", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.operationNumber)}
                  />
                  {fieldErrors.operationNumber && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.operationNumber}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="op-category">Operation Category *</Label>
                  <Select
                    value={values.operationCategory}
                    onValueChange={(value) => setField("operationCategory", value as OperationCategory)}
                  >
                    <SelectTrigger id="op-category" aria-label="Operation Category">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {OPERATION_CATEGORY_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">
                    {
                      OPERATION_CATEGORY_OPTIONS.find((o) => o.value === values.operationCategory)
                        ?.hint
                    }
                  </p>
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <Label htmlFor="op-name">Operation Name *</Label>
                  <Input
                    id="op-name"
                    name="operationName"
                    placeholder="e.g. OP-010 CNC Rough Milling & Bore"
                    value={values.operationName}
                    onChange={(e) => setField("operationName", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.operationName)}
                  />
                  {fieldErrors.operationName && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.operationName}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="op-setup-mins">Estimated Setup Minutes *</Label>
                  <Input
                    id="op-setup-mins"
                    name="estimatedSetupMinutes"
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={values.estimatedSetupMinutes}
                    onChange={(e) => setField("estimatedSetupMinutes", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.estimatedSetupMinutes)}
                  />
                  {fieldErrors.estimatedSetupMinutes && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.estimatedSetupMinutes}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="op-cycle-mins">Cycle Minutes per Piece *</Label>
                  <Input
                    id="op-cycle-mins"
                    name="estimatedCycleMinutesPerPiece"
                    type="text"
                    inputMode="decimal"
                    placeholder="e.g. 6.50"
                    value={values.estimatedCycleMinutesPerPiece}
                    onChange={(e) => setField("estimatedCycleMinutesPerPiece", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.estimatedCycleMinutesPerPiece)}
                  />
                  {fieldErrors.estimatedCycleMinutesPerPiece && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.estimatedCycleMinutesPerPiece}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="op-description">Description</Label>
                  <Textarea
                    id="op-description"
                    rows={3}
                    placeholder="Summary of operation scope…"
                    value={values.description}
                    onChange={(e) => setField("description", e.target.value)}
                  />
                  {fieldErrors.description && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.description}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="op-instructions">Operator / Technical Instructions</Label>
                  <Textarea
                    id="op-instructions"
                    rows={3}
                    placeholder="Datum probing, torque specs, inspection checkpoints…"
                    value={values.technicalInstructions}
                    onChange={(e) => setField("technicalInstructions", e.target.value)}
                  />
                  {fieldErrors.technicalInstructions && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.technicalInstructions}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </Section>

          {/* 2. Workpiece Dimension Overrides */}
          <Section
            title="Workpiece Dimension Overrides"
            description="Optional operation-level workpiece envelope. Blank values automatically inherit revision raw stock dimensions."
          >
            <div className="space-y-3 p-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Ruler className="size-3.5 shrink-0 text-primary" />
                <span>
                  Revision v{revision.revisionNumber} stock fallback:{" "}
                  <span className="tabular font-mono text-foreground">
                    {revision.stockLengthMm ?? "—"} × {revision.stockWidthMm ?? "—"} ×{" "}
                    {revision.stockHeightMm ?? "—"} mm · Wt {revision.stockWeightKg ?? "—"} kg
                  </span>
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1">
                  <Label htmlFor="op-wp-length" className="text-xs">
                    Length (mm)
                  </Label>
                  <Input
                    id="op-wp-length"
                    inputMode="decimal"
                    placeholder={revision.stockLengthMm ?? "Inherit"}
                    value={values.workpieceLengthMm}
                    onChange={(e) => setField("workpieceLengthMm", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.workpieceLengthMm)}
                  />
                  {fieldErrors.workpieceLengthMm && (
                    <p className="text-[11px] font-medium text-destructive">
                      {fieldErrors.workpieceLengthMm}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="op-wp-width" className="text-xs">
                    Width (mm)
                  </Label>
                  <Input
                    id="op-wp-width"
                    inputMode="decimal"
                    placeholder={revision.stockWidthMm ?? "Inherit"}
                    value={values.workpieceWidthMm}
                    onChange={(e) => setField("workpieceWidthMm", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.workpieceWidthMm)}
                  />
                  {fieldErrors.workpieceWidthMm && (
                    <p className="text-[11px] font-medium text-destructive">
                      {fieldErrors.workpieceWidthMm}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="op-wp-height" className="text-xs">
                    Height (mm)
                  </Label>
                  <Input
                    id="op-wp-height"
                    inputMode="decimal"
                    placeholder={revision.stockHeightMm ?? "Inherit"}
                    value={values.workpieceHeightMm}
                    onChange={(e) => setField("workpieceHeightMm", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.workpieceHeightMm)}
                  />
                  {fieldErrors.workpieceHeightMm && (
                    <p className="text-[11px] font-medium text-destructive">
                      {fieldErrors.workpieceHeightMm}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="op-wp-weight" className="text-xs">
                    Weight (kg)
                  </Label>
                  <Input
                    id="op-wp-weight"
                    inputMode="decimal"
                    placeholder={revision.stockWeightKg ?? "Inherit"}
                    value={values.workpieceWeightKg}
                    onChange={(e) => setField("workpieceWeightKg", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.workpieceWeightKg)}
                  />
                  {fieldErrors.workpieceWeightKg && (
                    <p className="text-[11px] font-medium text-destructive">
                      {fieldErrors.workpieceWeightKg}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </Section>

          {/* 3. Eligible Machine Picker */}
          <Section
            title="Machine Eligibility & Assignment"
            description="Evaluate eligible machines against workpiece envelope, clearances, ATC capacity, coolant, and operational status."
          >
            <div className="space-y-3 p-4">
              <EligibleMachinePicker
                planId={planId}
                revId={revId}
                operationId={mode === "edit" ? initialOperation?.id : undefined}
                workpieceLengthMm={values.workpieceLengthMm}
                workpieceWidthMm={values.workpieceWidthMm}
                workpieceHeightMm={values.workpieceHeightMm}
                workpieceWeightKg={values.workpieceWeightKg}
                selectedMachineId={values.assignedMachineId}
                initialAssignedMachine={initialOperation?.assignedMachine}
                enabled={true}
                layout="workspace"
                onSelectMachine={handleSelectEligibleMachine}
                onEvaluatedSelectionChange={setEvaluatedSelection}
              />

              {fieldErrors.assignedMachineId && (
                <p className="text-xs font-medium text-destructive">
                  {fieldErrors.assignedMachineId}
                </p>
              )}

              {isBlockedMachine && (
                <Alert variant="destructive">
                  <AlertTriangle className="size-4" />
                  <AlertDescription className="text-xs">
                    Selected machine cannot be saved (ineligible, in BREAKDOWN status, or archived).
                  </AlertDescription>
                </Alert>
              )}

              {isMaintenanceMachine && effectiveSelectedMachine && (
                <div className="space-y-2.5 rounded-md border border-warning/40 bg-warning/5 p-3">
                  <div className="flex items-start gap-2 text-xs text-warning">
                    <Wrench className="mt-0.5 size-4 shrink-0" />
                    <span>
                      <strong>{effectiveSelectedMachine.machineCode}</strong> is currently in{" "}
                      <strong>MAINTENANCE</strong> status. Explicit acknowledgement and non-empty
                      notes are required before saving.
                    </span>
                  </div>

                  <div className="flex items-start gap-2">
                    <Checkbox
                      id="op-maint-ack"
                      checked={values.maintenanceWarningAcknowledged}
                      onCheckedChange={(checked) =>
                        setField("maintenanceWarningAcknowledged", checked === true)
                      }
                    />
                    <Label htmlFor="op-maint-ack" className="cursor-pointer text-xs font-medium">
                      Acknowledge maintenance warning and confirm scheduling suitability
                    </Label>
                  </div>
                  {fieldErrors.maintenanceWarningAcknowledged && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.maintenanceWarningAcknowledged}
                    </p>
                  )}

                  <div className="space-y-1">
                    <Label htmlFor="op-maint-notes" className="text-xs">
                      Maintenance Acknowledgement Notes *
                    </Label>
                    <Textarea
                      id="op-maint-notes"
                      rows={2}
                      placeholder="e.g. Scheduled spindle calibration finishes before batch start"
                      value={values.maintenanceAckNotes}
                      onChange={(e) => setField("maintenanceAckNotes", e.target.value)}
                      aria-invalid={Boolean(fieldErrors.maintenanceAckNotes)}
                    />
                    {fieldErrors.maintenanceAckNotes && (
                      <p className="text-xs font-medium text-destructive">
                        {fieldErrors.maintenanceAckNotes}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </Section>

          {/* 4. CNC Program Reference */}
          <Section
            title="CNC Program Reference"
            description={
              isCnc
                ? "Program number is required before revision release for CNC machining operations."
                : "Optional for NON_CNC_MANUAL operations."
            }
          >
            <div className="space-y-3 p-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="op-prog-num" className="text-xs">
                    Program Number {isCnc ? "(release req.)" : "(optional)"}
                  </Label>
                  <Input
                    id="op-prog-num"
                    placeholder="e.g. O4102"
                    value={values.cncProgramNumber}
                    onChange={(e) => setField("cncProgramNumber", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.cncProgramNumber)}
                  />
                  {fieldErrors.cncProgramNumber && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.cncProgramNumber}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="op-prog-rev" className="text-xs">
                    Program Revision
                  </Label>
                  <Input
                    id="op-prog-rev"
                    placeholder="e.g. R1"
                    value={values.cncProgramRevision}
                    onChange={(e) => setField("cncProgramRevision", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.cncProgramRevision)}
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="op-prog-ref" className="text-xs">
                    CAM / File Reference
                  </Label>
                  <Input
                    id="op-prog-ref"
                    placeholder="e.g. CAM/HYD-500/OP10.nc"
                    value={values.cncProgramReference}
                    onChange={(e) => setField("cncProgramReference", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.cncProgramReference)}
                  />
                </div>
              </div>
            </div>
          </Section>
        </div>

        {/* Right Compact Summary & Actions Column */}
        <aside className="space-y-4 self-start xl:sticky xl:top-16">
          <Section title="Operation Readiness">
            <div className="space-y-3 p-4 text-xs">
              <div className="rounded-md border bg-muted/20 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-muted-foreground">Category</span>
                  <Badge variant="outline" className="text-[11px]">
                    {isCnc ? "CNC Machining" : "Manual / Non-CNC"}
                  </Badge>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="font-medium text-muted-foreground">Assigned Machine</span>
                  {effectiveSelectedMachine ? (
                    <span className="inline-flex items-center gap-1.5 font-mono font-semibold">
                      {effectiveSelectedMachine.machineCode}
                      <StatusBadge status={effectiveSelectedMachine.operationalStatus} />
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Unassigned</span>
                  )}
                </div>
                {assignedDisplayName && (
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">
                    {assignedDisplayName}
                  </p>
                )}
              </div>

              <ul className="space-y-2 text-[11px]">
                <li className="flex items-center gap-2">
                  {values.operationName.trim() && values.estimatedCycleMinutesPerPiece.trim() ? (
                    <CheckCircle2 className="size-3.5 shrink-0 text-success" />
                  ) : (
                    <Info className="size-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span>Operation name &amp; cycle timing</span>
                </li>
                <li className="flex items-center gap-2">
                  {values.assignedMachineId ? (
                    isBlockedMachine ? (
                      <AlertTriangle className="size-3.5 shrink-0 text-destructive" />
                    ) : isMaintenanceMachine &&
                      (!values.maintenanceWarningAcknowledged ||
                        !values.maintenanceAckNotes.trim()) ? (
                      <Wrench className="size-3.5 shrink-0 text-warning" />
                    ) : (
                      <CheckCircle2 className="size-3.5 shrink-0 text-success" />
                    )
                  ) : (
                    <Info className="size-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span>
                    {isBlockedMachine
                      ? "Assigned machine is ineligible or unavailable"
                      : isMaintenanceMachine
                        ? "Maintenance warning ack & notes required"
                        : values.assignedMachineId
                          ? "Machine eligible & ready"
                          : "Machine unassigned (required before release)"}
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Cpu className="size-3.5 shrink-0 text-muted-foreground" />
                  <span>
                    {isCnc
                      ? values.cncProgramNumber.trim()
                        ? `CNC Program ${values.cncProgramNumber.trim()}`
                        : "CNC program # required before release"
                      : "CNC program optional (manual op)"}
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Ruler className="size-3.5 shrink-0 text-muted-foreground" />
                  <span>
                    {hasWorkpieceOverrides
                      ? "Custom workpiece envelope active"
                      : "Inheriting revision stock dimensions"}
                  </span>
                </li>
              </ul>

              <div className="flex flex-col gap-2 border-t pt-3">
                <Button
                  type="submit"
                  disabled={isPending || isBlockedMachine}
                  className="w-full"
                >
                  <Save className="mr-1.5 size-4" />
                  {isPending
                    ? mode === "create"
                      ? "Adding Operation…"
                      : "Saving Operation…"
                    : mode === "create"
                      ? "Add Operation"
                      : "Save Operation"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  className="w-full"
                  onClick={handleRequestLeave}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </Section>

          <Section title="Work Order Part Context">
            <dl className="divide-y px-4 py-1 text-xs">
              <DetailRow label="Work Order">
                <span className="font-mono">{part.workOrderNumber}</span>
              </DetailRow>
              <DetailRow label="Position / Part">
                <span>
                  #{part.positionNumber} · <span className="font-mono">{part.partNumber}</span>
                </span>
              </DetailRow>
              <DetailRow label="Part Name">{part.partName}</DetailRow>
              <DetailRow label="Material">{part.material}</DetailRow>
              <DetailRow label="Due Date">
                <span className="tabular">{part.dueDate}</span>
              </DetailRow>
              <DetailRow label="Required Qty">
                <span className="tabular">
                  {requiredQtyLabel} {uom}
                </span>
              </DetailRow>
              <DetailRow label="Planned Qty">
                <span className="tabular">
                  {plannedQtyLabel} {uom}
                </span>
              </DetailRow>
            </dl>
          </Section>
        </aside>
      </div>

      <Dialog open={discardDialogOpen} onOpenChange={setDiscardDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Discard unsaved operation changes?</DialogTitle>
            <DialogDescription>
              You have unsaved edits on this operation form. Returning to the Production Plan page
              will discard those changes.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDiscardDialogOpen(false)}
            >
              Keep Editing
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setDiscardDialogOpen(false);
                navigateBackToPlan();
              }}
            >
              Discard &amp; Return to Plan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}
