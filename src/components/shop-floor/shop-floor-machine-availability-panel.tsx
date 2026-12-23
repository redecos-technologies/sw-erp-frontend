import { useState } from "react";
import { Cpu, MapPin, RefreshCw, Search } from "lucide-react";

import { Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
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
import { useShopFloorMachinesQuery } from "@/hooks/use-shop-floor-queries";
import { MACHINE_SUBTYPE_LABELS } from "@/components/machines/machine-options";
import { cn } from "@/lib/utils";
import { normalizeProductionPlanApiError } from "@/services/production-plans-api";
import type { MachineOperationalStatus, MachineSubType } from "@/types/api";

export function ShopFloorMachineAvailabilityPanel() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"ALL" | MachineOperationalStatus>("ALL");
  const [subtype, setSubtype] = useState<"ALL" | MachineSubType>("ALL");

  const machinesQuery = useShopFloorMachinesQuery({
    ...(search.trim() ? { search: search.trim() } : {}),
    status,
    subtype,
  });

  const items = machinesQuery.data?.items ?? [];
  const normalizedError = machinesQuery.error
    ? normalizeProductionPlanApiError(machinesQuery.error)
    : null;

  return (
    <Section
      title="Machine Availability (Read-Only)"
      description="Shop-floor workcenters, operational statuses, bay locations, and active released plan assignments."
      actions={
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          onClick={() => void machinesQuery.refetch()}
          disabled={machinesQuery.isFetching}
        >
          <RefreshCw className={cn("mr-1 size-3", machinesQuery.isFetching && "animate-spin")} />
          Refresh
        </Button>
      }
    >
      <div className="flex flex-wrap items-center gap-2.5 border-b px-4 py-3">
        <div className="relative min-w-[210px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            aria-label="Search shop floor machines"
            className="pl-8"
            placeholder="Search machine code, name, or shop-floor bay…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <Select
          value={status}
          onValueChange={(value) => setStatus(value as "ALL" | MachineOperationalStatus)}
        >
          <SelectTrigger aria-label="Filter machine operational status" className="w-[175px]">
            <SelectValue placeholder="Machine status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="MAINTENANCE">Maintenance</SelectItem>
            <SelectItem value="BREAKDOWN">Breakdown</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={subtype}
          onValueChange={(value) => setSubtype(value as "ALL" | MachineSubType)}
        >
          <SelectTrigger aria-label="Filter machine subtype" className="w-[195px]">
            <SelectValue placeholder="Machine subtype" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All subtypes</SelectItem>
            {Object.entries(MACHINE_SUBTYPE_LABELS).map(([key, label]) => (
              <SelectItem key={key} value={key}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {machinesQuery.isLoading ? (
        <div className="p-4">
          <LoadingState rows={3} />
        </div>
      ) : normalizedError ? (
        <div className="p-4">
          <ErrorState
            title="Could not load machine availability"
            description={normalizedError.message}
            onRetry={() => void machinesQuery.refetch()}
          />
        </div>
      ) : items.length === 0 ? (
        <div className="p-4">
          <EmptyState
            title="No machines match current filters"
            description="Adjust the machine search, status, or subtype filter to inspect shop-floor centers."
          />
        </div>
      ) : (
        <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((machine) => (
            <div
              key={machine.id}
              className="flex flex-col justify-between rounded-lg border bg-card p-3.5 text-xs"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Cpu className="size-3.5 text-muted-foreground" />
                      <span className="font-mono font-semibold text-foreground">
                        {machine.machineCode}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm font-medium text-foreground">
                      {machine.machineName}
                    </p>
                  </div>
                  <StatusBadge status={machine.operationalStatus} />
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                  <span>
                    {machine.machineSubtype
                      ? MACHINE_SUBTYPE_LABELS[machine.machineSubtype]
                      : "CNC Center"}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-foreground">
                    <MapPin className="size-3 text-muted-foreground" />
                    {machine.shopFloorBay ?? "Unassigned Bay"}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                  {machine.spindleTaper && <span>Taper: {machine.spindleTaper}</span>}
                  {machine.maxSpindleRpm !== null && (
                    <span>Max {machine.maxSpindleRpm.toLocaleString()} RPM</span>
                  )}
                  {machine.atcCapacity !== null && <span>ATC {machine.atcCapacity}</span>}
                </div>
              </div>

              <div className="mt-3 border-t pt-2.5">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Assigned Released Operations ({machine.assignedOperations.length})
                </p>
                {machine.assignedOperations.length === 0 ? (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    No active released operations assigned
                  </p>
                ) : (
                  <ul className="mt-1 space-y-1">
                    {machine.assignedOperations.slice(0, 3).map((op) => (
                      <li
                        key={op.operationId}
                        className="flex items-center justify-between gap-2 text-[11px]"
                      >
                        <span className="truncate font-mono text-foreground">
                          {op.operationNumber} · {op.partNumber} ({op.workOrderNumber})
                        </span>
                        <span className="shrink-0 text-muted-foreground">
                          Rev v{op.revisionNumber}
                          {op.activeBatchCount > 0 ? ` · ${op.activeBatchCount} batch` : ""}
                        </span>
                      </li>
                    ))}
                    {machine.assignedOperations.length > 3 && (
                      <li className="text-[11px] text-muted-foreground">
                        +{machine.assignedOperations.length - 3} more assigned operations
                      </li>
                    )}
                  </ul>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}
