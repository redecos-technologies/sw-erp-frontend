import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/common/page-header";
import { Unauthorized } from "@/components/common/states";
import { InvoiceCreateFlow } from "@/components/invoices/invoice-create-flow";
import { roleUser } from "@/config/roles";
import { useErp } from "@/context/erp-context";
import {
  canManageInvoices,
  useCreateInvoiceMutation,
  useEligiblePartsForWorkOrderQuery,
  useWorkOrdersForInvoicingQuery,
} from "@/hooks/use-qc-dispatch-queries";
import type { CreateInvoiceRequest } from "@/types/qc-dispatch";

export const Route = createFileRoute("/_erp/invoices/new")({
  component: NewInvoicePage,
});

function NewInvoicePage() {
  const { role, isAuthenticated, authUser } = useErp();
  const navigate = useNavigate();
  const [selectedWorkOrderId, setSelectedWorkOrderId] = useState("");

  const canManage = canManageInvoices(role);
  const workOrdersQuery = useWorkOrdersForInvoicingQuery();
  const partsQuery = useEligiblePartsForWorkOrderQuery(selectedWorkOrderId);
  const createInvoice = useCreateInvoiceMutation();

  if (!canManage) {
    return (
      <Unauthorized message="Only Dispatch / Billing (Role 6) can create invoices." />
    );
  }

  const actorName = isAuthenticated && authUser ? authUser.fullName : roleUser(role);

  async function handleSubmitInvoice(payload: CreateInvoiceRequest) {
    const created = await createInvoice.mutateAsync(payload);
    toast.success(`Invoice ${created.invoiceNumber} (${created.status}) created`);
    void navigate({ to: "/invoices/$invoiceId", params: { invoiceId: created.id } });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={
          <Link to="/invoices" className="inline-flex items-center gap-1 hover:text-foreground">
            <ArrowLeft className="size-3.5" />
            Invoices & Billing
          </Link>
        }
        title="Create Invoice"
        description="Raise a part-wise or full Work Order invoice exclusively from QC-accepted quantities."
      />

      <InvoiceCreateFlow
        workOrders={workOrdersQuery.data ?? []}
        selectedWorkOrderId={selectedWorkOrderId}
        onSelectWorkOrder={setSelectedWorkOrderId}
        parts={partsQuery.data ?? []}
        isLoadingParts={partsQuery.isLoading}
        createdBy={actorName}
        isPending={createInvoice.isPending}
        onSubmitInvoice={handleSubmitInvoice}
        onCancel={() => void navigate({ to: "/invoices" })}
      />
    </div>
  );
}
