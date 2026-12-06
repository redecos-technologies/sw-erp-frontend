import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { PageHeader, Section } from "@/components/common/page-header";
import { LoadingState, Unauthorized } from "@/components/common/states";
import {
  buildCreateWorkOrderPayload,
  WorkOrderForm,
  type WorkOrderFormValues,
} from "@/components/work-orders/work-order-form";
import { useErp } from "@/context/erp-context";
import {
  canManageCustomers,
  canManageWorkOrders,
  useCreateWorkOrderMutation,
  useCustomersQuery,
} from "@/hooks/use-erp-queries";

export const Route = createFileRoute("/_erp/work-orders/new")({
  component: NewWorkOrderPage,
});

function NewWorkOrderPage() {
  const navigate = useNavigate();
  const { isAuthenticated, role } = useErp();
  const customersQuery = useCustomersQuery({ status: "ACTIVE", limit: 100 });
  const createWorkOrder = useCreateWorkOrderMutation();

  if (!canManageWorkOrders(role)) {
    return <Unauthorized message="Only owners and admins can create work orders." />;
  }

  async function handleSubmit(values: WorkOrderFormValues) {
    const payload = buildCreateWorkOrderPayload(values);
    if (!isAuthenticated) {
      toast.success("Work order created (demo)");
      void navigate({ to: "/work-orders" });
      return;
    }

    const created = await createWorkOrder.mutateAsync(payload);
    toast.success(`Work order ${created.workOrderNumber} created`);
    void navigate({ to: "/work-orders/$workOrderId", params: { workOrderId: created.id } });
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
        title="New work order"
        description="Create a DRAFT work order linked to an active customer. WO-XXXXXX is generated atomically on save."
      />

      <Section title="Order setup" description="All required fields are validated before save.">
        <div className="p-5">
          {customersQuery.isLoading ? (
            <LoadingState rows={4} />
          ) : (
            <WorkOrderForm
              mode="create"
              customers={customersQuery.data?.items ?? []}
              allowCreateCustomer={canManageCustomers(role)}
              submitLabel="Create draft work order"
              isSubmitting={createWorkOrder.isPending}
              onCancel={() => void navigate({ to: "/work-orders" })}
              onSubmit={handleSubmit}
            />
          )}
        </div>
      </Section>
    </div>
  );
}
