import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CheckCircle2,
  FilePen,
  FileText,
  Hourglass,
  Lock,
  Plus,
  Search,
  Truck,
} from "lucide-react";

import { KpiCard, KpiGrid } from "@/components/common/kpi-card";
import { PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { formatInrCurrency } from "@/components/invoices/invoice-create-flow";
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
  canManageInvoices,
  canReadInvoices,
  useInvoicesQuery,
  useInvoiceSummaryQuery,
} from "@/hooks/use-qc-dispatch-queries";
import type {
  DispatchStatus,
  InvoiceSortField,
  InvoiceStatus,
  ListInvoicesQuery,
} from "@/types/qc-dispatch";

export const Route = createFileRoute("/_erp/invoices/")({
  component: InvoicesDashboardPage,
});

const PAGE_SIZE = 5;

function InvoicesDashboardPage() {
  const { role } = useErp();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<InvoiceStatus | "ALL">("ALL");
  const [dispatchStatus, setDispatchStatus] = useState<DispatchStatus | "NOT_CREATED" | "ALL">("ALL");
  const [sortBy, setSortBy] = useState<InvoiceSortField>("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  const canRead = canReadInvoices(role);
  const canManage = canManageInvoices(role);

  const queryParams: ListInvoicesQuery = {
    page,
    limit: PAGE_SIZE,
    status,
    dispatchStatus,
    sortBy,
    sortOrder,
    ...(search.trim() ? { search: search.trim() } : {}),
  };

  const invoicesQuery = useInvoicesQuery(queryParams);
  const summaryQuery = useInvoiceSummaryQuery();

  if (!canRead) {
    return (
      <Unauthorized message="Only Owner, Admin, and Dispatch / Billing can access Invoices." />
    );
  }

  const items = invoicesQuery.data?.items ?? [];
  const pagination = invoicesQuery.data?.pagination;
  const totalItems = pagination?.totalItems ?? 0;
  const totalPages = pagination?.totalPages ?? 0;
  const summary = summaryQuery.data;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Commercial"
        title="Invoices & Billing"
        description={
          canManage
            ? "Create part-wise or full Work Order invoices from QC-accepted quantities and track dispatch status."
            : "Read-only monitoring of commercial invoices, billed quantities, and dispatch status."
        }
        actions={
          canManage ? (
            <Button asChild size="sm">
              <Link to="/invoices/new">
                <Plus className="mr-1.5 size-4" />
                Create invoice
              </Link>
            </Button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs text-muted-foreground">
              <Lock className="size-3.5" />
              Read-only monitor
            </span>
          )
        }
      />

      {summary && (
        <KpiGrid cols={5}>
          <KpiCard label="Total Invoices" value={summary.totalInvoices} icon={FileText} />
          <KpiCard label="Draft Invoices" value={summary.draftInvoices} icon={FilePen} />
          <KpiCard
            label="Generated Invoices"
            value={summary.generatedInvoices}
            icon={CheckCircle2}
            tone="teal"
          />
          <KpiCard
            label="Pending Dispatch"
            value={summary.pendingDispatchInvoices}
            icon={Hourglass}
            tone="warning"
          />
          <KpiCard
            label="Dispatched Invoices"
            value={summary.dispatchedInvoices}
            icon={Truck}
            tone="success"
          />
        </KpiGrid>
      )}

      <Section
        title="Invoice Register"
        description={
          pagination
            ? `${totalItems} ${totalItems === 1 ? "invoice" : "invoices"} matching current filters`
            : "Search, filter, and sort customer invoices"
        }
      >
        <div className="flex flex-wrap items-center gap-2.5 border-b px-4 py-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="Search Invoice #, WO #, customer, or Dispatch #…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v as InvoiceStatus | "ALL");
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[155px]">
              <SelectValue placeholder="Invoice status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All invoice statuses</SelectItem>
              <SelectItem value="DRAFT">Draft</SelectItem>
              <SelectItem value="GENERATED">Generated</SelectItem>
              <SelectItem value="CANCELLED">Cancelled</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={dispatchStatus}
            onValueChange={(v) => {
              setDispatchStatus(v as DispatchStatus | "NOT_CREATED" | "ALL");
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Dispatch status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All dispatch statuses</SelectItem>
              <SelectItem value="NOT_CREATED">Not dispatched</SelectItem>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="READY_FOR_DISPATCH">Ready for dispatch</SelectItem>
              <SelectItem value="DISPATCHED">Dispatched</SelectItem>
              <SelectItem value="DELIVERED">Delivered</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={`${sortBy}:${sortOrder}`}
            onValueChange={(value) => {
              const [field, order] = value.split(":") as [InvoiceSortField, "asc" | "desc"];
              setSortBy(field);
              setSortOrder(order);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[175px]">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt:desc">Newest first</SelectItem>
              <SelectItem value="invoiceDate:desc">Invoice date (latest)</SelectItem>
              <SelectItem value="totalAmount:desc">Amount (highest)</SelectItem>
              <SelectItem value="invoiceNumber:asc">Invoice # (A–Z)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {invoicesQuery.isLoading ? (
          <div className="p-6">
            <LoadingState rows={6} />
          </div>
        ) : invoicesQuery.isError ? (
          <div className="p-6">
            <ErrorState
              title="Could not load invoices"
              description={
                invoicesQuery.error instanceof Error
                  ? invoicesQuery.error.message
                  : "Failed to load invoices."
              }
              onRetry={() => void invoicesQuery.refetch()}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No invoices found"
              description={
                search.trim() || status !== "ALL" || dispatchStatus !== "ALL"
                  ? "No invoices match your active filters."
                  : "Create an invoice from QC-accepted Work Order parts."
              }
              action={
                canManage ? (
                  <Button asChild size="sm">
                    <Link to="/invoices/new">
                      <Plus className="mr-1.5 size-4" />
                      Create invoice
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
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Work Order #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Invoice Date</TableHead>
                  <TableHead>Parts</TableHead>
                  <TableHead>Total Qty</TableHead>
                  <TableHead>Invoice Amount</TableHead>
                  <TableHead>Invoice Status</TableHead>
                  <TableHead>Dispatch Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-mono text-xs font-medium">
                      <Link
                        to="/invoices/$invoiceId"
                        params={{ invoiceId: inv.id }}
                        className="text-primary hover:underline"
                      >
                        {inv.invoiceNumber}
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{inv.workOrderNumber}</TableCell>
                    <TableCell>
                      <div className="text-sm font-medium">{inv.customerName}</div>
                      <div className="font-mono text-xs text-muted-foreground">
                        {inv.customerCode}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {inv.invoiceDate}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{inv.partCount}</TableCell>
                    <TableCell className="font-mono text-xs">{inv.totalQuantity}</TableCell>
                    <TableCell className="font-mono text-xs font-semibold">
                      {formatInrCurrency(inv.totalAmount)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={inv.status} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={inv.dispatchStatus ?? "NOT_CREATED"} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link to="/invoices/$invoiceId" params={{ invoiceId: inv.id }}>
                          View
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground">
                <span>
                  Page {page} of {totalPages} ({totalItems} total)
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Section>
    </div>
  );
}
