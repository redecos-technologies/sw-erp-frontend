import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Archive, Plus, RotateCcw, Search } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { MACHINE_TYPE_OPTIONS } from "@/components/machines/machine-form";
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
  canManageMachines,
  canReadMachines,
  useArchiveMachineMutation,
  useMachinesQuery,
  useRestoreMachineMutation,
} from "@/hooks/use-erp-queries";
import type {
  ListMachinesQuery,
  MachineListItemDto,
  MachineSortField,
  MachineStatus,
  MachineType,
} from "@/types/api";

export const Route = createFileRoute("/_erp/machines/")({
  component: MachinesPage,
});

const PAGE_SIZE = 20;

type StatusFilterValue = "DEFAULT" | MachineStatus | "ALL";

function formatSpecsSummary(machine: MachineListItemDto): string {
  const s = machine.specifications;
  if (!s) return "—";
  const parts: string[] = [];
  if (s.axes) parts.push(`${s.axes}-axis`);
  if (s.spindleMaxRpm) parts.push(`${s.spindleMaxRpm.toLocaleString()} RPM`);
  if (s.xTravelMm && s.yTravelMm && s.zTravelMm) {
    parts.push(`${s.xTravelMm}×${s.yTravelMm}×${s.zTravelMm} mm`);
  }
  return parts.length > 0 ? parts.join(" · ") : "Configured";
}

function MachinesPage() {
  const { isAuthenticated, role } = useErp();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>("DEFAULT");
  const [machineType, setMachineType] = useState<MachineType | "ALL">("ALL");
  const [sortBy, setSortBy] = useState<MachineSortField>("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  const canRead = canReadMachines(role);
  const canManage = canManageMachines(role);

  const queryParams: ListMachinesQuery = {
    page,
    limit: PAGE_SIZE,
    sortBy,
    sortOrder,
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(statusFilter !== "DEFAULT" ? { status: statusFilter } : {}),
    ...(machineType !== "ALL" ? { machineType } : {}),
  };

  const machinesQuery = useMachinesQuery(queryParams);
  const archiveMutation = useArchiveMachineMutation();
  const restoreMutation = useRestoreMachineMutation();

  if (!canRead) {
    return (
      <Unauthorized message="Machine records are visible to Owner, Admin, and Programmer / Planner roles." />
    );
  }

  async function handleArchive(machine: MachineListItemDto) {
    if (!isAuthenticated) {
      toast.success(`Machine "${machine.machineName}" archived (demo)`);
      return;
    }
    try {
      await archiveMutation.mutateAsync(machine.id);
      toast.success(`Machine "${machine.machineName}" archived`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to archive machine");
    }
  }

  async function handleRestore(machine: MachineListItemDto) {
    if (!isAuthenticated) {
      toast.success(`Machine "${machine.machineName}" restored (demo)`);
      return;
    }
    try {
      await restoreMutation.mutateAsync({ machineId: machine.id });
      toast.success(`Machine "${machine.machineName}" restored`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to restore machine");
    }
  }

  const data = machinesQuery.data;
  const items = data?.items ?? [];
  const pagination = data?.pagination;
  const totalItems = pagination?.totalItems ?? 0;
  const totalPages = pagination?.totalPages ?? 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Machines"
        description="Manage physical shop-floor equipment, technical specifications, lifecycle status, and maintenance logs."
        actions={
          canManage ? (
            <Button asChild size="sm">
              <Link to="/machines/new">
                <Plus className="mr-1.5 size-4" />
                Register machine
              </Link>
            </Button>
          ) : undefined
        }
      />

      <Section
        title="Equipment register"
        description={
          pagination
            ? `${totalItems} ${totalItems === 1 ? "machine" : "machines"} matching current filters`
            : "Search and filter company equipment"
        }
      >
        <div className="flex flex-wrap items-center gap-2.5 border-b px-4 py-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="Search code, name, manufacturer, model, serial…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <Select
            value={machineType}
            onValueChange={(value) => {
              setMachineType(value as MachineType | "ALL");
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Machine type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All types</SelectItem>
              {MACHINE_TYPE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.value.replace(/_/g, " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter(value as StatusFilterValue);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="DEFAULT">Unarchived (default)</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="UNDER_MAINTENANCE">Under maintenance</SelectItem>
              <SelectItem value="BREAKDOWN">Breakdown</SelectItem>
              <SelectItem value="INACTIVE">Inactive / Archived</SelectItem>
              <SelectItem value="DECOMMISSIONED">Decommissioned</SelectItem>
              <SelectItem value="ALL">All statuses</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={`${sortBy}:${sortOrder}`}
            onValueChange={(value) => {
              const [nextSortBy, nextSortOrder] = value.split(":") as [
                MachineSortField,
                "asc" | "desc",
              ];
              setSortBy(nextSortBy);
              setSortOrder(nextSortOrder);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[175px]">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt:desc">Newest first</SelectItem>
              <SelectItem value="createdAt:asc">Oldest first</SelectItem>
              <SelectItem value="machineCode:asc">Code (A–Z)</SelectItem>
              <SelectItem value="machineName:asc">Name (A–Z)</SelectItem>
              <SelectItem value="machineType:asc">Type (A–Z)</SelectItem>
              <SelectItem value="updatedAt:desc">Recently updated</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {machinesQuery.isLoading ? (
          <div className="p-6">
            <LoadingState rows={6} />
          </div>
        ) : machinesQuery.isError ? (
          <div className="p-6">
            <ErrorState
              title="Could not load machines"
              description={
                machinesQuery.error instanceof Error
                  ? machinesQuery.error.message
                  : "Failed to load machines."
              }
              onRetry={() => void machinesQuery.refetch()}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No machines found"
              description={
                search.trim() || statusFilter !== "DEFAULT" || machineType !== "ALL"
                  ? "No machines match your current search or filter criteria."
                  : "Register your first CNC, EDM, or grinding machine to build your shop register."
              }
              action={
                canManage ? (
                  <Button asChild size="sm">
                    <Link to="/machines/new">
                      <Plus className="mr-1.5 size-4" />
                      Register machine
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
                  <TableHead>Machine</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>OEM / Model</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Key specs</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((machine) => (
                  <TableRow key={machine.id}>
                    <TableCell className="font-mono text-xs font-medium text-muted-foreground">
                      <Link
                        to="/machines/$machineId"
                        params={{ machineId: machine.id }}
                        className="hover:text-foreground hover:underline"
                      >
                        {machine.machineCode}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link
                        to="/machines/$machineId"
                        params={{ machineId: machine.id }}
                        className="font-medium hover:underline"
                      >
                        {machine.machineName}
                      </Link>
                      {machine.serialNumber && (
                        <div className="font-mono text-xs text-muted-foreground">
                          S/N: {machine.serialNumber}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {machine.machineType.replace(/_/g, " ")}
                    </TableCell>
                    <TableCell className="text-sm">
                      {[machine.manufacturer, machine.model].filter(Boolean).join(" ") || "—"}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {machine.locationName ?? "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatSpecsSummary(machine)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={machine.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button asChild variant="ghost" size="sm">
                          <Link to="/machines/$machineId" params={{ machineId: machine.id }}>
                            View
                          </Link>
                        </Button>
                        {canManage &&
                          machine.status !== "INACTIVE" &&
                          machine.status !== "DECOMMISSIONED" && (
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
                              title={`Archive ${machine.machineName}?`}
                              description="Archiving marks the machine inactive and hides it from default listings while preserving machine code and maintenance history."
                              confirmLabel="Archive machine"
                              destructive
                              onConfirm={() => void handleArchive(machine)}
                            />
                          )}
                        {canManage && machine.status === "INACTIVE" && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={restoreMutation.isPending}
                            onClick={() => void handleRestore(machine)}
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
