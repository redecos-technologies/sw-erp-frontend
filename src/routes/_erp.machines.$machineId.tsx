import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Wrench,
} from "lucide-react";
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
import {
  formatHourlyRate,
  MACHINE_AXES_LABELS,
  MACHINE_CONTROLLER_BRAND_LABELS,
  MACHINE_COOLANT_LABELS,
  MACHINE_OPERATIONAL_STATUS_LABELS,
  MACHINE_SPINDLE_TAPER_LABELS,
  MACHINE_SUBTYPE_LABELS,
} from "@/components/machines/machine-options";
import { MachineShiftTimeline } from "@/components/machines/machine-shift-timeline";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import { useErp, useRoleActivities } from "@/context/erp-context";
import {
  canManageMachineAttributes,
  canManageMachines,
  canReadMachines,
  useArchiveMachineMutation,
  useCreateMaintenanceMutation,
  useMachineAttributesQuery,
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

function formatCustomAttributeValue(
  rawValue: unknown,
  def: {
    dataType: string;
    unit: string | null;
    options: Array<{ value: string; label: string; isActive: boolean }> | null;
  } | null,
): string {
  if (rawValue === undefined || rawValue === null || rawValue === "") return "—";
  if (def?.dataType === "BOOLEAN" || typeof rawValue === "boolean") {
    return rawValue === true ? "Yes" : "No";
  }
  if (def?.dataType === "SINGLE_SELECT" && typeof rawValue === "string") {
    const opt = def.options?.find((o) => o.value === rawValue);
    return opt ? opt.label : rawValue;
  }
  if (def?.dataType === "MULTI_SELECT" && Array.isArray(rawValue)) {
    return rawValue
      .map((item) => {
        const opt = def.options?.find((o) => o.value === String(item));
        return opt ? opt.label : String(item);
      })
      .join(", ");
  }
  const str = Array.isArray(rawValue) ? rawValue.join(", ") : String(rawValue);
  return def?.unit ? `${str} ${def.unit}` : str;
}

function MachineDetailPage() {
  const { machineId } = Route.useParams();
  const navigate = useNavigate();
  const { isAuthenticated, role, authUser } = useErp();
  const roleActivities = useRoleActivities();

  const [activeTab, setActiveTab] = useState<"overview" | "maintenance" | "history" | "edit">(
    "overview",
  );
  const [assetAdminExpanded, setAssetAdminExpanded] = useState(false);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [maintenanceDialogOpen, setMaintenanceDialogOpen] = useState(false);
  const [editingMaintenance, setEditingMaintenance] = useState<MachineMaintenanceDto | null>(null);

  const canRead = canReadMachines(role);
  const canManage = canManageMachines(role);
  const canManageAttrs = canManageMachineAttributes(role, authUser?.permissions);

  const machineQuery = useMachineQuery(machineId);
  const attributesQuery = useMachineAttributesQuery({ includeInactive: true });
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
    const body = buildUpdateMachinePayload(values);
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
      toast.success(`Machine operational status changed to ${body.operationalStatus} (demo)`);
      return;
    }
    await updateStatus.mutateAsync({ machineId: machine.id, body });
    toast.success(`Machine operational status updated to ${body.operationalStatus}`);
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

  const subtypeLabel = machine.machineSubtype
    ? MACHINE_SUBTYPE_LABELS[machine.machineSubtype]
    : null;
  const axesLabel = machine.axesConfiguration
    ? MACHINE_AXES_LABELS[machine.axesConfiguration]
    : null;
  const taperLabel = machine.spindleTaper
    ? MACHINE_SPINDLE_TAPER_LABELS[machine.spindleTaper]
    : null;
  const controllerBrandLabel = machine.controllerBrand
    ? MACHINE_CONTROLLER_BRAND_LABELS[machine.controllerBrand]
    : null;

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
          subtypeLabel,
          [machine.manufacturer, machine.model].filter(Boolean).join(" "),
          machine.shopFloorBay,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={machine.operationalStatus} />
            {machine.archivedAt && <StatusBadge status="INACTIVE" />}
            {canManage && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStatusDialogOpen(true)}
              >
                <RefreshCw className="mr-1.5 size-3.5" />
                Change status
              </Button>
            )}
            {canManage && machine.archivedAt === null && (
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
                description="This hides the machine from active listings while keeping machine code, status logs, and maintenance history intact."
                confirmLabel="Archive machine"
                destructive
                onConfirm={() => void handleArchive()}
              />
            )}
            {canManage && machine.archivedAt !== null && (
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

      {machine.specIncomplete && (
        <Alert>
          <AlertTriangle className="size-4" />
          <AlertDescription className="text-xs">
            This migrated machine record is missing one or more required technical specifications.
            Open the <strong>Edit details</strong> tab to complete its CNC Master specification.
          </AlertDescription>
        </Alert>
      )}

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
            {/* Group 1: Machine Identity & Operational Status */}
            <Section title="Identity & Operational Status">
              <dl className="px-4 py-1">
                <DetailRow label="Machine Code">
                  <span className="font-mono font-medium">{machine.machineCode}</span>
                </DetailRow>
                <DetailRow label="Machine Name">{machine.machineName}</DetailRow>
                <DetailRow label="Machine Sub-Type">{subtypeLabel ?? "—"}</DetailRow>
                <DetailRow label="Manufacturer (OEM)">{machine.manufacturer ?? "—"}</DetailRow>
                <DetailRow label="Model">{machine.model ?? "—"}</DetailRow>
                <DetailRow label="Shop Floor / Bay">{machine.shopFloorBay ?? "—"}</DetailRow>
                <DetailRow label="Operational Status">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={machine.operationalStatus} />
                    <span className="text-xs text-muted-foreground">
                      ({MACHINE_OPERATIONAL_STATUS_LABELS[machine.operationalStatus]})
                    </span>
                  </div>
                </DetailRow>
              </dl>
            </Section>

            {/* Group 2: Kinematics & Envelope */}
            <Section title="Kinematics & Envelope">
              <dl className="px-4 py-1">
                <DetailRow label="Axes Configuration">{axesLabel ?? "—"}</DetailRow>
                <DetailRow label="X-Axis Travel">
                  <span className="font-mono">
                    {machine.xTravelMm !== null ? `${machine.xTravelMm} mm` : "—"}
                  </span>
                </DetailRow>
                <DetailRow label="Y-Axis Travel">
                  <span className="font-mono">
                    {machine.yTravelMm !== null ? `${machine.yTravelMm} mm` : "—"}
                  </span>
                </DetailRow>
                <DetailRow label="Z-Axis Travel">
                  <span className="font-mono">
                    {machine.zTravelMm !== null ? `${machine.zTravelMm} mm` : "—"}
                  </span>
                </DetailRow>
                <DetailRow label="Table Dimensions">
                  <span className="font-mono">
                    {machine.tableLengthMm !== null || machine.tableWidthMm !== null
                      ? `${machine.tableLengthMm ?? "—"} × ${machine.tableWidthMm ?? "—"} mm`
                      : "—"}
                  </span>
                </DetailRow>
                <DetailRow label="Max Workpiece Weight">
                  <span className="font-mono">
                    {machine.maxWorkpieceWeightKg !== null
                      ? `${machine.maxWorkpieceWeightKg.toLocaleString()} kg`
                      : "—"}
                  </span>
                </DetailRow>
              </dl>
            </Section>

            {/* Group 3: Spindle, Tooling & Control */}
            <Section title="Spindle, Tooling & Control">
              <dl className="px-4 py-1">
                <DetailRow label="Max Spindle Speed">
                  <span className="font-mono">
                    {machine.maxSpindleRpm !== null
                      ? `${machine.maxSpindleRpm.toLocaleString()} RPM`
                      : "—"}
                  </span>
                </DetailRow>
                <DetailRow label="Spindle Power">
                  <span className="font-mono">
                    {machine.spindlePowerKw !== null ? `${machine.spindlePowerKw} kW` : "—"}
                  </span>
                </DetailRow>
                <DetailRow label="Spindle Taper">
                  <span className="font-mono">{taperLabel ?? "—"}</span>
                </DetailRow>
                <DetailRow label="Tool Magazine (ATC)">
                  <span className="font-mono">
                    {machine.atcCapacity !== null ? `${machine.atcCapacity} Pockets` : "—"}
                  </span>
                </DetailRow>
                <DetailRow label="Coolant Delivery Types">
                  {machine.coolantTypes.length > 0 ? (
                    <div className="flex flex-wrap justify-end gap-1">
                      {machine.coolantTypes.map((ct) => (
                        <span
                          key={ct}
                          className="rounded border bg-muted/50 px-1.5 py-0.5 text-[11px] font-medium"
                        >
                          {MACHINE_COOLANT_LABELS[ct]}
                        </span>
                      ))}
                    </div>
                  ) : (
                    "—"
                  )}
                </DetailRow>
                <DetailRow label="Controller Brand">{controllerBrandLabel ?? "—"}</DetailRow>
                <DetailRow label="Controller Model">{machine.controllerModel ?? "—"}</DetailRow>
              </dl>
            </Section>

            {/* Group 4: Commercial Costing & Maintenance Summary */}
            <div className="space-y-4">
              <Section title="Commercial Costing">
                <dl className="px-4 py-1">
                  <DetailRow label="Hourly Machine Rate">
                    <span className="font-mono text-sm font-semibold">
                      {formatHourlyRate(machine.hourlyRate)}
                    </span>
                  </DetailRow>
                </dl>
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
          </div>

          {/* Group 5: Asset & Admin (Collapsible — collapsed by default) */}
          <div className="rounded-lg border bg-card shadow-card">
            <button
              type="button"
              aria-expanded={assetAdminExpanded}
              onClick={() => setAssetAdminExpanded((prev) => !prev)}
              className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-muted/30"
            >
              <div>
                <h3 className="text-sm font-semibold">Asset & Admin</h3>
                <p className="text-xs text-muted-foreground">
                  Serial number, acquisition dates, warranty window, purchase cost, and notes
                </p>
              </div>
              {assetAdminExpanded ? (
                <ChevronDown className="size-4 text-muted-foreground" />
              ) : (
                <ChevronRight className="size-4 text-muted-foreground" />
              )}
            </button>

            {assetAdminExpanded && (
              <dl className="border-t px-4 py-1" data-testid="asset-admin-details">
                <DetailRow label="Serial Number">
                  <span className="font-mono">{machine.serialNumber ?? "—"}</span>
                </DetailRow>
                <DetailRow label="Purchase Date">{machine.purchaseDate ?? "—"}</DetailRow>
                <DetailRow label="Install Date">{machine.installDate ?? "—"}</DetailRow>
                <DetailRow label="Warranty Start">{machine.warrantyStart ?? "—"}</DetailRow>
                <DetailRow label="Warranty End">{machine.warrantyEnd ?? "—"}</DetailRow>
                <DetailRow label="Purchase Cost">
                  {machine.purchaseCost
                    ? `${machine.currencyCode ?? ""} ${machine.purchaseCost}`.trim()
                    : "—"}
                </DetailRow>
                <DetailRow label="Currency Code">{machine.currencyCode ?? "—"}</DetailRow>
                <DetailRow label="Maintenance / Setup Notes">{machine.notes ?? "—"}</DetailRow>
                <DetailRow label="Archived at">{formatTimestamp(machine.archivedAt)}</DetailRow>
                <DetailRow label="Last updated">{formatTimestamp(machine.updatedAt)}</DetailRow>
              </dl>
            )}
          </div>

          {/* Group 6: Custom Specifications */}
          {(() => {
            const defs = attributesQuery.data ?? [];
            const customMap = machine.customAttributes ?? {};
            const defByKey = new Map(defs.map((d) => [d.key, d]));

            const rows: Array<{
              key: string;
              label: string;
              value: string;
              isInactive: boolean;
            }> = [];

            for (const def of defs) {
              const rawVal = customMap[def.key];
              const hasValue =
                rawVal !== undefined &&
                rawVal !== null &&
                rawVal !== "" &&
                (!Array.isArray(rawVal) || rawVal.length > 0);
              if (def.isActive && def.isVisible) {
                rows.push({
                  key: def.key,
                  label: def.label,
                  value: formatCustomAttributeValue(rawVal, def),
                  isInactive: false,
                });
              } else if (!def.isActive && hasValue) {
                rows.push({
                  key: def.key,
                  label: def.label,
                  value: formatCustomAttributeValue(rawVal, def),
                  isInactive: true,
                });
              }
            }

            for (const [k, rawVal] of Object.entries(customMap)) {
              if (!defByKey.has(k) && rawVal !== undefined && rawVal !== null && rawVal !== "") {
                rows.push({
                  key: k,
                  label: k,
                  value: formatCustomAttributeValue(rawVal, null),
                  isInactive: true,
                });
              }
            }

            return (
              <Section
                title="Custom Specifications"
                description="Tenant-configured CNC attributes stored on this machine."
                actions={
                  canManageAttrs ? (
                    <Button asChild variant="outline" size="sm">
                      <Link to="/machines/attributes">Configure fields</Link>
                    </Button>
                  ) : undefined
                }
              >
                {rows.length === 0 ? (
                  <p className="px-4 py-4 text-xs text-muted-foreground">
                    No custom machine specifications configured or recorded.
                  </p>
                ) : (
                  <dl className="px-4 py-1" data-testid="custom-specifications-details">
                    {rows.map((row) => (
                      <DetailRow key={row.key} label={row.label}>
                        <span className="inline-flex items-center justify-end gap-2 font-mono">
                          {row.isInactive && (
                            <Badge variant="outline" className="font-sans text-[10px] font-normal">
                              Inactive field
                            </Badge>
                          )}
                          <span>{row.value}</span>
                        </span>
                      </DetailRow>
                    ))}
                  </dl>
                )}
              </Section>
            );
          })()}

          <Section
            title="Shift schedule & machine timeline"
            description="24-hour shift windows, overnight carry-over, and scheduled machine activity."
          >
            <MachineShiftTimeline
              activities={roleActivities}
              machines={[machine.machineCode]}
              compact
            />
          </Section>
        </TabsContent>

        <TabsContent value="maintenance" className="mt-4">
          <Section
            title="Maintenance & breakdown logs"
            description="Preventive service, repairs, breakdowns, and inspections for this machine."
            actions={
              canManage ? (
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
                    canManage ? (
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
            title="Operational status history"
            description="Append-only audit trail of machine operational status transitions."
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
              description="Update CNC technical specifications, commercial costing, or optional Asset & Admin information."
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
            currentStatus={machine.operationalStatus}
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
