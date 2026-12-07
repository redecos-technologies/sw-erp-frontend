import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft, FolderOpen, Layers } from "lucide-react";
import { toast } from "sonner";

import { PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { PlanRevisionEditorForm } from "@/components/planning/plan-revision-editor-form";
import {
  buildCreatePlanPayload,
  buildInitialRevisionFormForPart,
  validateRevisionForm,
  type RevisionFormFieldErrors,
  type RevisionFormValues,
} from "@/components/planning/revision-form-utils";
import { WorkOrderPartContextSection } from "@/components/planning/work-order-part-context";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
  useCreateProductionPlanMutation,
  usePlanningQueuePartQuery,
} from "@/hooks/use-production-plan-queries";

export const Route = createFileRoute("/_erp/planning/new/$workOrderPartId")({
  component: CreateProductionPlanPage,
});

function CreateProductionPlanPage() {
  const { workOrderPartId } = Route.useParams();
  const navigate = useNavigate();
  const { isAuthenticated, role, authUser } = useErp();

  const canAccessWorkspace = canAccessPlannerWorkspace(role, authUser?.permissions);
  const canWritePlans = canWriteProductionPlans(role, authUser?.permissions);

  const queuePartQuery = usePlanningQueuePartQuery(workOrderPartId, {
    enabled: canAccessWorkspace && canWritePlans,
  });
  const createPlanMutation = useCreateProductionPlanMutation();

  const queueItem = queuePartQuery.data;
  const part = queueItem?.workOrderPart ?? null;

  const [formValues, setFormValues] = useState<RevisionFormValues | null>(null);
  const [fieldErrors, setFieldErrors] = useState<RevisionFormFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!part) return;
    setFormValues((prev) =>
      prev ?? buildInitialRevisionFormForPart(part.requiredQuantity, part.unitOfMeasure),
    );
  }, [part]);

  if (!canAccessWorkspace || !canWritePlans) {
    return (
      <Unauthorized message="Programmer / Planner role with planning write permission is required to create production plans." />
    );
  }

  const headerBreadcrumbs = (
    <Breadcrumb>
      <BreadcrumbList className="text-xs">
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link to="/planning">Production Planning</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>Start Planning</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );

  if (!isAuthenticated) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow={headerBreadcrumbs}
          title="Start Production Plan"
          description="Create an engineering plan and Revision 1 (DRAFT) for a released Work Order Part."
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
          description="Sign in as a Programmer / Planner to create a production plan."
        >
          <div className="p-4 text-xs text-muted-foreground">
            Your ERP session is not active. Re-authenticate to continue planning this work order part.
          </div>
        </Section>
      </div>
    );
  }

  if (queuePartQuery.isLoading) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow={headerBreadcrumbs} title="Start Production Plan" />
        <Section title="Loading Work Order Part">
          <LoadingState rows={5} />
        </Section>
      </div>
    );
  }

  if (queuePartQuery.isError) {
    const normalized = normalizeProductionPlanApiError(queuePartQuery.error);
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow={headerBreadcrumbs}
          title="Start Production Plan"
          actions={
            <Button asChild size="sm" variant="outline">
              <Link to="/planning">
                <ArrowLeft className="mr-1.5 size-4" />
                Back to Queue
              </Link>
            </Button>
          }
        />
        <Section title="Unable to Load Work Order Part">
          <ErrorState
            title="Could not load part details"
            description={normalized.message}
            onRetry={() => void queuePartQuery.refetch()}
          />
        </Section>
      </div>
    );
  }

  if (!queueItem || !part) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow={headerBreadcrumbs}
          title="Work Order Part Unavailable"
          actions={
            <Button asChild size="sm" variant="outline">
              <Link to="/planning">
                <ArrowLeft className="mr-1.5 size-4" />
                Back to Queue
              </Link>
            </Button>
          }
        />
        <Section title="Part Not Found in Released Queue">
          <EmptyState
            title="Work order part not found or not released"
            description="Only active, non-archived Work Order Parts on RELEASED Work Orders can enter production planning."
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

  if (queueItem.productionPlanId) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow={headerBreadcrumbs}
          title={`${part.workOrderNumber} · ${part.partNumber}`}
          description="One Production Plan exists per Work Order Part."
          actions={
            <Button asChild size="sm" variant="outline">
              <Link to="/planning">
                <ArrowLeft className="mr-1.5 size-4" />
                Back to Queue
              </Link>
            </Button>
          }
        />

        <Alert>
          <AlertTriangle className="size-4" />
          <AlertTitle className="flex items-center gap-2 text-sm">
            Production plan already exists
            <StatusBadge status={queueItem.planningStatus} />
          </AlertTitle>
          <AlertDescription className="mt-2 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span>
              Plan <span className="font-mono font-semibold">{queueItem.planNumber}</span> is already
              assigned to this Work Order Part. Duplicate plans cannot be created.
            </span>
            <Button asChild size="sm">
              <Link to="/planning/$planId" params={{ planId: queueItem.productionPlanId }}>
                <FolderOpen className="mr-1.5 size-3.5" />
                Open {queueItem.planNumber ?? "Plan"}
              </Link>
            </Button>
          </AlertDescription>
        </Alert>

        <WorkOrderPartContextSection
          part={part}
          committedBatchQuantity={queueItem.committedBatchQuantity}
          isOverdue={queueItem.isOverdue}
        />
      </div>
    );
  }

  const currentValues =
    formValues ?? buildInitialRevisionFormForPart(part.requiredQuantity, part.unitOfMeasure);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!part) return;

    const clientErrors = validateRevisionForm({
      values: currentValues,
      requiredQuantity: part.requiredQuantity,
      unitOfMeasure: part.unitOfMeasure,
    });
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setSubmitError("Please resolve the highlighted quantity or stock fields before creating the plan.");
      return;
    }

    setFieldErrors({});
    setSubmitError(null);

    try {
      const payload = buildCreatePlanPayload(
        part.id,
        currentValues,
        part.requiredQuantity,
        part.unitOfMeasure,
      );
      const created = await createPlanMutation.mutateAsync(payload);
      toast.success(`Production plan ${created.planNumber} (Rev v1 DRAFT) created`);
      void navigate({ to: "/planning/$planId", params: { planId: created.id } });
    } catch (err) {
      const normalized = normalizeProductionPlanApiError(err);
      const mappedFieldErrors: RevisionFormFieldErrors = {};
      for (const [key, messages] of Object.entries(normalized.fieldErrors)) {
        if (messages[0]) {
          mappedFieldErrors[key as keyof RevisionFormValues] = messages[0];
        }
      }
      setFieldErrors(mappedFieldErrors);
      setSubmitError(normalized.message);
      toast.error(normalized.message);
      if (normalized.category === "conflict") {
        void queuePartQuery.refetch();
      }
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={headerBreadcrumbs}
        title={`Start Planning · ${part.partNumber}`}
        description={`Create Production Plan & Revision 1 (DRAFT) for ${part.workOrderNumber} (Pos #${part.positionNumber}).`}
        actions={
          <Button asChild size="sm" variant="outline">
            <Link to="/planning">
              <ArrowLeft className="mr-1.5 size-4" />
              Cancel
            </Link>
          </Button>
        }
      />

      <WorkOrderPartContextSection part={part} isOverdue={queueItem.isOverdue} />

      <Section
        title="Revision 1 (DRAFT) Setup"
        description="Set planned quantity allowance and incoming raw stock specifications. Operations and machine assignment continue in Stage 3D Part 2B."
      >
        {submitError && (
          <div className="px-4 pt-4">
            <Alert variant="destructive">
              <AlertTriangle className="size-4" />
              <AlertTitle className="text-xs font-semibold">Could not create production plan</AlertTitle>
              <AlertDescription className="text-xs">{submitError}</AlertDescription>
            </Alert>
          </div>
        )}

        <PlanRevisionEditorForm
          values={currentValues}
          onChange={(next) => {
            setFormValues(next);
            setFieldErrors({});
            setSubmitError(null);
          }}
          fieldErrors={fieldErrors}
          requiredQuantity={part.requiredQuantity}
          unitOfMeasure={part.unitOfMeasure}
          readOnly={createPlanMutation.isPending}
          onSubmit={handleSubmit}
          footerActions={
            <>
              <Button asChild type="button" variant="outline" size="sm">
                <Link to="/planning">Cancel</Link>
              </Button>
              <Button type="submit" size="sm" disabled={createPlanMutation.isPending}>
                <Layers className="mr-1.5 size-4" />
                {createPlanMutation.isPending
                  ? "Creating Production Plan…"
                  : "Create Plan & Revision 1"}
              </Button>
            </>
          }
        />
      </Section>
    </div>
  );
}
