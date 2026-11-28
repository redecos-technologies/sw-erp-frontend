import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Activity,
  Archive,
  ArrowLeft,
  Hammer,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import {
  AdjustLifeDialog,
  ConsumeLifeDialog,
  ResharpeningDialog,
  UpdateConditionDialog,
  UpdateToolStatusDialog,
} from "@/components/tools/tool-dialogs";
import {
  buildUpdateToolPayload,
  PhysicalToolForm,
  type ToolFormValues,
} from "@/components/tools/tool-form";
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
  canManageTools,
  canReadTools,
  useAdjustToolLifeMutation,
  useConsumeToolLifeMutation,
  useCreateToolResharpeningMutation,
  useRetireToolMutation,
  useToolHistoryQuery,
  useToolLifeHistoryQuery,
  useToolQuery,
  useToolResharpeningHistoryQuery,
  useUpdateToolConditionMutation,
  useUpdateToolMutation,
  useUpdateToolStatusMutation,
} from "@/hooks/use-erp-queries";
import type {
  AdjustToolLifeRequest,
  ConsumeToolLifeRequest,
  CreateToolResharpeningRequest,
  ToolHistoryDto,
  UpdateToolConditionRequest,
  UpdateToolStatusRequest,
} from "@/types/api";

export const Route = createFileRoute("/_erp/tools/$toolId")({
  component: ToolDetailPage,
});

function formatTimestamp(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString();
}

function summarizeHistoryChange(entry: ToolHistoryDto): string {
  if (entry.remainingLifeBefore !== null && entry.remainingLifeAfter !== null) {
    return `Life: ${entry.remainingLifeBefore} h → ${entry.remainingLifeAfter} h`;
  }
  if (entry.conditionBefore || entry.conditionAfter) {
    return `Condition: ${entry.conditionBefore ?? "INITIAL"} → ${entry.conditionAfter ?? "—"}`;
  }
  if (entry.statusBefore || entry.statusAfter) {
    return `Status: ${entry.statusBefore ?? "INITIAL"} → ${entry.statusAfter ?? "—"}`;
  }
  return entry.eventType;
}

function ToolDetailPage() {
  const { toolId } = Route.useParams();
  const navigate = useNavigate();
  const { isAuthenticated, role } = useErp();

  const [activeTab, setActiveTab] = useState<
    "overview" | "life" | "resharpening" | "history" | "edit"
  >("overview");
  const [conditionOpen, setConditionOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [consumeOpen, setConsumeOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [resharpOpen, setResharpOpen] = useState(false);

  const canRead = canReadTools(role);
  const canManage = canManageTools(role);

  const toolQuery = useToolQuery(toolId);
  const lifeHistoryQuery = useToolLifeHistoryQuery(toolId, { limit: 50, sortOrder: "desc" });
  const resharpeningQuery = useToolResharpeningHistoryQuery(toolId, {
    limit: 50,
    sortOrder: "desc",
  });
  const unifiedHistoryQuery = useToolHistoryQuery(toolId, { limit: 50, sortOrder: "desc" });

  const updateTool = useUpdateToolMutation();
  const retireTool = useRetireToolMutation();
  const updateCondition = useUpdateToolConditionMutation();
  const updateStatus = useUpdateToolStatusMutation();
  const consumeLife = useConsumeToolLifeMutation();
  const adjustLife = useAdjustToolLifeMutation();
  const createResharpening = useCreateToolResharpeningMutation();

  if (!canRead) {
    return (
      <Unauthorized message="Tool records are visible to Owner, Admin, and Programmer / Planner roles." />
    );
  }

  if (toolQuery.isLoading) {
    return <LoadingState rows={6} />;
  }

  if (toolQuery.isError) {
    return (
      <ErrorState
        title="Could not load physical tool"
        description={
          toolQuery.error instanceof Error ? toolQuery.error.message : "Failed to load tool."
        }
        onRetry={() => void toolQuery.refetch()}
      />
    );
  }

  const tool = toolQuery.data;
  if (!tool) {
    return (
      <EmptyState
        title="Physical tool not found"
        description="The requested physical tool does not exist or belongs to another company."
        action={
          <Button asChild variant="outline" size="sm">
            <Link to="/tools">Back to tools</Link>
          </Button>
        }
      />
    );
  }

  const isTerminal = tool.status === "RETIRED" || tool.status === "LOST";
  const canConsume =
    canManage && (tool.status === "AVAILABLE" || tool.status === "IN_USE");
  const canResharpen = canManage && !isTerminal && tool.status !== "IN_USE";

  async function handleUpdate(values: ToolFormValues) {
    if (!tool) return;
    const body = buildUpdateToolPayload(values);
    if (!isAuthenticated) {
      toast.success(`Tool "${values.toolName}" updated (demo)`);
      setActiveTab("overview");
      return;
    }
    await updateTool.mutateAsync({ toolId: tool.id, body });
    toast.success("Physical tool updated");
    setActiveTab("overview");
  }

    async function handleRetire() {
      if (!tool) return;
      if (!isAuthenticated) {
        toast.success(`Tool "${tool.toolCode}" retired (demo)`);
        void navigate({ to: "/tools" });
        return;
      }
      try {
        await retireTool.mutateAsync(tool.id);
        toast.success(`Tool "${tool.toolCode}" retired`);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Failed to retire tool");
      }
    }

      async function handleConditionChange(body: UpdateToolConditionRequest) {
        if (!tool) return;
        if (!isAuthenticated) {
          toast.success(`Condition changed to ${body.toolCondition} (demo)`);
          return;
        }
        await updateCondition.mutateAsync({ toolId: tool.id, body });
        toast.success(`Condition updated to ${body.toolCondition}`);
      }

      async function handleStatusChange(body: UpdateToolStatusRequest) {
        if (!tool) return;
        if (!isAuthenticated) {
          toast.success(`Status changed to ${body.status} (demo)`);
          return;
        }
        await updateStatus.mutateAsync({ toolId: tool.id, body });
        toast.success(`Status updated to ${body.status}`);
      }

      async function handleConsumeLife(body: ConsumeToolLifeRequest) {
        if (!tool) return;
        if (!isAuthenticated) {
          toast.success(`Recorded ${body.actualUsageHours} h consumption (demo)`);
          return;
        }
        const res = await consumeLife.mutateAsync({ toolId: tool.id, body });
        toast.success(`Remaining life updated to ${res.tool.remainingLifeHours} h`);
      }

      async function handleAdjustLife(body: AdjustToolLifeRequest) {
        if (!tool) return;
        if (!isAuthenticated) {
          toast.success(`Applied ${body.adjustmentType} adjustment (demo)`);
          return;
        }
        const res = await adjustLife.mutateAsync({ toolId: tool.id, body });
        toast.success(`Remaining life adjusted to ${res.tool.remainingLifeHours} h`);
      }

      async function handleResharpening(body: CreateToolResharpeningRequest) {
        if (!tool) return;
        if (!isAuthenticated) {
          toast.success(`${body.serviceType ?? "RESHARPENING"} logged (demo)`);
          return;
        }
        const res = await createResharpening.mutateAsync({ toolId: tool.id, body });
        toast.success(`Recorded ${res.historyEntry.eventType} (${res.tool.toolCondition})`);
      }

      return (
        <div className="space-y-5">
          <PageHeader
            eyebrow={
              <Link to="/tools" className="inline-flex items-center gap-1 hover:text-foreground">
                <ArrowLeft className="size-3.5" />
                Tools
              </Link>
            }
        title={`${tool.toolCode} · ${tool.toolName}`}
            description={[
              tool.subType.replace(/_/g, " "),
              tool.serialNumber ? `S/N: ${tool.serialNumber}` : null,
              tool.substrate,
              tool.coating,
            ]
              .filter(Boolean)
              .join(" · ")}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={tool.toolCondition} />
                <StatusBadge status={tool.status} />
                    <StatusBadge status={tool.lifeStatus} />

                    {canManage && !isTerminal && (
                      <Button variant="outline" size="sm" onClick={() => setConditionOpen(true)}>
                        <Hammer className="mr-1.5 size-3.5" />
                        Condition
                      </Button>
                    )}
                      { canManage && !isTerminal && (
                        <Button variant="outline" size="sm" onClick={() => setStatusOpen(true)}>
                          <RefreshCw className="mr-1.5 size-3.5" />
                          Status
                        </Button>
                      )}
                    {canConsume && (
                      <Button variant="outline" size="sm" onClick={() => setConsumeOpen(true)}>
                        <Activity className="mr-1.5 size-3.5" />
                        Consume life
                      </Button>
                    )}
                    {canManage && !isTerminal && (
                      <Button variant="outline" size="sm" onClick={() => setAdjustOpen(true)}>
                        <SlidersHorizontal className="mr-1.5 size-3.5" />
                        Adjust life
                      </Button>
                    )}
                    {canResharpen && (
                      <Button size="sm" onClick={() => setResharpOpen(true)}>
                        <Sparkles className="mr-1.5 size-3.5" />
                        Resharpen
                      </Button>
                    )}
                    {canManage && tool.status !== "RETIRED" && tool.status !== "IN_USE" && (
                      <ConfirmDialog
                        trigger={
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            disabled={retireTool.isPending}
                          >
                            <Archive className="mr-1.5 size-3.5" />
                            Retire
                          </Button>
                        }
                        title={`Retire ${tool.toolCode}?`}
                        description="Retiring sets status to RETIRED and excludes this tool from future allocation while preserving all life and service history."
                        confirmLabel="Retire tool"
                        destructive
                        onConfirm={() => void handleRetire()}
                      />
                    )}
                  </div>
        }
      />

                <Tabs
                  value={activeTab}
                  onValueChange={(value) =>
                    setActiveTab(value as "overview" | "life" | "resharpening" | "history" | "edit")
                  }
                >
                  <TabsList>
                    <TabsTrigger value="overview">Overview</TabsTrigger>
                    <TabsTrigger value="life">Life history</TabsTrigger>
                    <TabsTrigger value="resharpening">Resharpening</TabsTrigger>
                    <TabsTrigger value="history">Unified history</TabsTrigger>
                    {canManage && <TabsTrigger value="edit">Edit tool</TabsTrigger>}
                  </TabsList>

                  <TabsContent value="overview" className="mt-4">
                    <div className="grid gap-4 lg:grid-cols-2">
                        <Section title="Identity & lifecycle">
                          <dl className="px-4 py-1">
                            <DetailRow label="Tool code">
                              <span className="font-mono">{tool.toolCode}</span>
                            </DetailRow>
                            <DetailRow label="Tool name">{tool.toolName}</DetailRow>
                              <DetailRow label="Sub type">{tool.subType.replace(/_/g, " ")}</DetailRow>
                              <DetailRow label="Serial number">
                                <span className="font-mono">{tool.serialNumber ?? "—"}</span>
                              </DetailRow>
                              <DetailRow label="Condition">
                                <StatusBadge status={tool.toolCondition} />
                              </DetailRow>
                              <DetailRow label="Status">
                                <StatusBadge status={tool.status} />
                              </DetailRow>
                              <DetailRow label="Remaining life">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono font-medium">{tool.remainingLifeHours} h</span>
                                  <StatusBadge status={tool.lifeStatus} />
                                </div>
                              </DetailRow>
                              <DetailRow label="Notes">{tool.notes ?? "—"}</DetailRow>
                              <DetailRow label="Created">{formatTimestamp(tool.createdAt)}</DetailRow>
                              <DetailRow label="Last updated">{formatTimestamp(tool.updatedAt)}</DetailRow>
                              <DetailRow label="Archived at">{formatTimestamp(tool.archivedAt)}</DetailRow>
                          </dl>
                        </Section>

                          <Section title="Geometry & cutting specs">
                            <dl className="px-4 py-1">
                              <DetailRow label="Cutting diameter (d1)">
                                {tool.d1Mm ? `${tool.d1Mm} mm` : "—"}
                              </DetailRow>
                              <DetailRow label="Shank diameter (d2)">
                                {tool.d2ShankMm ? `${tool.d2ShankMm} mm` : "—"}
                              </DetailRow>
                              <DetailRow label="Corner radius (r)">{tool.rMm ? `${tool.rMm} mm` : "—"}</DetailRow>
                              <DetailRow label="Flutes">{tool.flutes ?? "—"}</DetailRow>
                              <DetailRow label="Max axial depth (apMax)">
                                {tool.apMaxMm ? `${tool.apMaxMm} mm` : "—"}
                              </DetailRow>
                              <DetailRow label="Reach length (lReach)">
                                {tool.lReachMm ? `${tool.lReachMm} mm` : "—"}
                              </DetailRow>
                              <DetailRow label="Overall length (OAL)">
                                {tool.oalMm ? `${tool.oalMm} mm` : "—"}
                              </DetailRow>
                              <DetailRow label="Helix angle">
                                {tool.helixDeg ? `${tool.helixDeg}°` : "—"}
                              </DetailRow>
                              <DetailRow label="Substrate">{tool.substrate ?? "—"}</DetailRow>
                              <DetailRow label="Coating">{tool.coating ?? "—"}</DetailRow>
                              <DetailRow label="Coolant">{tool.coolant ?? "—"}</DetailRow>
                              <DetailRow label="ISO groups">
                                {tool.isoGroups?.length ? (
                                  <span className="font-mono">{tool.isoGroups.join(", ")}</span>
                                ) : (
                                  "—"
                                )}
                              </DetailRow>
                            </dl>
                          </Section>
                        </div>
                      </TabsContent>

                        <TabsContent value="life" className="mt-4">
                          <Section
                            title="Tool life ledger"
                            description="Independent append-only record of registration, consumption, adjustments, and resharpening restoration."
                          >
                              {
                                lifeHistoryQuery.isLoading ? (
                                  <div className="p-6">
                                    <LoadingState rows={4} />
                                  </div>
                                ): lifeHistoryQuery.isError ? (
                                <div className="p-6">
                                  <ErrorState
                                    title="Could not load life history"
                                    description={
                    lifeHistoryQuery.error instanceof Error
                                  ? lifeHistoryQuery.error.message
                                  : "Failed to load life history."
                  }
                                  onRetry={() => void lifeHistoryQuery.refetch()}
                />
                                </div>
                              ): (lifeHistoryQuery.data?.items.length ?? 0) === 0 ? (
                            <div className="p-6">
                              <EmptyState
                                title="No life events recorded"
                                description="Life consumption, adjustments, and restoration entries appear here."
                              />
                            </div>
                            ) : (
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>Timestamp</TableHead>
                                  <TableHead>Event</TableHead>
                                  <TableHead>Usage / Delta</TableHead>
                                  <TableHead>Life change</TableHead>
                                  <TableHead>Reference</TableHead>
                                  <TableHead>Remarks</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                  {lifeHistoryQuery.data?.items.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatTimestamp(entry.createdAt)}
                      </TableCell>
                      <TableCell className="text-xs font-medium">{entry.eventType}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {entry.actualUsageHours ? `${entry.actualUsageHours} h` : "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {entry.remainingLifeBefore ?? "—"} h &rarr;{" "}
                        {entry.remainingLifeAfter ?? "—"} h
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {entry.reference ?? "—"}
                      </TableCell>
                      <TableCell className="text-sm">{entry.remarks ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Section>
        </TabsContent>

        <TabsContent value="resharpening" className="mt-4">
          <Section
            title="Resharpening & refurbishment log"
            description="Service dates, providers, costs, condition updates, and life restored."
          >
            {resharpeningQuery.isLoading ? (
              <div className="p-6">
                <LoadingState rows={4} />
              </div>
            ) : resharpeningQuery.isError ? (
              <div className="p-6">
                <ErrorState
                  title="Could not load resharpening history"
                  description={
                    resharpeningQuery.error instanceof Error
                      ? resharpeningQuery.error.message
                      : "Failed to load resharpening logs."
                  }
                  onRetry={() => void resharpeningQuery.refetch()}
                />
              </div>
            ) : (resharpeningQuery.data?.items.length ?? 0) === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No resharpening records yet"
                  description="No resharpening or refurbishment events have been logged for this tool."
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Service date</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Provider</TableHead>
                    <TableHead>Life restored</TableHead>
                    <TableHead>Cost</TableHead>
                    <TableHead>Condition after</TableHead>
                    <TableHead>Remarks</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {resharpeningQuery.data?.items.map((rec) => (
                    <TableRow key={rec.id}>
                      <TableCell className="text-xs">
                        {rec.eventDate.slice(0, 10)}
                      </TableCell>
                      <TableCell className="text-xs font-medium">{rec.eventType}</TableCell>
                      <TableCell className="text-sm">{rec.serviceProvider ?? "—"}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {rec.actualUsageHours
                          ? `+${rec.actualUsageHours} h (${rec.remainingLifeBefore} → ${rec.remainingLifeAfter})`
                          : "No life change"}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {rec.cost ? `${rec.currencyCode ?? ""} ${rec.cost}`.trim() : "—"}
                      </TableCell>
                      <TableCell>
                        {rec.conditionAfter ? <StatusBadge status={rec.conditionAfter} /> : "—"}
                      </TableCell>
                      <TableCell className="text-sm">{rec.remarks ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Section>
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <Section
            title="Unified tool history"
            description="Chronological append-only audit log across registration, life tracking, condition, status, resharpening, and retirement."
          >
            {unifiedHistoryQuery.isLoading ? (
              <div className="p-6">
                <LoadingState rows={4} />
              </div>
            ) : unifiedHistoryQuery.isError ? (
              <div className="p-6">
                <ErrorState
                  title="Could not load tool history"
                  description={
                    unifiedHistoryQuery.error instanceof Error
                      ? unifiedHistoryQuery.error.message
                      : "Failed to load tool history."
                  }
                  onRetry={() => void unifiedHistoryQuery.refetch()}
                />
              </div>
            ) : (unifiedHistoryQuery.data?.items.length ?? 0) === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No history events"
                  description="Audit events for this physical tool will appear here."
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>Event</TableHead>
                    <TableHead>Change</TableHead>
                    <TableHead>Reference / Provider</TableHead>
                    <TableHead>Remarks</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {unifiedHistoryQuery.data?.items.map((evt) => (
                    <TableRow key={evt.id}>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatTimestamp(evt.createdAt)}
                      </TableCell>
                      <TableCell className="text-xs font-medium">{evt.eventType}</TableCell>
                      <TableCell className="text-sm">{summarizeHistoryChange(evt)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {evt.reference ?? evt.serviceProvider ?? "—"}
                      </TableCell>
                      <TableCell className="text-sm">{evt.remarks ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Section>
        </TabsContent>

        { canManage && (
                                    <TabsContent value="edit" className="mt-4">
                                      <Section
                                        title="Edit physical tool specifications"
                                        description="Condition, status, and remaining life are managed through dedicated audited actions."
                                      >
                                        <div className="p-5">
                                            <PhysicalToolForm
                  mode="edit"
                                            initialTool={tool}
                                            submitLabel="Save changes"
                                            isSubmitting={updateTool.isPending}
                                            onCancel={() => setActiveTab("overview")}
                                            onSubmit={handleUpdate}
                                          />
                                        </div>
                                      </Section>
                                    </TabsContent>
                                  )}
                              </Tabs>

                              {canManage && (
        <>
          <UpdateConditionDialog
            open={conditionOpen}
            onOpenChange={setConditionOpen}
            currentCondition={tool.toolCondition}
            isPending={updateCondition.isPending}
            onConfirm={handleConditionChange}
          />
          <UpdateToolStatusDialog
            open={statusOpen}
            onOpenChange={setStatusOpen}
            currentStatus={tool.status}
            isPending={updateStatus.isPending}
            onConfirm={handleStatusChange}
          />
          <ConsumeLifeDialog
            open={consumeOpen}
            onOpenChange={setConsumeOpen}
            remainingLifeHours={tool.remainingLifeHours}
            isPending={consumeLife.isPending}
            onConfirm={handleConsumeLife}
          />
          <AdjustLifeDialog
            open={adjustOpen}
            onOpenChange={setAdjustOpen}
            remainingLifeHours={tool.remainingLifeHours}
            isPending={adjustLife.isPending}
            onConfirm={handleAdjustLife}
          />
          <ResharpeningDialog
            open={resharpOpen}
            onOpenChange={setResharpOpen}
            tool={tool}
            isPending={createResharpening.isPending}
            onConfirm={handleResharpening}
          />
        </>
                              )}
                            </div>
                            );
}
