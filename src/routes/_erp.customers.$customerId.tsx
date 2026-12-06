import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Archive, ArrowLeft, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { CustomerForm } from "@/components/customers/customer-form";
import {
  buildUpdateCustomerPayload,
  type CustomerFormValues,
} from "@/components/customers/customer-form.utils";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useErp } from "@/context/erp-context";
import {
  canManageCustomers,
  canReadCustomers,
  useArchiveCustomerMutation,
  useCustomerQuery,
  useUpdateCustomerMutation,
} from "@/hooks/use-erp-queries";
import type { CustomerAddressDto } from "@/types/api";

export const Route = createFileRoute("/_erp/customers/$customerId")({
  component: CustomerDetailPage,
});

function formatTimestamp(value: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString();
}

function AddressDetails({ address }: { address: CustomerAddressDto }) {
  const stateAndCode = [address.state, address.stateCode ? `(${address.stateCode})` : null]
    .filter(Boolean)
    .join(" ");

  return (
    <dl className="px-4 py-1">
      <DetailRow label="Address line 1">{address.addressLine1 ?? "—"}</DetailRow>
      <DetailRow label="Address line 2">{address.addressLine2 ?? "—"}</DetailRow>
      <DetailRow label="City">{address.city ?? "—"}</DetailRow>
      <DetailRow label="District">{address.district ?? "—"}</DetailRow>
      <DetailRow label="State">{stateAndCode || "—"}</DetailRow>
      <DetailRow label="Postal code">{address.postalCode ?? "—"}</DetailRow>
      <DetailRow label="Country">{address.country ?? "—"}</DetailRow>
    </dl>
  );
}

function CustomerDetailPage() {
  const { customerId } = Route.useParams();
  const navigate = useNavigate();
  const { isAuthenticated, role } = useErp();
  const [activeTab, setActiveTab] = useState<"overview" | "edit">("overview");

  const canRead = canReadCustomers(role);
  const canManage = canManageCustomers(role);

  const customerQuery = useCustomerQuery(customerId);
  const updateCustomer = useUpdateCustomerMutation();
  const archiveCustomer = useArchiveCustomerMutation();

  if (!canRead) {
    return (
      <Unauthorized message="Customer records are visible to Owner, Admin, Planner, and Dispatch roles." />
    );
  }

  if (customerQuery.isLoading) {
    return <LoadingState rows={6} />;
  }

  if (customerQuery.isError) {
    return (
      <ErrorState
        title="Could not load customer"
        description={
          customerQuery.error instanceof Error
            ? customerQuery.error.message
            : "Failed to load customer."
        }
        onRetry={() => void customerQuery.refetch()}
      />
    );
  }

  const customer = customerQuery.data;
  if (!customer) {
    return (
      <EmptyState
        title="Customer not found"
        description="The requested customer record does not exist or belongs to another company."
        action={
          <Button asChild variant="outline" size="sm">
            <Link to="/customers">Back to customers</Link>
          </Button>
        }
      />
    );
  }

  async function handleUpdate(values: CustomerFormValues) {
    if (!customer) return;
    const body = buildUpdateCustomerPayload(values, customer);

    if (!isAuthenticated) {
      toast.success(`Customer "${values.customerName}" updated (demo)`);
      setActiveTab("overview");
      return;
    }

    await updateCustomer.mutateAsync({ customerId: customer.id, body });
    toast.success("Customer updated");
    setActiveTab("overview");
  }

  async function handleArchive() {
    if (!customer) return;
    if (!isAuthenticated) {
      toast.success(`Customer "${customer.customerName}" archived (demo)`);
      void navigate({ to: "/customers" });
      return;
    }

    try {
      await archiveCustomer.mutateAsync(customer.id);
      toast.success(`Customer "${customer.customerName}" archived`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to archive customer");
    }
  }

  async function handleRestore() {
    if (!customer) return;
    if (!isAuthenticated) {
      toast.success(`Customer "${customer.customerName}" restored (demo)`);
      return;
    }

    try {
      await updateCustomer.mutateAsync({
        customerId: customer.id,
        body: { status: "ACTIVE" },
      });
      toast.success(`Customer "${customer.customerName}" restored`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to restore customer");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={
          <Link to="/customers" className="inline-flex items-center gap-1 hover:text-foreground">
            <ArrowLeft className="size-3.5" />
            Customers
          </Link>
        }
        title={customer.customerName}
        description={[
          customer.customerCode,
          customer.customerType === "COMPANY" ? "Company" : "Individual",
          customer.displayName,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={customer.status} />
            {canManage && customer.status === "ACTIVE" && (
              <ConfirmDialog
                trigger={
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    disabled={archiveCustomer.isPending}
                  >
                    <Archive className="mr-1.5 size-3.5" />
                    Archive
                  </Button>
                }
                title={`Archive ${customer.customerName}?`}
                description="This marks the customer INACTIVE while preserving historical orders and audit trails. You can restore the customer later."
                confirmLabel="Archive customer"
                destructive
                onConfirm={() => void handleArchive()}
              />
            )}
            {canManage && customer.status === "INACTIVE" && (
              <Button
                variant="outline"
                size="sm"
                disabled={updateCustomer.isPending}
                onClick={() => void handleRestore()}
              >
                <RotateCcw className="mr-1.5 size-3.5" />
                Restore customer
              </Button>
            )}
          </div>
        }
      />

      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as "overview" | "edit")}
      >
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          {canManage && <TabsTrigger value="edit">Edit details</TabsTrigger>}
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Identity & contact">
              <dl className="px-4 py-1">
                <DetailRow label="Customer code">
                  <span className="font-mono">{customer.customerCode}</span>
                </DetailRow>
                <DetailRow label="Legal name">{customer.customerName}</DetailRow>
                <DetailRow label="Display name">{customer.displayName ?? "—"}</DetailRow>
                <DetailRow label="Customer type">
                  {customer.customerType === "COMPANY" ? "Company" : "Individual"}
                </DetailRow>
                <DetailRow label="Contact person">{customer.contactPerson ?? "—"}</DetailRow>
                <DetailRow label="Email">{customer.email ?? "—"}</DetailRow>
                <DetailRow label="Phone">{customer.phone ?? "—"}</DetailRow>
                <DetailRow label="Alternate phone">{customer.alternatePhone ?? "—"}</DetailRow>
                <DetailRow label="Website">
                  {customer.website ? (
                    <a
                      href={customer.website}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline"
                    >
                      {customer.website}
                    </a>
                  ) : (
                    "—"
                  )}
                </DetailRow>
              </dl>
            </Section>

            <Section title="Tax registration & audit">
              <dl className="px-4 py-1">
                <DetailRow label="GSTIN">
                  <span className="font-mono">{customer.gstin ?? "—"}</span>
                </DetailRow>
                <DetailRow label="PAN">
                  <span className="font-mono">{customer.pan ?? "—"}</span>
                </DetailRow>
                <DetailRow label="Status">
                  <StatusBadge status={customer.status} />
                </DetailRow>
                <DetailRow label="Created">{formatTimestamp(customer.createdAt)}</DetailRow>
                <DetailRow label="Last updated">{formatTimestamp(customer.updatedAt)}</DetailRow>
                <DetailRow label="Archived at">{formatTimestamp(customer.archivedAt)}</DetailRow>
                <DetailRow label="Notes">{customer.notes ?? "—"}</DetailRow>
              </dl>
            </Section>

            <Section title="Billing address">
              <AddressDetails address={customer.billingAddress} />
            </Section>

            <Section title="Shipping address">
              <AddressDetails address={customer.shippingAddress} />
            </Section>
          </div>
        </TabsContent>

        {canManage && (
          <TabsContent value="edit" className="mt-4">
            <Section
              title="Edit customer details"
              description="Update contact details, tax IDs, addresses, or status."
            >
              <div className="p-5">
                <CustomerForm
                  mode="edit"
                  initialCustomer={customer}
                  submitLabel="Save changes"
                  isSubmitting={updateCustomer.isPending}
                  onCancel={() => setActiveTab("overview")}
                  onSubmit={handleUpdate}
                />
              </div>
            </Section>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
