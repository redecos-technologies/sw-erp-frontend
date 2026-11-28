import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Archive, ArrowLeft, Pencil, Plus, RefreshCw, RotateCcw, Wrench } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import {
  ChangeMachineStatusDialog,
  MaintenanceDialog,
} from "@/components/machines/machine-dialogs";
import {
  buildUpdateMachinePayload,
  MachineForm,
  type MachineFormValues,
} from "@/components/machines/machine-form";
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
import {
  canManageMachines,
  canReadMachines,
  useArchiveMachineMutation,
  useCreateMaintenanceMutation,
  useMachineMaintenanceListQuery,
  useMachineQuery,
  useMachineStatusHistoryQuery,
  useRestoreMachineMutation,
  useUpdateMachineMutation,
  useUpdateMachineStatusMutation,
  useUpdateMaintenanceMutation,
} from "@/hooks/use-erp-queries";
import type {
  CreateMaintenanceRequest,
  MachineMaintenanceDto,
  MachineSpecificationsDto,
  UpdateMachineStatusRequest,
  UpdateMaintenanceRequest,
} from "@/types/api";

export const Route = createFileRoute("/_erp/machines/$machineId")({
  component: MachineDetailPage,
});

function formatTimestamp(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString();
}

const SPEC_LABELS: Array<[keyof MachineSpecificationsDto, string, string?]> = [
  ["axes", "Axes"],
  ["xTravelMm", "X travel", "mm"],
  ["yTravelMm", "Y travel", "mm"],
  ["zTravelMm", "Z travel", "mm"],
  ["spindleMaxRpm", "Max spindle speed", "RPM"],
  ["tableSizeMm", "Table size", "mm"],
  ["maxWorkpieceWeightKg", "Max workpiece weight", "kg"],
  ["controllerBrand", "Controller brand"],
  ["controllerModel", "Controller model"],
  ["toolMagazineCapacity", "Tool magazine pockets"],
  ["chuckSizeMm", "Chuck size", "mm"],
  ["swingDiameterMm", "Swing diameter", "mm"],
  ["maxTurningLengthMm", "Max turning length", "mm"],
  ["wireDiameterMm", "Wire diameter", "mm"],
  ["powerRatingKw", "Power rating", "kW"],
  ["coolantType", "Coolant type"],
  ["notes", "Spec remarks"],
];

function MachineDetailPage() {
  const { machineId } = Route.useParams();
  const navigate = useNavigate();
  const { isAuthenticated, role } = useErp();

  const [activeTab, setActiveTab] = useState<"overview" | "maintenance" | "history" | "edit">(
    "overview",
  );
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [maintenanceDialogOpen, setMaintenanceDialogOpen] = useState(false);
  const [editingMaintenance, setEditingMaintenance] = useState<MachineMaintenanceDto | null>(null);

  const canRead = canReadMachines(role);
  const canManage = canManageMachines(role);

  const machineQuery = useMachineQuery(machineId);
  const statusHistoryQuery = useMachineStatusHistoryQuery(machineId, { sortOrder: "desc" });
  const maintenanceQuery = useMachineMaintenanceListQuery(machineId, { sortOrder: "desc" });

  const updateMachine = useUpdateMachineMutation();
  const archiveMachine = useArchiveMachineMutation();
  const restoreMachine = useRestoreMachineMutation();
  const updateStatus = useUpdateMachineStatusMutation();
  const createMaintenance = useCreateMaintenanceMutation();
  const updateMaintenance = useUpdateMaintenanceMutation();

  if (!canRead) {
    return (
      <Unauthorized message="Machine records are visible to Owner, Admin, and Programmer / Planner roles." />
    );
  }

  if (machineQuery.isLoading) {
    return <LoadingState rows={6} />;
  }

  if (machineQuery.isError) {
    return (
      <ErrorState
        title="Could not load machine"
        description={
          machineQuery.error instanceof Error
            ? machineQuery.error.message
            : "Failed to load machine."
        }
        onRetry={() => void machineQuery.refetch()}
      />
    );
  }

  const machine = machineQuery.data;
  if (!machine) {
    return (
      <EmptyState
        title="Machine not found"
        description="The requested machine record does not exist or belongs to another company."
        action={
          <Button asChild variant="outline" size="sm">
            <Link to="/machines">Back to machines</Link>
          </Button>
        }
      />
    );
  }

  async function handleUpdateMachine(values: MachineFormValues) {
    if (!machine) return;
    const body = buildUpdateMachinePayload(values, machine);
    if (!isAuthenticated) {
      toast.success(`Machine "${values.machineName}" updated (demo)`);
      setActiveTab("overview");
      return;
    }
    await updateMachine.mutateAsync({ machineId: machine.id, body });
    toast.success("Machine updated");
    setActiveTab("overview");
  }

  async function handleArchive() {
    if (!machine) return;
    if (!isAuthenticated) {
      toast.success(`Machine "${machine.machineName}" archived (demo)`);
      void navigate({ to: "/machines" });
      return;
    }
    try {
      await archiveMachine.mutateAsync(machine.id);
      toast.success(`Machine "${machine.machineName}" archived`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to archive machine");
    }
  }

  async function handleRestore() {
    if (!machine) return;
    if (!isAuthenticated) {
      toast.success(`Machine "${machine.machineName}" restored (demo)`);
      return;
    }
    try {
      await restoreMachine.mutateAsync({ machineId: machine.id });
      toast.success(`Machine "${machine.machineName}" restored`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to restore machine");
    }
  }

  async function handleStatusTransition(body: UpdateMachineStatusRequest) {
    if (!machine) return;
    if (!isAuthenticated) {
      toast.success(`Machine status changed to ${body.status} (demo)`);
      return;
    }
    await updateStatus.mutateAsync({ machineId: machine.id, body });
    toast.success(`Machine status updated to ${body.status}`);
  }

  async function handleCreateMaintenance(body: CreateMaintenanceRequest) {
    if (!machine) return;
    if (!isAuthenticated) {
      toast.success(`Maintenance "${body.title}" logged (demo)`);
      return;
    }
    await createMaintenance.mutateAsync({ machineId: machine.id, body });
    toast.success("Maintenance record created");
  }

  async function handleUpdateMaintenance(maintenanceId: string, body: UpdateMaintenanceRequest) {
    if (!machine) return;
    if (!isAuthenticated) {
      toast.success("Maintenance record updated (demo)");
      return;
    }
    await updateMaintenance.mutateAsync({ machineId: machine.id, maintenanceId, body });
    toast.success("Maintenance record updated");
  }

  const specs = machine.specifications;
  const populatedSpecRows = specs
    ? SPEC_LABELS.filter(([key]) => specs[key] !== undefined && specs[key] !== null)
    : [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={
          <Link to="/machines" className="inline-flex items-center gap-1 hover:text-foreground">
            <ArrowLeft className="size-3.5" />
            Machines
          </Link>
        }
        title={machine.machineName}
        description={[
          machine.machineCode,
          machine.machineType.replace(/_/g, " "),
          [machine.manufacturer, machine.model].filter(Boolean).join(" "),
          machine.locationName,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={machine.status} />
            {canManage && machine.status !== "DECOMMISSIONED" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStatusDialogOpen(true)}
              >
                <RefreshCw className="mr-1.5 size-3.5" />
                Change status
              </Button>
            )}
            {canManage &&
              machine.status !== "INACTIVE" &&
              machine.status !== "DECOMMISSIONED" && (
                <ConfirmDialog
                  trigger={
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      disabled={archiveMachine.isPending}
                    >
                      <Archive className="mr-1.5 size-3.5" />
                      Archive
                    </Button>
                  }
                  title={`Archive ${machine.machineName}?`}
                  description="This marks the machine INACTIVE while keeping machine code, status logs, and maintenance history intact."
                  confirmLabel="Archive machine"
                  destructive
                  onConfirm={() => void handleArchive()}
                />
              )}
            {canManage && machine.status === "INACTIVE" && (
              <Button
                variant="outline"
                size="sm"
                disabled={restoreMachine.isPending}
                onClick={() => void handleRestore()}
              >
                <RotateCcw className="mr-1.5 size-3.5" />
                Restore machine
              </Button>
            )}
          </div>
        }
      />

      <Tabs
        value={activeTab}
        onValueChange={(value) =>
          setActiveTab(value as "overview" | "maintenance" | "history" | "edit")
        }
      >
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="maintenance">
            Maintenance
            {machine.maintenanceSummary ? ` (${machine.maintenanceSummary.totalRecords})` : ""}
          </TabsTrigger>
          <TabsTrigger value="history">Status history</TabsTrigger>
          {canManage && <TabsTrigger value="edit">Edit details</TabsTrigger>}
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Identity & classification">
              <dl className="px-4 py-1">
                <DetailRow label="Machine code">
                  <span className="font-mono">{machine.machineCode}</span>
                </DetailRow>
                <DetailRow label="Machine name">{machine.machineName}</DetailRow>
                <DetailRow label="Type">{machine.machineType.replace(/_/g, " ")}</DetailRow>
                <DetailRow label="Category">{machine.machineCategory ?? "—"}</DetailRow>
                <DetailRow label="Manufacturer">{machine.manufacturer ?? "—"}</DetailRow>
                <DetailRow label="Model">{machine.model ?? "—"}</DetailRow>
                <DetailRow label="Serial number">
                  <span className="font-mono">{machine.serialNumber ?? "—"}</span>
                </DetailRow>
                <DetailRow label="Location">{machine.locationName ?? "—"}</DetailRow>
                <DetailRow label="Status">
                  <StatusBadge status={machine.status} />
                </DetailRow>
                <DetailRow label="Description">{machine.description ?? "—"}</DetailRow>
              </dl>
            </Section>

            <Section title="Dates, warranty & acquisition">
              <dl className="px-4 py-1">
                <DetailRow label="Purchase date">{machine.purchaseDate ?? "—"}</DetailRow>
                <DetailRow label="Purchase ref">{machine.purchaseReference ?? "—"}</DetailRow>
                <DetailRow label="Purchase cost">
                  {machine.purchaseCost
                    ? `${machine.currencyCode ?? ""} ${machine.purchaseCost}`.trim()
                    : "—"}
                </DetailRow>
                <DetailRow label="Installation">{machine.installationDate ?? "—"}</DetailRow>
                <DetailRow label="Commissioning">{machine.commissioningDate ?? "—"}</DetailRow>
                <DetailRow label="Warranty start">{machine.warrantyStartDate ?? "—"}</DetailRow>
                <DetailRow label="Warranty end">{machine.warrantyEndDate ?? "—"}</DetailRow>
                <DetailRow label="Archived at">{formatTimestamp(machine.archivedAt)}</DetailRow>
                <DetailRow label="Last updated">{formatTimestamp(machine.updatedAt)}</DetailRow>
                <DetailRow label="Notes">{machine.notes ?? "—"}</DetailRow>
              </dl>
            </Section>

            <Section
              title="Technical specifications"
              description={specs ? `Schema v${specs.schemaVersion}` : "No specs recorded"}
            >
              {populatedSpecRows.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground">
                  No technical specifications have been configured for this machine.
                </p>
              ) : (
                <dl className="px-4 py-1">
                  {populatedSpecRows.map(([key, label, unit]) => (
                    <DetailRow key={key} label={label}>
                      {String(specs?.[key])}
                      {unit ? ` ${unit}` : ""}
                    </DetailRow>
                  ))}
                </dl>
              )}
            </Section>

            {machine.maintenanceSummary && (
              <Section title="Maintenance summary" description="Derived from recorded service logs">
                <dl className="px-4 py-1">
                  <DetailRow label="Total logs">
                    {machine.maintenanceSummary.totalRecords}
                  </DetailRow>
                  <DetailRow label="Open">{machine.maintenanceSummary.openCount}</DetailRow>
                  <DetailRow label="In progress">
                    {machine.maintenanceSummary.inProgressCount}
                  </DetailRow>
                  <DetailRow label="Completed">
                    {machine.maintenanceSummary.completedCount}
                  </DetailRow>
                  <DetailRow label="Latest reported">
                    {formatTimestamp(machine.maintenanceSummary.latestReportedAt)}
                  </DetailRow>
                </dl>
              </Section>
            )}
          </div>
        </TabsContent>

        <TabsContent value="maintenance" className="mt-4">
          <Section
            title="Maintenance & breakdown logs"
            description="Preventive service, repairs, breakdowns, and inspections for this machine."
            actions={
              canManage && machine.status !== "DECOMMISSIONED" ? (
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingMaintenance(null);
                    setMaintenanceDialogOpen(true);
                  }}
                >
                  <Plus className="mr-1.5 size-3.5" />
                  Log maintenance
                </Button>
              ) : undefined
            }
          >
            {maintenanceQuery.isLoading ? (
              <div className="p-6">
                <LoadingState rows={4} />
              </div>
            ) : maintenanceQuery.isError ? (
              <div className="p-6">
                <ErrorState
                  title="Could not load maintenance logs"
                  description={
                    maintenanceQuery.error instanceof Error
                      ? maintenanceQuery.error.message
                      : "Failed to load maintenance history."
                  }
                  onRetry={() => void maintenanceQuery.refetch()}
                />
              </div>
            ) : (maintenanceQuery.data?.items.length ?? 0) === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No maintenance logs yet"
                  description="No preventive maintenance, breakdown, or inspection records exist for this machine."
                  action={
                    canManage && machine.status !== "DECOMMISSIONED" ? (
                      <Button
                        size="sm"
                        onClick={() => {
                          setEditingMaintenance(null);
                          setMaintenanceDialogOpen(true);
                        }}
                      >
                        <Wrench className="mr-1.5 size-3.5" />
                        Log maintenance
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reported</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Title & Resolution</TableHead>
                    <TableHead>Downtime</TableHead>
                    <TableHead>Cost</TableHead>
                    <TableHead>Status</TableHead>
                    {canManage && <TableHead className="text-right">Action</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {maintenanceQuery.data?.items.map((record) => {
                    const editable =
                      record.status !== "COMPLETED" && record.status !== "CANCELLED";
                    return (
                      <TableRow key={record.id}>
                        <TableCell className="text-xs text-muted-foreground">
                          <div>{formatTimestamp(record.reportedAt)}</div>
                          {record.nextMaintenanceDate && (
                            <div className="mt-0.5">Next due: {record.nextMaintenanceDate}</div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs font-medium">
                          {record.maintenanceType}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{record.title}</div>
                          {record.description && (
                            <div className="text-xs text-muted-foreground">{record.description}</div>
                          )}
                          {record.resolutionNotes && (
                            <div className="mt-0.5 text-xs text-foreground">
                              Resolution: {record.resolutionNotes}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          {record.downtimeMinutes !== null ? `${record.downtimeMinutes} min` : "—"}
                        </TableCell>
                        <TableCell className="text-xs font-mono">
                          {record.cost
                            ? `${record.currencyCode ?? ""} ${record.cost}`.trim()
                            : "—"}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={record.status} />
                        </TableCell>
                        {canManage && (
                          <TableCell className="text-right">
                            {editable ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setEditingMaintenance(record);
                                  setMaintenanceDialogOpen(true);
                                }}
                              >
                                <Pencil className="mr-1 size-3.5" />
                                Update
                              </Button>
                            ) : (
                              <span className="text-xs text-muted-foreground">Locked</span>
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </Section>
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <Section
            title="Lifecycle status history"
            description="Append-only audit trail of machine status transitions."
          >
            {statusHistoryQuery.isLoading ? (
              <div className="p-6">
                <LoadingState rows={4} />
              </div>
            ) : statusHistoryQuery.isError ? (
              <div className="p-6">
                <ErrorState
                  title="Could not load status history"
                  description={
                    statusHistoryQuery.error instanceof Error
                      ? statusHistoryQuery.error.message
                      : "Failed to load status history."
                  }
                  onRetry={() => void statusHistoryQuery.refetch()}
                />
              </div>
            ) : (statusHistoryQuery.data?.items.length ?? 0) === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No status transitions recorded"
                  description="Status change events appear here when the machine is registered or transitioned."
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>Previous</TableHead>
                    <TableHead>New status</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {statusHistoryQuery.data?.items.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatTimestamp(entry.changedAt)}
                      </TableCell>
                      <TableCell>
                        {entry.previousStatus ? (
                          <StatusBadge status={entry.previousStatus} />
                        ) : (
                          <span className="text-xs text-muted-foreground">Initial</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={entry.newStatus} />
                      </TableCell>
                      <TableCell className="text-sm">{entry.reason ?? "—"}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {entry.notes ?? "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Section>
        </TabsContent>

        {canManage && (
          <TabsContent value="edit" className="mt-4">
            <Section
              title="Edit machine profile"
              description="Update metadata, installation dates, or technical specifications. Use Change Status for lifecycle state changes."
            >
              <div className="p-5">
                <MachineForm
                  initialMachine={machine}
                  submitLabel="Save changes"
                  isSubmitting={updateMachine.isPending}
                  onCancel={() => setActiveTab("overview")}
                  onSubmit={handleUpdateMachine}
                />
              </div>
            </Section>
          </TabsContent>
        )}
      </Tabs>

      {canManage && (
        <>
          <ChangeMachineStatusDialog
            open={statusDialogOpen}
            onOpenChange={setStatusDialogOpen}
            machineName={machine.machineName}
            currentStatus={machine.status}
            isPending={updateStatus.isPending}
            onConfirm={handleStatusTransition}
          />
          <MaintenanceDialog
            open={maintenanceDialogOpen}
            onOpenChange={setMaintenanceDialogOpen}
            existingRecord={editingMaintenance}
            isPending={createMaintenance.isPending || updateMaintenance.isPending}
            onCreate={handleCreateMaintenance}
            onUpdate={handleUpdateMaintenance}
          />
        </>
      )}
    </div>
  );
}
