import { toast } from "sonner";

import { CustomerForm } from "@/components/customers/customer-form";
import {
  buildCreateCustomerPayload,
  type CustomerFormValues,
} from "@/components/customers/customer-form.utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCreateCustomerMutation } from "@/hooks/use-erp-queries";
import type { CustomerDetailDto } from "@/types/api";

export function CreateCustomerDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (customer: CustomerDetailDto) => void;
}) {
  const createCustomer = useCreateCustomerMutation();

  async function handleSubmit(values: CustomerFormValues) {
    const payload = buildCreateCustomerPayload(values);
    const created = await createCustomer.mutateAsync(payload);
    toast.success(`Customer "${created.customerName}" created (${created.customerCode})`);
    onCreated(created);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Create New Customer</DialogTitle>
          <DialogDescription>
            Search your company GSTIN cache or enter customer details manually. The newly created customer will be selected automatically for this work order.
          </DialogDescription>
        </DialogHeader>
        <CustomerForm
          mode="create"
          submitLabel="Create & select customer"
          isSubmitting={createCustomer.isPending}
          onCancel={() => onOpenChange(false)}
          onSubmit={handleSubmit}
        />
      </DialogContent>
    </Dialog>
  );
}
