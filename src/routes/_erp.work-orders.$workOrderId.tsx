import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Ban, CheckCircle2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import {
  CancelWorkOrderDialog,
  ReleaseWorkOrderDialog,
  WorkOrderPartDialog,
} from "@/components/work-orders/work-order-dialogs";
import {
  buildUpdateWorkOrderPayload,
  WorkOrderForm,
  type WorkOrderFormValues,
} from "@/components/work-orders/work-order-form";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useErp } from "@/context/erp-context";
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import {
  canManageWorkOrders,
  canReadWorkOrders,
  canViewWorkOrderCustomer,
  useAddWorkOrderPartMutation,
  useCancelWorkOrderMutation,
  useCustomersQuery,
  useReleaseWorkOrderMutation,
  useRemoveWorkOrderPartMutation,
  useUpdateWorkOrderMutation,
  useUpdateWorkOrderPartMutation,
  useWorkOrderQuery,
} from "@/hooks/use-erp-queries";
import type {
  CancelWorkOrderRequest,
  CreateWorkOrderPartRequest,
  ReleaseWorkOrderRequest,
  UpdateWorkOrderPartRequest,
  WorkOrderPartDto,
} from "@/types/api";

export const Route = createFileRoute("/_erp/work-orders/$workOrderId")({
  component: WorkOrderDetailPage,
});

function WorkOrderDetailPage() {
  const { workOrderId } = Route.useParams();
  const { isAuthenticated, role } = useErp();
  const { formatDateOnly, formatDateTime: formatTimestamp } = useDateTimeFormatter();

  const [activeTab, setActiveTab] = useState<"overview" | "parts" | "edit">("overview");
  const [releaseOpen, setReleaseOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [partDialogOpen, setPartDialogOpen] = useState(false);
  const [editingPart, setEditingPart] = useState<WorkOrderPartDto | null>(null);

  const canRead = canReadWorkOrders(role);
  const canManage = canManageWorkOrders(role);
  const showCustomer = canViewWorkOrderCustomer(role);

  const woQuery = useWorkOrderQuery(workOrderId);
  const customersQuery = useCustomersQuery({ status: "ACTIVE", limit: 100 });

  const updateWo = useUpdateWorkOrderMutation();
  const releaseWo = useReleaseWorkOrderMutation();
  const cancelWo = useCancelWorkOrderMutation();
  const addPart = useAddWorkOrderPartMutation();
  const updatePart = useUpdateWorkOrderPartMutation();
  const removePart = useRemoveWorkOrderPartMutation();

  if (!canRead) {
    return <Unauthorized message="You do not have permission to view work orders." />;
  }

  if (woQuery.isLoading) {
    return <LoadingState rows={6} />;
  }

  if (woQuery.isError) {
    return (
      <ErrorState
        title="Could not load work order"
        description={
          woQuery.error instanceof Error ? woQuery.error.message : "Failed to load work order."
        }
        onRetry={() => void woQuery.refetch()}
      />
    );
  }

  const workOrder = woQuery.data;
  if (!workOrder) {
    return (
      <EmptyState
        title="Work order not found"
        description="The requested work order does not exist or belongs to another company."
        action={
          <Button asChild variant="outline" size="sm">
            <Link to="/work-orders">Back to work orders</Link>
          </Button>
        }
      />
    );
  }

  const isDraft = workOrder.status === "DRAFT";
  const isReleased = workOrder.status === "RELEASED";
  const isCancelled = workOrder.status === "CANCELLED";

  async function handleUpdateHeader(values: WorkOrderFormValues) {
    if (!workOrder) return;
    const body = buildUpdateWorkOrderPayload(values, isReleased);
    if (!isAuthenticated) {
      toast.success(`Work order ${workOrder.workOrderNumber} updated (demo)`);
      setActiveTab("overview");
      return;
    }
    await updateWo.mutateAsync({ workOrderId: workOrder.id, body });
    toast.success(`Work order ${workOrder.workOrderNumber} updated`);
    setActiveTab("overview");
  }

  async function handleRelease(body: ReleaseWorkOrderRequest) {
    if (!workOrder) return;
    if (!isAuthenticated) {
      toast.success(`Work order ${workOrder.workOrderNumber} released (demo)`);
      return;
    }
    await releaseWo.mutateAsync({ workOrderId: workOrder.id, body });
    toast.success(`Work order ${workOrder.workOrderNumber} released`);
  }

  async function handleCancel(body: CancelWorkOrderRequest) {
    if (!workOrder) return;
    if (!isAuthenticated) {
      toast.success(`Work order ${workOrder.workOrderNumber} cancelled (demo)`);
      return;
    }
    await cancelWo.mutateAsync({ workOrderId: workOrder.id, body });
    toast.success(`Work order ${workOrder.workOrderNumber} cancelled`);
  }

  async function handleSavePart(body: CreateWorkOrderPartRequest | UpdateWorkOrderPartRequest) {
    if (!workOrder) return;
    if (!isAuthenticated) {
      toast.success(editingPart ? "Part updated (demo)" : "Part added (demo)");
      return;
    }
    if (editingPart) {
      await updatePart.mutateAsync({
        workOrderId: workOrder.id,
        partId: editingPart.id,
        body: body as UpdateWorkOrderPartRequest,
      });
      toast.success(`Part #${editingPart.positionNumber} updated`);
    } else {
      const created = await addPart.mutateAsync({
        workOrderId: workOrder.id,
        body: body as CreateWorkOrderPartRequest,
      });
      toast.success(`Part #${created.positionNumber} (${created.partNumber}) added`);
    }
  }

  async function handleRemovePart(part: WorkOrderPartDto) {
    if (!workOrder) return;
    if (!isAuthenticated) {
      toast.success(`Part #${part.positionNumber} removed (demo)`);
      return;
    }
    try {
      await removePart.mutateAsync({ workOrderId: workOrder.id, partId: part.id });
      toast.success(`Part #${part.positionNumber} removed`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to remove part");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={
          <Link to="/work-orders" className="inline-flex items-center gap-1 hover:text-foreground">
            <ArrowLeft className="size-3.5" />
            Work Orders
          </Link>
        }
        title={`${workOrder.workOrderNumber} · ${workOrder.title ?? (showCustomer && workOrder.customer ? workOrder.customer.customerName : "Work Order")}`}
        description={[
          showCustomer && workOrder.customer
            ? `${workOrder.customer.customerCode} — ${workOrder.customer.customerName}`
            : null,
          showCustomer && workOrder.customerPoNumber ? `PO: ${workOrder.customerPoNumber}` : null,
          workOrder.dueDate ? `Order Ref Due: ${formatDateOnly(workOrder.dueDate)}` : null,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={workOrder.status} />

            {canManage && isDraft && (
              <Button size="sm" onClick={() => setReleaseOpen(true)}>
                <CheckCircle2 className="mr-1.5 size-3.5" />
                Release order
              </Button>
            )}
            {canManage && !isCancelled && (
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setCancelOpen(true)}
              >
                <Ban className="mr-1.5 size-3.5" />
                Cancel order
              </Button>
            )}
          </div>
        }
      />

      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as "overview" | "parts" | "edit")}
      >
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="parts">Parts ({workOrder.parts.length})</TabsTrigger>
          {canManage && !isCancelled && (
            <TabsTrigger value="edit">
              {isReleased ? "Restricted edit" : "Edit order"}
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Section title={showCustomer ? "Order identity & customer" : "Order identity"}>
              <dl className="px-4 py-1">
                <DetailRow label="Work Order #">
                  <span className="font-mono">{workOrder.workOrderNumber}</span>
                </DetailRow>
                {showCustomer && workOrder.customer && (
                  <DetailRow label="Customer">
                    <Link
                      to="/customers/$customerId"
                      params={{ customerId: workOrder.customer.id }}
                      className="text-primary hover:underline"
                    >
                      {workOrder.customer.customerCode} — {workOrder.customer.customerName}
                    </Link>
                  </DetailRow>
                )}
                <DetailRow label="Title">{workOrder.title ?? "—"}</DetailRow>
                {showCustomer && (
                  <>
                    <DetailRow label="Customer PO #">
                      <span className="font-mono">{workOrder.customerPoNumber ?? "—"}</span>
                    </DetailRow>
                    <DetailRow label="Customer PO Date">
                      {workOrder.customerPoDate ? formatDateOnly(workOrder.customerPoDate) : "—"}
                    </DetailRow>
                  </>
                )}
                <DetailRow label="Order Date">{formatDateOnly(workOrder.orderDate)}</DetailRow>
                <DetailRow label="Order Ref Due Date">
                  {workOrder.dueDate ? formatDateOnly(workOrder.dueDate) : "—"}
                </DetailRow>
                <DetailRow label="Notes">{workOrder.notes ?? "—"}</DetailRow>
              </dl>
            </Section>

            <Section title="Lifecycle & audit">
              <dl className="px-4 py-1">
                <DetailRow label="Status">
                  <StatusBadge status={workOrder.status} />
                </DetailRow>
                <DetailRow label="Active parts">{workOrder.parts.length}</DetailRow>
                <DetailRow label="Created">{formatTimestamp(workOrder.createdAt)}</DetailRow>
                <DetailRow label="Last updated">{formatTimestamp(workOrder.updatedAt)}</DetailRow>
                <DetailRow label="Released at">{formatTimestamp(workOrder.releasedAt)}</DetailRow>
                <DetailRow label="Cancelled at">{formatTimestamp(workOrder.cancelledAt)}</DetailRow>
                <DetailRow label="Cancellation reason">
                  {workOrder.cancellationReason ?? "—"}
                </DetailRow>
              </dl>
            </Section>
          </div>
        </TabsContent>

        <TabsContent value="parts" className="mt-4">
          <Section
            title="Work order parts"
            description={
              isDraft
                ? "Add, edit, or remove part line items before releasing the work order."
                : "Parts are locked after work order release/cancellation."
            }
            actions={
              canManage && isDraft ? (
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingPart(null);
                    setPartDialogOpen(true);
                  }}
                >
                  <Plus className="mr-1.5 size-3.5" />
                  Add part
                </Button>
              ) : undefined
            }
          >
            {workOrder.parts.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No parts attached yet"
                  description="At least one active part is required before this work order can be released."
                  action={
                    canManage && isDraft ? (
                      <Button
                        size="sm"
                        onClick={() => {
                          setEditingPart(null);
                          setPartDialogOpen(true);
                        }}
                      >
                        <Plus className="mr-1.5 size-3.5" />
                        Add part
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[70px]">Pos #</TableHead>
                    <TableHead>Part # / Name</TableHead>
                    <TableHead>Drawing / Rev</TableHead>
                    <TableHead>Material</TableHead>
                    <TableHead>Required Qty</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Technical Notes</TableHead>
                    {canManage && isDraft && <TableHead className="text-right">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {workOrder.parts.map((part) => (
                    <TableRow key={part.id}>
                      <TableCell className="font-mono text-xs font-medium">
                        {part.positionNumber}
                      </TableCell>
                      <TableCell>
                        <div className="font-mono text-xs font-medium">{part.partNumber}</div>
                        {part.partName && (
                          <div className="text-xs text-muted-foreground">{part.partName}</div>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {[part.drawingNumber, part.drawingRevision ? `Rev ${part.drawingRevision}` : null]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </TableCell>
                      <TableCell className="text-sm">{part.material}</TableCell>
                      <TableCell className="font-mono text-xs font-medium">
                        {part.requiredQuantity} {part.unitOfMeasure}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={part.priority} />
                      </TableCell>
                      <TableCell className="font-mono text-xs">{formatDateOnly(part.dueDate)}</TableCell>
                      <TableCell className="max-w-[260px] text-xs text-muted-foreground">
                        {part.technicalNotes ?? "—"}
                      </TableCell>
                      {canManage && isDraft && (
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingPart(part);
                                setPartDialogOpen(true);
                              }}
                            >
                              <Pencil className="mr-1 size-3.5" />
                              Edit
                            </Button>
                            <ConfirmDialog
                              trigger={
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-destructive hover:text-destructive"
                                  disabled={removePart.isPending}
                                >
                                  <Trash2 className="mr-1 size-3.5" />
                                  Remove
                                </Button>
                              }
                              title={`Remove position #${part.positionNumber} (${part.partNumber})?`}
                              description="The part line item is soft-archived and excluded from active production requirements."
                              confirmLabel="Remove part"
                              destructive
                              onConfirm={() => void handleRemovePart(part)}
                            />
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Section>
        </TabsContent>

        {canManage && !isCancelled && (
          <TabsContent value="edit" className="mt-4">
            <Section
              title={isReleased ? "Update released work order" : "Edit draft work order"}
              description={
                isReleased
                  ? "Only optional order reference due date, customer PO, and notes can be modified after release."
                  : "Modify draft work order header fields."
              }
            >
              <div className="p-5">
                <WorkOrderForm
                  mode={isReleased ? "edit-released" : "edit-draft"}
                  customers={customersQuery.data?.items ?? []}
                  initialWorkOrder={workOrder}
                  submitLabel="Save changes"
                  isSubmitting={updateWo.isPending}
                  onCancel={() => setActiveTab("overview")}
                  onSubmit={handleUpdateHeader}
                />
              </div>
            </Section>
          </TabsContent>
        )}
      </Tabs>

      {canManage && (
        <>
          <WorkOrderPartDialog
            open={partDialogOpen}
            onOpenChange={setPartDialogOpen}
            mode={editingPart ? "edit" : "create"}
            orderDate={workOrder.orderDate}
            initialPart={editingPart}
            isPending={addPart.isPending || updatePart.isPending}
            onConfirm={handleSavePart}
          />
          <ReleaseWorkOrderDialog
            open={releaseOpen}
            onOpenChange={setReleaseOpen}
            workOrderNumber={workOrder.workOrderNumber}
            initialNotes={workOrder.notes}
            isPending={releaseWo.isPending}
            onConfirm={handleRelease}
          />
          <CancelWorkOrderDialog
            open={cancelOpen}
            onOpenChange={setCancelOpen}
            workOrderNumber={workOrder.workOrderNumber}
            isPending={cancelWo.isPending}
            onConfirm={handleCancel}
          />
        </>
      )}
    </div>
  );
}
