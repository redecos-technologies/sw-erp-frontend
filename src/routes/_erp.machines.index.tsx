import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Archive, ChevronDown, ChevronRight, Filter, Plus, RotateCcw, Search, Settings2 } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { MachineFilterBuilder } from "@/components/machines/machine-filter-builder";
import {
  formatHourlyRate,
  MACHINE_AXES_LABELS,
  MACHINE_AXES_OPTIONS,
  MACHINE_CONTROLLER_BRAND_OPTIONS,
  MACHINE_OPERATIONAL_STATUS_OPTIONS,
  MACHINE_SPINDLE_TAPER_OPTIONS,
  MACHINE_SUBTYPE_LABELS,
  MACHINE_SUBTYPE_OPTIONS,
} from "@/components/machines/machine-options";
import { MachineShiftTimeline } from "@/components/machines/machine-shift-timeline";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { useErp, useRoleActivities } from "@/context/erp-context";
import {
  canManageMachineFilterSets,
  canManageMachines,
  canReadMachines,
  useArchiveMachineMutation,
  useCreateMachineFilterSetMutation,
  useDeleteMachineFilterSetMutation,
  useDuplicateMachineFilterSetMutation,
  useFilteredMachinesQuery,
  useMachineAttributesQuery,
  useMachineFilterSetsQuery,
  useMachinesQuery,
  useRestoreMachineMutation,
  useUpdateMachineFilterSetMutation,
} from "@/hooks/use-erp-queries";
import type {
  FilterMachinesRequest,
  ListMachinesQuery,
  MachineAxesConfiguration,
  MachineControllerBrand,
  MachineFilterConfigDto,
  MachineFilterSetDto,
  MachineListItemDto,
  MachineOperationalStatus,
  MachineSortField,
  MachineSpindleTaper,
  MachineSubType,
} from "@/types/api";

export const Route = createFileRoute("/_erp/machines/")({
  component: MachinesPage,
});

const PAGE_SIZE = 20;

function formatTravel(m: MachineListItemDto): string {
  if (m.xTravelMm === null || m.yTravelMm === null || m.zTravelMm === null) return "—";
  return `${m.xTravelMm} × ${m.yTravelMm} × ${m.zTravelMm} mm`;
}

function MachinesPage() {
  const { isAuthenticated, role, authUser } = useErp();
  const roleActivities = useRoleActivities();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [machineSubtype, setMachineSubtype] = useState<MachineSubType | "ALL">("ALL");
  const [operationalStatus, setOperationalStatus] = useState<MachineOperationalStatus | "ALL">("ALL");
  const [axesConfiguration, setAxesConfiguration] = useState<MachineAxesConfiguration | "ALL">("ALL");
  const [manufacturer, setManufacturer] = useState("");
  const [spindleTaper, setSpindleTaper] = useState<MachineSpindleTaper | "ALL">("ALL");
  const [controllerBrand, setControllerBrand] = useState<MachineControllerBrand | "ALL">("ALL");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [sortBy, setSortBy] = useState<MachineSortField>("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  const [shiftTimelineOpen, setShiftTimelineOpen] = useState(false);
  const [filterBuilderOpen, setFilterBuilderOpen] = useState(false);
  const [selectedFilterSetId, setSelectedFilterSetId] = useState<string | null>(null);
  const [appliedFilterConfig, setAppliedFilterConfig] = useState<MachineFilterConfigDto | null>(
    null,
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const canRead = canReadMachines(role);
  const canManage = canManageMachines(role);
  const canManageFilterSets = canManageMachineFilterSets(role, authUser?.permissions);

  const isDynamicFilterActive = Boolean(
    selectedFilterSetId || (appliedFilterConfig && appliedFilterConfig.conditions.length > 0),
  );

  const queryParams: ListMachinesQuery = {
    page,
    limit: PAGE_SIZE,
    sortBy,
    sortOrder,
    ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
    ...(machineSubtype !== "ALL" ? { machineSubtype } : {}),
    ...(operationalStatus !== "ALL" ? { operationalStatus } : {}),
    ...(axesConfiguration !== "ALL" ? { axesConfiguration } : {}),
    ...(manufacturer.trim() ? { manufacturer: manufacturer.trim() } : {}),
    ...(spindleTaper !== "ALL" ? { spindleTaper } : {}),
    ...(controllerBrand !== "ALL" ? { controllerBrand } : {}),
    ...(includeArchived ? { includeArchived: true } : {}),
  };

  const filterRequestBody: FilterMachinesRequest = {
    page,
    limit: PAGE_SIZE,
    sortBy,
    sortOrder,
    ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
    ...(includeArchived ? { includeArchived: true } : {}),
    ...(selectedFilterSetId ? { filterSetId: selectedFilterSetId } : {}),
    ...(appliedFilterConfig && appliedFilterConfig.conditions.length > 0
      ? { filter: appliedFilterConfig }
      : {}),
  };

  const machinesQuery = useMachinesQuery(queryParams);
  const filteredMachinesQuery = useFilteredMachinesQuery(filterRequestBody, isDynamicFilterActive);
  const customAttributesQuery = useMachineAttributesQuery({ includeInactive: true });
  const filterSetsQuery = useMachineFilterSetsQuery();

  const createFilterSetMutation = useCreateMachineFilterSetMutation();
  const updateFilterSetMutation = useUpdateMachineFilterSetMutation();
  const duplicateFilterSetMutation = useDuplicateMachineFilterSetMutation();
  const deleteFilterSetMutation = useDeleteMachineFilterSetMutation();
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

  const activeQuery = isDynamicFilterActive ? filteredMachinesQuery : machinesQuery;
  const data = activeQuery.data;
  const items = data?.items ?? [];
  const pagination = data?.pagination;
  const totalItems = pagination?.totalItems ?? 0;
  const totalPages = pagination?.totalPages ?? 0;

  const customDefinitions = customAttributesQuery.data ?? [];
  const savedFilterSets = filterSetsQuery.data ?? [];
  const activeConditionCount =
    appliedFilterConfig?.conditions.length ??
    savedFilterSets.find((s) => s.id === selectedFilterSetId)?.filterConfig.conditions.length ??
    0;

  function handleSelectFilterSet(filterSet: MachineFilterSetDto | null) {
    setPage(1);
    if (!filterSet) {
      setSelectedFilterSetId(null);
      setAppliedFilterConfig(null);
      return;
    }
    setSelectedFilterSetId(filterSet.id);
    setAppliedFilterConfig(null);
  }

  function handleApplyDynamicFilter(
    config: MachineFilterConfigDto,
    filterSetId?: string | null,
  ) {
    setPage(1);
    setSelectedFilterSetId(filterSetId ?? null);
    setAppliedFilterConfig(config);
  }

  function handleClearDynamicFilters() {
    setPage(1);
    setSelectedFilterSetId(null);
    setAppliedFilterConfig(null);
  }

  async function handleCreateFilterSet(payload: {
    name: string;
    description: string | null;
    filterConfig: MachineFilterConfigDto;
  }): Promise<MachineFilterSetDto> {
    if (!isAuthenticated) {
      const demoCreated: MachineFilterSetDto = {
        id: `demo-fs-${Date.now()}`,
        companyId: "demo-company",
        name: payload.name,
        description: payload.description,
        filterConfig: payload.filterConfig,
        createdById: "demo-user",
        updatedById: "demo-user",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        warnings: [],
      };
      toast.success(`Saved filter set "${payload.name}" (demo)`);
      return demoCreated;
    }
    try {
      const created = await createFilterSetMutation.mutateAsync(payload);
      toast.success(`Saved filter set "${created.name}"`);
      return created;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save filter set");
      throw error;
    }
  }

  async function handleUpdateFilterSet(
    id: string,
    payload: {
      name: string;
      description: string | null;
      filterConfig: MachineFilterConfigDto;
    },
  ): Promise<MachineFilterSetDto> {
    if (!isAuthenticated) {
      const existing = savedFilterSets.find((s) => s.id === id);
      const demoUpdated: MachineFilterSetDto = {
        id,
        companyId: existing?.companyId ?? "demo-company",
        name: payload.name,
        description: payload.description,
        filterConfig: payload.filterConfig,
        createdById: existing?.createdById ?? "demo-user",
        updatedById: "demo-user",
        createdAt: existing?.createdAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        warnings: [],
      };
      toast.success(`Updated filter set "${payload.name}" (demo)`);
      return demoUpdated;
    }
    try {
      const updated = await updateFilterSetMutation.mutateAsync({ id, body: payload });
      toast.success(`Updated filter set "${updated.name}"`);
      return updated;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update filter set");
      throw error;
    }
  }

  async function handleDuplicateFilterSet(id: string): Promise<MachineFilterSetDto> {
    if (!isAuthenticated) {
      const source = savedFilterSets.find((s) => s.id === id);
      const demoDup: MachineFilterSetDto = {
        id: `demo-fs-copy-${Date.now()}`,
        companyId: source?.companyId ?? "demo-company",
        name: `${source?.name ?? "Filter Set"} (Copy)`,
        description: source?.description ?? null,
        filterConfig: source?.filterConfig ?? { logic: "AND", conditions: [] },
        createdById: "demo-user",
        updatedById: "demo-user",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        warnings: source?.warnings ?? [],
      };
      toast.success(`Duplicated filter set "${demoDup.name}" (demo)`);
      return demoDup;
    }
    try {
      const duplicated = await duplicateFilterSetMutation.mutateAsync({ id });
      toast.success(`Duplicated filter set as "${duplicated.name}"`);
      return duplicated;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to duplicate filter set");
      throw error;
    }
  }

  async function handleDeleteFilterSet(id: string): Promise<void> {
    if (!isAuthenticated) {
      if (selectedFilterSetId === id) {
        handleClearDynamicFilters();
      }
      toast.success("Deleted filter set (demo)");
      return;
    }
    try {
      await deleteFilterSetMutation.mutateAsync(id);
      if (selectedFilterSetId === id) {
        handleClearDynamicFilters();
      }
      toast.success("Deleted filter set");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete filter set");
      throw error;
    }
  }

  const hasActiveFilters =
    isDynamicFilterActive ||
    Boolean(search.trim()) ||
    machineSubtype !== "ALL" ||
    operationalStatus !== "ALL" ||
    axesConfiguration !== "ALL" ||
    Boolean(manufacturer.trim()) ||
    spindleTaper !== "ALL" ||
    controllerBrand !== "ALL" ||
    includeArchived;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Machines"
        description="Manage CNC machining centers, kinematics & spindle specifications, operational statuses, and maintenance logs."
        actions={
          canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild variant="outline" size="sm">
                <Link to="/machines/attributes">
                  <Settings2 className="mr-1.5 size-4" />
                  Custom fields
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/machines/new">
                  <Plus className="mr-1.5 size-4" />
                  Register machine
                </Link>
              </Button>
            </div>
          ) : undefined
        }
      />

      <section className="min-w-0 rounded-lg border bg-card shadow-card">
        <button
          type="button"
          aria-expanded={shiftTimelineOpen}
          aria-controls="machine-shift-timeline-panel"
          onClick={() => setShiftTimelineOpen((prev) => !prev)}
          className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-muted/30"
        >
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold">
              Shift schedule &amp; machine utilization timeline
            </h2>
            <p className="truncate text-xs text-muted-foreground">
              Inspect configured shift coverage, overnight carry-over, unscheduled gaps, and active machine runs across 24 hours.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <span>{shiftTimelineOpen ? "Hide" : "Show"}</span>
            {shiftTimelineOpen ? (
              <ChevronDown className="size-4" />
            ) : (
              <ChevronRight className="size-4" />
            )}
          </div>
        </button>
        {shiftTimelineOpen && (
          <div id="machine-shift-timeline-panel" className="border-t">
            <MachineShiftTimeline activities={roleActivities} compact />
          </div>
        )}
      </section>

      <Section
        title="Equipment register"
        description={
          pagination
            ? `${totalItems} ${totalItems === 1 ? "machine" : "machines"} matching current filters`
            : "Search and filter company CNC equipment"
        }
      >
        <div className="flex flex-wrap items-center gap-2.5 border-b px-4 py-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="Search code, name, manufacturer, model, bay, serial…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <Input
            className="w-[155px]"
            aria-label="Filter by manufacturer"
            placeholder="Manufacturer…"
            value={manufacturer}
            disabled={isDynamicFilterActive}
            onChange={(event) => {
              setManufacturer(event.target.value);
              setPage(1);
            }}
          />

          {!isDynamicFilterActive && (
            <>
              <Select
                value={machineSubtype}
                onValueChange={(value) => {
                  setMachineSubtype(value as MachineSubType | "ALL");
                  setPage(1);
                }}
              >
                <SelectTrigger aria-label="Filter by sub-type" className="w-[185px]">
                  <SelectValue placeholder="Sub-Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All sub-types</SelectItem>
                  {MACHINE_SUBTYPE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={operationalStatus}
                onValueChange={(value) => {
                  setOperationalStatus(value as MachineOperationalStatus | "ALL");
                  setPage(1);
                }}
              >
                <SelectTrigger aria-label="Filter by operational status" className="w-[165px]">
                  <SelectValue placeholder="Operational Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All statuses</SelectItem>
                  {MACHINE_OPERATIONAL_STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={axesConfiguration}
                onValueChange={(value) => {
                  setAxesConfiguration(value as MachineAxesConfiguration | "ALL");
                  setPage(1);
                }}
              >
                <SelectTrigger aria-label="Filter by axes configuration" className="w-[175px]">
                  <SelectValue placeholder="Axes Configuration" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All axes</SelectItem>
                  {MACHINE_AXES_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={spindleTaper}
                onValueChange={(value) => {
                  setSpindleTaper(value as MachineSpindleTaper | "ALL");
                  setPage(1);
                }}
              >
                <SelectTrigger aria-label="Filter by spindle taper" className="w-[155px]">
                  <SelectValue placeholder="Spindle Taper" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All tapers</SelectItem>
                  {MACHINE_SPINDLE_TAPER_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={controllerBrand}
                onValueChange={(value) => {
                  setControllerBrand(value as MachineControllerBrand | "ALL");
                  setPage(1);
                }}
              >
                <SelectTrigger aria-label="Filter by controller brand" className="w-[165px]">
                  <SelectValue placeholder="Controller Brand" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All controllers</SelectItem>
                  {MACHINE_CONTROLLER_BRAND_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </>
          )}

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
            <SelectTrigger aria-label="Sort machines" className="w-[180px]">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt:desc">Newest first</SelectItem>
              <SelectItem value="machineCode:asc">Code (A–Z)</SelectItem>
              <SelectItem value="machineName:asc">Name (A–Z)</SelectItem>
              <SelectItem value="maxSpindleRpm:desc">Max RPM (high–low)</SelectItem>
              <SelectItem value="spindlePowerKw:desc">Power (high–low)</SelectItem>
              <SelectItem value="hourlyRate:asc">Hourly Rate (low–high)</SelectItem>
            </SelectContent>
          </Select>

          <label className="flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs">
            <Checkbox
              checked={includeArchived}
              onCheckedChange={(checked) => {
                setIncludeArchived(Boolean(checked));
                setPage(1);
              }}
            />
            <span>Include archived</span>
          </label>

          <Button
            type="button"
            variant={filterBuilderOpen || isDynamicFilterActive ? "default" : "outline"}
            size="sm"
            onClick={() => setFilterBuilderOpen((prev) => !prev)}
          >
            <Filter className="mr-1.5 size-3.5" />
            Filter Builder
            {activeConditionCount > 0 && (
              <Badge variant="secondary" className="ml-1.5 px-1.5 py-0 text-[10px]">
                {activeConditionCount}
              </Badge>
            )}
          </Button>
        </div>

        {(filterBuilderOpen || isDynamicFilterActive) && (
          <div className="border-b bg-muted/15 p-4">
            <MachineFilterBuilder
              customDefinitions={customDefinitions}
              savedFilterSets={savedFilterSets}
              selectedFilterSetId={selectedFilterSetId}
              appliedConfig={appliedFilterConfig}
              appliedWarnings={
                isDynamicFilterActive ? (filteredMachinesQuery.data?.warnings ?? []) : []
              }
              matchingCount={isDynamicFilterActive ? totalItems : null}
              isFiltering={filteredMachinesQuery.isFetching}
              canManageFilterSets={canManageFilterSets}
              onSelectFilterSet={handleSelectFilterSet}
              onApplyFilter={handleApplyDynamicFilter}
              onClearAll={handleClearDynamicFilters}
              onCreateFilterSet={handleCreateFilterSet}
              onUpdateFilterSet={handleUpdateFilterSet}
              onDuplicateFilterSet={handleDuplicateFilterSet}
              onDeleteFilterSet={handleDeleteFilterSet}
            />
          </div>
        )}

        {activeQuery.isLoading ? (
          <div className="p-6">
            <LoadingState rows={6} />
          </div>
        ) : activeQuery.isError ? (
          <div className="p-6">
            <ErrorState
              title="Could not load machines"
              description={
                activeQuery.error instanceof Error
                  ? activeQuery.error.message
                  : "Failed to load machines."
              }
              onRetry={() => void activeQuery.refetch()}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No machines found"
              description={
                hasActiveFilters
                  ? "No machines match your current search or filter criteria."
                  : "Register your first CNC machining center to build your shop register."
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
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[105px]">Machine Code</TableHead>
                    <TableHead>Machine Name</TableHead>
                    <TableHead>Sub-Type</TableHead>
                    <TableHead>Manufacturer / Model</TableHead>
                    <TableHead>Axes Configuration</TableHead>
                    <TableHead>X/Y/Z Travel</TableHead>
                    <TableHead>Max Spindle RPM</TableHead>
                    <TableHead>Spindle Power</TableHead>
                    <TableHead>Operational Status</TableHead>
                    <TableHead>Hourly Rate</TableHead>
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
                        {machine.shopFloorBay && (
                          <div className="text-xs text-muted-foreground">
                            {machine.shopFloorBay}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs font-medium">
                        {machine.machineSubtype
                          ? MACHINE_SUBTYPE_LABELS[machine.machineSubtype]
                          : "—"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {[machine.manufacturer, machine.model].filter(Boolean).join(" ") || "—"}
                      </TableCell>
                      <TableCell className="text-xs">
                        {machine.axesConfiguration
                          ? MACHINE_AXES_LABELS[machine.axesConfiguration]
                          : "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs whitespace-nowrap">
                        {formatTravel(machine)}
                      </TableCell>
                      <TableCell className="font-mono text-xs whitespace-nowrap">
                        {machine.maxSpindleRpm !== null
                          ? `${machine.maxSpindleRpm.toLocaleString()} RPM`
                          : "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs whitespace-nowrap">
                        {machine.spindlePowerKw !== null ? `${machine.spindlePowerKw} kW` : "—"}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1">
                          <StatusBadge status={machine.operationalStatus} />
                          {machine.archivedAt && <StatusBadge status="INACTIVE" />}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold whitespace-nowrap">
                        {formatHourlyRate(machine.hourlyRate)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button asChild variant="ghost" size="sm">
                            <Link to="/machines/$machineId" params={{ machineId: machine.id }}>
                              View
                            </Link>
                          </Button>
                          {canManage && machine.archivedAt === null && (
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
                              description="Archiving hides the machine from default listings while preserving machine code, status logs, and maintenance history."
                              confirmLabel="Archive machine"
                              destructive
                              onConfirm={() => void handleArchive(machine)}
                            />
                          )}
                          {canManage && machine.archivedAt !== null && (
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
            </div>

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
