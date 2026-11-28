import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Archive, Building2, Plus, RotateCcw, Search, User } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useErp } from "@/context/erp-context";
import {
  canManageCustomers,
  canReadCustomers,
  useArchiveCustomerMutation,
  useCustomersQuery,
  useUpdateCustomerMutation,
} from "@/hooks/use-erp-queries";
import type {
  CustomerListItemDto,
  CustomerSortBy,
  CustomerStatus,
  CustomerType,
  ListCustomersQuery,
} from "@/types/api";

export const Route = createFileRoute("/_erp/customers/")({
  component: CustomersPage,
});

const PAGE_SIZE = 20;

function formatLocation(customer: CustomerListItemDto): string {
  const parts = [customer.city, customer.state].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "—";
}

function CustomersPage() {
  const { isAuthenticated, role } = useErp();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<CustomerStatus | "ALL">("ACTIVE");
  const [customerType, setCustomerType] = useState<CustomerType | "ALL">("ALL");
  const [sortBy, setSortBy] = useState<CustomerSortBy>("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  const canRead = canReadCustomers(role);
  const canManage = canManageCustomers(role);

  const queryParams: ListCustomersQuery = {
    page,
    limit: PAGE_SIZE,
    status,
    sortBy,
    sortOrder,
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(customerType !== "ALL" ? { customerType } : {}),
  };

  const customersQuery = useCustomersQuery(queryParams);
  const archiveMutation = useArchiveCustomerMutation();
  const updateMutation = useUpdateCustomerMutation();

  if (!canRead) {
    return (
      <Unauthorized message="Customer records are visible to Owner, Admin, Planner, and Dispatch roles." />
    );
  }

  async function handleArchive(customer: CustomerListItemDto) {
    if (!isAuthenticated) {
      toast.success(`Customer "${customer.customerName}" archived (demo)`);
      return;
    }
    try {
      await archiveMutation.mutateAsync(customer.id);
      toast.success(`Customer "${customer.customerName}" archived`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to archive customer");
    }
  }

  async function handleRestore(customer: CustomerListItemDto) {
    if (!isAuthenticated) {
      toast.success(`Customer "${customer.customerName}" restored (demo)`);
      return;
    }
    try {
      await updateMutation.mutateAsync({
        customerId: customer.id,
        body: { status: "ACTIVE" },
      });
      toast.success(`Customer "${customer.customerName}" restored`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to restore customer");
    }
  }

  const data = customersQuery.data;
  const items = data?.items ?? [];
  const pagination = data?.pagination;
  const totalItems = pagination?.totalItems ?? 0;
  const totalPages = pagination?.totalPages ?? 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers"
        description="Manage customer master profiles, tax identifiers, and billing or shipping addresses."
        actions={
          canManage ? (
            <Button asChild size="sm">
              <Link to="/customers/new">
                <Plus className="mr-1.5 size-4" />
                New customer
              </Link>
            </Button>
          ) : undefined
        }
      />

      <Section
        title="Customer directory"
        description={
          pagination
            ? `${totalItems} ${totalItems === 1 ? "customer" : "customers"} matching current filters`
            : "Search and filter company customer records"
        }
      >
        <div className="flex flex-wrap items-center gap-2.5 border-b px-4 py-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="Search code, name, contact, GSTIN, email, phone…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <Select
            value={status}
            onValueChange={(value) => {
              setStatus(value as CustomerStatus | "ALL");
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="INACTIVE">Inactive</SelectItem>
              <SelectItem value="ALL">All statuses</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={customerType}
            onValueChange={(value) => {
              setCustomerType(value as CustomerType | "ALL");
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[145px]">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All types</SelectItem>
              <SelectItem value="COMPANY">Company</SelectItem>
              <SelectItem value="INDIVIDUAL">Individual</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={`${sortBy}:${sortOrder}`}
            onValueChange={(value) => {
              const [nextSortBy, nextSortOrder] = value.split(":") as [
                CustomerSortBy,
                "asc" | "desc",
              ];
              setSortBy(nextSortBy);
              setSortOrder(nextSortOrder);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt:desc">Newest first</SelectItem>
              <SelectItem value="createdAt:asc">Oldest first</SelectItem>
              <SelectItem value="customerName:asc">Name (A–Z)</SelectItem>
              <SelectItem value="customerName:desc">Name (Z–A)</SelectItem>
              <SelectItem value="customerCode:asc">Code (A–Z)</SelectItem>
              <SelectItem value="updatedAt:desc">Recently updated</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {customersQuery.isLoading ? (
          <div className="p-6">
            <LoadingState rows={6} />
          </div>
        ) : customersQuery.isError ? (
          <div className="p-6">
            <ErrorState
              title="Could not load customers"
              description={
                customersQuery.error instanceof Error
                  ? customersQuery.error.message
                  : "Failed to load customers."
              }
              onRetry={() => void customersQuery.refetch()}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No customers found"
              description={
                search.trim() || status !== "ACTIVE" || customerType !== "ALL"
                  ? "No customer profiles match the active search or filter criteria."
                  : "Create your first customer profile to start linking orders and shipments."
              }
              action={
                canManage ? (
                  <Button asChild size="sm">
                    <Link to="/customers/new">
                      <Plus className="mr-1.5 size-4" />
                      New customer
                    </Link>
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[115px]">Code</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>GSTIN</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((customer) => (
                  <TableRow key={customer.id}>
                    <TableCell className="font-mono text-xs font-medium text-muted-foreground">
                      <Link
                        to="/customers/$customerId"
                        params={{ customerId: customer.id }}
                        className="hover:text-foreground hover:underline"
                      >
                        {customer.customerCode}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link
                        to="/customers/$customerId"
                        params={{ customerId: customer.id }}
                        className="font-medium hover:underline"
                      >
                        {customer.customerName}
                      </Link>
                      {customer.displayName && (
                        <div className="text-xs text-muted-foreground">{customer.displayName}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        {customer.customerType === "COMPANY" ? (
                          <Building2 className="size-3.5" />
                        ) : (
                          <User className="size-3.5" />
                        )}
                        {customer.customerType === "COMPANY" ? "Company" : "Individual"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">{customer.contactPerson ?? "—"}</div>
                      {(customer.phone || customer.email) && (
                        <div className="text-xs text-muted-foreground">
                          {[customer.phone, customer.email].filter(Boolean).join(" · ")}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatLocation(customer)}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {customer.gstin ?? "—"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={customer.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button asChild variant="ghost" size="sm">
                          <Link to="/customers/$customerId" params={{ customerId: customer.id }}>
                            View
                          </Link>
                        </Button>
                        {canManage && customer.status === "ACTIVE" && (
                          <ConfirmDialog
                            trigger={
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                disabled={archiveMutation.isPending}
                              >
                                <Archive className="mr-1 size-3.5" />
                                Archive
                              </Button>
                            }
                            title={`Archive ${customer.customerName}?`}
                            description="Archived customers become inactive and are hidden from default active listings. You can restore them anytime."
                            confirmLabel="Archive customer"
                            destructive
                            onConfirm={() => void handleArchive(customer)}
                          />
                        )}
                        {canManage && customer.status === "INACTIVE" && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={updateMutation.isPending}
                            onClick={() => void handleRestore(customer)}
                          >
                            <RotateCcw className="mr-1 size-3.5" />
                            Restore
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-xs text-muted-foreground">
              <span>
                Page {totalPages === 0 ? 0 : page} of {totalPages} ({totalItems} total)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={totalPages === 0 || page >= totalPages}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Section>
    </div>
  );
}
