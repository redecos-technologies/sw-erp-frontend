import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { Section, PageHeader } from "@/components/common/page-header";
import { Unauthorized } from "@/components/common/states";
import {
  buildCreateCustomerPayload,
  CustomerForm,
  type CustomerFormValues,
} from "@/components/customers/customer-form";
import { useErp } from "@/context/erp-context";
import { canManageCustomers, useCreateCustomerMutation } from "@/hooks/use-erp-queries";

export const Route = createFileRoute("/_erp/customers/new")({
  component: NewCustomerPage,
});

function NewCustomerPage() {
  const navigate = useNavigate();
  const { isAuthenticated, role } = useErp();
  const createCustomer = useCreateCustomerMutation();

  if (!canManageCustomers(role)) {
    return <Unauthorized message="Only owners and admins can create customer records." />;
  }

  async function handleSubmit(values: CustomerFormValues) {
    const payload = buildCreateCustomerPayload(values);

    if (!isAuthenticated) {
      toast.success(`Customer "${payload.customerName}" created (demo)`);
      void navigate({ to: "/customers" });
      return;
    }

    const created = await createCustomer.mutateAsync(payload);
    toast.success(`Customer "${created.customerName}" created (${created.customerCode})`);
    void navigate({ to: "/customers/$customerId", params: { customerId: created.id } });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={
          <Link
            to="/customers"
            className="inline-flex items-center gap-1 hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            Customers
          </Link>
        }
        title="New customer"
        description="Create a company customer profile with tax registration and billing or shipping addresses."
      />

      <Section title="Customer profile" description="Customer code is generated automatically on save.">
        <div className="p-5">
          <CustomerForm
            mode="create"
            submitLabel="Create customer"
            isSubmitting={createCustomer.isPending}
            onCancel={() => void navigate({ to: "/customers" })}
            onSubmit={handleSubmit}
          />
        </div>
      </Section>
    </div>
  );
}
