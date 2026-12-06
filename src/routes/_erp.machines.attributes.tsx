import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowLeft, ArrowUp, Pencil, Plus, Power } from "lucide-react";
import { toast } from "sonner";

import { PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import {
  ATTRIBUTE_DATA_TYPE_LABELS,
  MachineAttributeFormDialog,
} from "@/components/machines/machine-attribute-dialogs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
  canManageMachineAttributes,
  canReadMachineAttributes,
  useCreateMachineAttributeMutation,
  useMachineAttributesQuery,
  useReorderMachineAttributesMutation,
  useUpdateMachineAttributeMutation,
  useUpdateMachineAttributeStatusMutation,
} from "@/hooks/use-erp-queries";
import type {
  CreateMachineAttributeRequest,
  MachineAttributeDefinitionDto,
  UpdateMachineAttributeRequest,
} from "@/types/api";

export const Route = createFileRoute("/_erp/machines/attributes")({
  component: MachineAttributesPage,
});

function MachineAttributesPage() {
  const { isAuthenticated, role, authUser } = useErp();
  const [includeInactive, setIncludeInactive] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MachineAttributeDefinitionDto | null>(null);

  const canRead = canReadMachineAttributes(role, authUser?.permissions);
  const canManage = canManageMachineAttributes(role, authUser?.permissions);

  const attributesQuery = useMachineAttributesQuery({ includeInactive });
  const createMutation = useCreateMachineAttributeMutation();
  const updateMutation = useUpdateMachineAttributeMutation();
  const statusMutation = useUpdateMachineAttributeStatusMutation();
  const reorderMutation = useReorderMachineAttributesMutation();

  if (!canRead) {
    return (
      <Unauthorized message="Custom machine fields are visible to Owner, Admin, and Programmer / Planner roles." />
    );
  }

  const definitions = attributesQuery.data ?? [];

  async function handleCreate(body: CreateMachineAttributeRequest) {
    if (!isAuthenticated) {
      toast.success(`Custom field "${body.label}" created (demo)`);
      return;
    }
    await createMutation.mutateAsync(body);
    toast.success(`Custom field "${body.label}" created`);
  }

  async function handleUpdate(attributeId: string, body: UpdateMachineAttributeRequest) {
    if (!isAuthenticated) {
      toast.success("Custom field updated (demo)");
      return;
    }
    await updateMutation.mutateAsync({ attributeId, body });
    toast.success("Custom field updated");
  }

  async function handleToggleStatus(def: MachineAttributeDefinitionDto) {
    if (!isAuthenticated) {
      toast.success(
        `Custom field "${def.label}" ${def.isActive ? "deactivated" : "activated"} (demo)`,
      );
      return;
    }
    try {
      await statusMutation.mutateAsync({
        attributeId: def.id,
        body: { isActive: !def.isActive },
      });
      toast.success(
        def.isActive
          ? `"${def.label}" deactivated. Existing machine values remain preserved.`
          : `"${def.label}" activated.`,
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update field status");
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= definitions.length) return;

    const reordered = [...definitions];
    const [moved] = reordered.splice(index, 1);
    if (!moved) return;
    reordered.splice(targetIndex, 0, moved);

    if (!isAuthenticated) {
      toast.success(`Moved "${moved.label}" (demo)`);
      return;
    }
    try {
      await reorderMutation.mutateAsync({
        orderedIds: reordered.map((d) => d.id),
      });
      toast.success("Field order updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to reorder fields");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={
          <Link to="/machines" className="inline-flex items-center gap-1 hover:text-foreground">
            <ArrowLeft className="size-3.5" />
            Machines
          </Link>
        }
        title="Custom Machine Fields"
        description="Configure company-specific CNC machine attributes rendered in the Custom Specifications section without altering standardized Planner columns."
        actions={
          canManage ? (
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="mr-1.5 size-4" />
              Add custom field
            </Button>
          ) : undefined
        }
      />

      <Section
        title="Configured field definitions"
        description="Deactivating a field hides it from new machine entry while safely preserving historical values on existing machines."
        actions={
          <label className="flex cursor-pointer items-center gap-2 text-xs">
            <Checkbox
              checked={includeInactive}
              onCheckedChange={(checked) => setIncludeInactive(Boolean(checked))}
            />
            <span>Show inactive fields</span>
          </label>
        }
      >
        {attributesQuery.isLoading ? (
          <div className="p-6">
            <LoadingState rows={5} />
          </div>
        ) : attributesQuery.isError ? (
          <div className="p-6">
            <ErrorState
              title="Could not load custom machine fields"
              description={
                attributesQuery.error instanceof Error
                  ? attributesQuery.error.message
                  : "Failed to load custom machine fields."
              }
              onRetry={() => void attributesQuery.refetch()}
            />
          </div>
        ) : definitions.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No custom machine fields yet"
              description="Add fields such as Rotary Table Diameter, Guideway Type, Pallet Changer, or Probe System."
              action={
                canManage ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditing(null);
                      setDialogOpen(true);
                    }}
                  >
                    <Plus className="mr-1.5 size-4" />
                    Add custom field
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[70px]">Order</TableHead>
                <TableHead>Field & Key</TableHead>
                <TableHead>Type & Unit</TableHead>
                <TableHead>Behavior</TableHead>
                <TableHead>Machines Using</TableHead>
                <TableHead>Status</TableHead>
                {canManage && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {definitions.map((def, idx) => (
                <TableRow key={def.id}>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <span className="w-5 font-mono text-xs text-muted-foreground">
                        {idx + 1}
                      </span>
                      {canManage && (
                        <div className="flex flex-col">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5"
                            aria-label={`Move ${def.label} up`}
                            disabled={idx === 0 || reorderMutation.isPending}
                            onClick={() => void handleMove(idx, -1)}
                          >
                            <ArrowUp className="size-3" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5"
                            aria-label={`Move ${def.label} down`}
                            disabled={idx === definitions.length - 1 || reorderMutation.isPending}
                            onClick={() => void handleMove(idx, 1)}
                          >
                            <ArrowDown className="size-3" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{def.label}</div>
                    <div className="font-mono text-xs text-muted-foreground">{def.key}</div>
                    {def.description && (
                      <div className="mt-0.5 text-xs text-muted-foreground">{def.description}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-xs">
                    <Badge variant="outline">{ATTRIBUTE_DATA_TYPE_LABELS[def.dataType]}</Badge>
                    {def.unit && (
                      <div className="mt-1 font-mono text-muted-foreground">Unit: {def.unit}</div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {def.isRequired && <Badge variant="secondary">Required</Badge>}
                      {def.isVisible && <Badge variant="outline">Visible</Badge>}
                      {def.isSearchable && <Badge variant="outline">Searchable</Badge>}
                      {def.isFilterable && <Badge variant="outline">Filterable</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {def.usageCount} {def.usageCount === 1 ? "machine" : "machines"}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={def.isActive ? "ACTIVE" : "INACTIVE"} />
                  </TableCell>
                  {canManage && (
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditing(def);
                            setDialogOpen(true);
                          }}
                        >
                          <Pencil className="mr-1 size-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={statusMutation.isPending}
                          onClick={() => void handleToggleStatus(def)}
                        >
                          <Power className="mr-1 size-3.5" />
                          {def.isActive ? "Deactivate" : "Activate"}
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>

      <MachineAttributeFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialDefinition={editing}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
      />
    </div>
  );
}
