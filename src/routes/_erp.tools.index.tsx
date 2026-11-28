import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Archive, Plus, Search } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import {
  ISO_GROUP_OPTIONS,
  TOOL_CONDITION_OPTIONS,
  TOOL_SUB_TYPE_OPTIONS,
} from "@/components/tools/tool-form";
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
  canManageTools,
  canReadTools,
  useRetireToolMutation,
  useToolsQuery,
} from "@/hooks/use-erp-queries";
import type {
  IsoGroup,
  ListToolsQuery,
  ToolCondition,
  ToolLifeStatusFilter,
  ToolListItemDto,
  ToolSortField,
  ToolStatus,
  ToolSubType,
} from "@/types/api";

export const Route = createFileRoute("/_erp/tools/")({
  component: ToolsPage,
});

const PAGE_SIZE = 20;

  function formatPhysicalSpecs(tool: ToolListItemDto): string {
    const parts: string[] = [];
    if (tool.d1Mm) parts.push(`Ø${tool.d1Mm}`);
    if (tool.apMaxMm) parts.push(`AP ${tool.apMaxMm}`);
    if (tool.lReachMm) parts.push(`L ${tool.lReachMm}`);
    if (tool.oalMm) parts.push(`OAL ${tool.oalMm}`);
    if (tool.flutes) parts.push(`${tool.flutes}F`);
    if (tool.coating) parts.push(tool.coating);
    if (tool.isoGroups?.length) parts.push(`ISO ${tool.isoGroups.join("/")}`);
    return parts.length > 0 ? parts.join(" · ") : "—";
  }

  function ToolsPage() {
    const { isAuthenticated, role } = useErp();
    const [search, setSearch] = useState("");
    const [subType, setSubType] = useState<ToolSubType | "ALL">("ALL");
    const [isoGroup, setIsoGroup] = useState<IsoGroup | "ALL">("ALL");
    const [toolCondition, setToolCondition] = useState<ToolCondition | "ALL">("ALL");
    const [status, setStatus] = useState<ToolStatus | "ALL">("ALL");
    const [lifeStatus, setLifeStatus] = useState<ToolLifeStatusFilter>("ALL");
    const [includeArchived, setIncludeArchived] = useState(false);
    const [sortBy, setSortBy] = useState<ToolSortField>("createdAt");
    const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
    const [page, setPage] = useState(1);

    const canRead = canReadTools(role);
    const canManage = canManageTools(role);

    const queryParams: ListToolsQuery = {
      page,
      limit: PAGE_SIZE,
      lifeStatus,
      sortBy,
      sortOrder,
      ...(search.trim() ? { search: search.trim() } : {}),
      ...(subType !== "ALL" ? { subType } : {}),
      ...(isoGroup !== "ALL" ? { isoGroup } : {}),
      ...(toolCondition !== "ALL" ? { toolCondition } : {}),
      ...(status !== "ALL" ? { status } : {}),
      ...(includeArchived ? { includeArchived: true } : {}),
    };

    const toolsQuery = useToolsQuery(queryParams);
    const retireMutation = useRetireToolMutation();

    if (!canRead) {
      return (
        <Unauthorized message="Tool records are visible to Owner, Admin, and Programmer / Planner roles." />
      );
    }

      async function handleRetire(tool: ToolListItemDto) {
        if (!isAuthenticated) {
          toast.success(`Tool "${tool.toolCode}" retired (demo)`);
          return;
        }
        try {
          await retireMutation.mutateAsync(tool.id);
          toast.success(`Tool "${tool.toolCode}" retired`);
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Failed to retire tool");
        }
      }

      const data = toolsQuery.data;
      const items = data?.items ?? [];
      const pagination = data?.pagination;
      const totalItems = pagination?.totalItems ?? 0;
      const totalPages = pagination?.totalPages ?? 0;

      return (
        <div className="space-y-5">
          <PageHeader
            title="Tools"
            description="Manage individual physical cutting tools, geometry specifications, remaining tool life, condition, and resharpening history."
            actions={
                    canManage ? (
                    <Button asChild size="sm">
                      <Link to="/tools/new">
                        <Plus className="mr-1.5 size-4" />
                        Add physical tool
                      </Link>
                    </Button>
                  ) : undefined
        }
      />

                  <Section
                    title="Physical tool inventory"
                    description={
                      pagination
                          ? `${totalItems} physical ${totalItems === 1 ? "tool" : "tools"} matching current filters`
                          : "Search and filter individual cutting tools"
                    }
                  >
                    <div className="flex flex-wrap items-center gap-2.5 border-b px-4 py-3">
                      <div className="relative min-w-[220px] flex-1">
                        <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                        <Input
                          className="pl-8"
                          placeholder="Search code, tool name, serial #…"
                          value={search}
                          onChange={(event) => {
                            setSearch(event.target.value);
                            setPage(1);
                          }}
                        />
                      </div>

                      <Select
                        value={subType}
                        onValueChange={(value) => {
                          setSubType(value as ToolSubType | "ALL");
                          setPage(1);
                        }}
                      >
                          <SelectTrigger className="w-[155px]">
                            <SelectValue placeholder="Sub type" />
                          </SelectTrigger>
                          <SelectContent>
                              <SelectItem value="ALL">All subtypes</SelectItem>
              {
                                TOOL_SUB_TYPE_OPTIONS.map((opt) => (
                                  <SelectItem key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </SelectItem>
                                ))
                              }
            </SelectContent>
                      </Select>

                      <Select
                        value={isoGroup}
                        onValueChange={(value) => {
                          setIsoGroup(value as IsoGroup | "ALL");
                          setPage(1);
                        }}
                      >
                          <SelectTrigger className="w-[130px]">
                            <SelectValue placeholder="ISO group" />
                          </SelectTrigger>
                          <SelectContent>
                              <SelectItem value="ALL">All ISO</SelectItem>
              {
                                ISO_GROUP_OPTIONS.map((opt) => (
                                  <SelectItem key={opt.value} value={opt.value}>
                                    ISO {opt.label} — {opt.description}
                                  </SelectItem>
                                ))
                              }
            </SelectContent>
                      </Select>

                      <Select
                        value={toolCondition}
                        onValueChange={(value) => {
                          setToolCondition(value as ToolCondition | "ALL");
                          setPage(1);
                        }}
                      >
                        <SelectTrigger className="w-[140px]">
                          <SelectValue placeholder="Condition" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ALL">All conditions</SelectItem>
                          {TOOL_CONDITION_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <Select
                        value={lifeStatus}
                        onValueChange={(value) => {
                          setLifeStatus(value as ToolLifeStatusFilter);
                          setPage(1);
                        }}
                      >
                        <SelectTrigger className="w-[135px]">
                          <SelectValue placeholder="Tool life" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ALL">All life levels</SelectItem>
                          <SelectItem value="LOW">Low life (≤10h)</SelectItem>
                          <SelectItem value="EXHAUSTED">Exhausted (0h)</SelectItem>
                        </SelectContent>
                      </Select>

                      <Select
                        value={includeArchived && status === "ALL" ? "WITH_ARCHIVED" : status}
                        onValueChange={(value) => {
                          if (value === "WITH_ARCHIVED") {
                            setStatus("ALL");
                            setIncludeArchived(true);
                          } else {
                            setStatus(value as ToolStatus | "ALL");
                            setIncludeArchived(value === "RETIRED" || value === "LOST");
                          }
                          setPage(1);
                        }}
                      >
                        <SelectTrigger className="w-[155px]">
                          <SelectValue placeholder="Status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ALL">Active inventory</SelectItem>
                          <SelectItem value="AVAILABLE">Available</SelectItem>
                          <SelectItem value="IN_USE">In use</SelectItem>
                          <SelectItem value="UNDER_RESHARPENING">Resharpening</SelectItem>
                          <SelectItem value="DAMAGED">Damaged</SelectItem>
                          <SelectItem value="RETIRED">Retired</SelectItem>
                          <SelectItem value="LOST">Lost</SelectItem>
                          <SelectItem value="WITH_ARCHIVED">Include retired/lost</SelectItem>
                        </SelectContent>
                      </Select>

                      <Select
                        value={`${sortBy}:${sortOrder}`}
                        onValueChange={(value) => {
                          const [nextSortBy, nextSortOrder] = value.split(":") as [
                            ToolSortField,
                            "asc" | "desc",
                          ];
                          setSortBy(nextSortBy);
                          setSortOrder(nextSortOrder);
                          setPage(1);
                        }}
                      >
                          <SelectTrigger className="w-[165px]">
                            <SelectValue placeholder="Sort by" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="createdAt:desc">Newest first</SelectItem>
                            <SelectItem value="toolCode:asc">Code (A–Z)</SelectItem>
                            <SelectItem value="toolName:asc">Name (A–Z)</SelectItem>
                            <SelectItem value="remainingLifeHours:asc">Lowest life first</SelectItem>
                            <SelectItem value="remainingLifeHours:desc">Highest life first</SelectItem>
                          </SelectContent>
                      </Select>
                    </div>

                    {toolsQuery.isLoading ? (
                      <div className="p-6">
                        <LoadingState rows={6} />
                      </div>
                    ) : toolsQuery.isError ? (
                      <div className="p-6">
                        <ErrorState
                          title="Could not load physical tools"
                          description={
                            toolsQuery.error instanceof Error
                              ? toolsQuery.error.message
                              : "Failed to load tools."
                          }
                          onRetry={() => void toolsQuery.refetch()}
                        />
                      </div>
                    ) : items.length === 0 ? (
                      <div className="p-6">
                        <EmptyState
                          title="No physical tools found"
                          description={
                search.trim() ||
                        subType !== "ALL" ||
                        isoGroup !== "ALL" ||
                        toolCondition !== "ALL" ||
                        status !== "ALL" ||
                        lifeStatus !== "ALL"
                        ? "No physical tools match your active filter criteria."
                        : "Add your first physical cutting tool to track specifications, life, and history."
              }
                        action={
                          canManage ? (
                            <Button asChild size="sm">
                              <Link to="/tools/new">
                                <Plus className="mr-1.5 size-4" />
                                Add physical tool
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
                              <TableHead className="w-[120px]">Code</TableHead>
                              <TableHead>Tool / Serial #</TableHead>
                              <TableHead>Subtype & Specs</TableHead>
                              <TableHead>Condition</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead>Remaining life</TableHead>
                              <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {items.map((tool) => (
                              <TableRow key={tool.id}>
                                <TableCell className="font-mono text-xs font-medium text-muted-foreground">
                                  <Link
                                    to="/tools/$toolId"
                                    params={{ toolId: tool.id }}
                                    className="hover:text-foreground hover:underline"
                                  >
                                    {tool.toolCode}
                                  </Link>
                                </TableCell>
                                <TableCell>
                                  <Link
                                    to="/tools/$toolId"
                                    params={{ toolId: tool.id }}
                                    className="font-medium hover:underline"
                                  >
                                    {tool.toolName}
                                  </Link>
                                    {
                                      tool.serialNumber && (
                                        <div className="font-mono text-xs text-muted-foreground">
                                          S/N: {tool.serialNumber}
                                        </div>
                                      )
                                    }
                    </TableCell>
                                <TableCell className="text-xs">
                                  <div className="font-medium">{tool.subType.replace(/_/g, " ")}</div>
                                  <div className="text-muted-foreground">{formatPhysicalSpecs(tool)}</div>
                                </TableCell>
                                  <TableCell>
                                    <StatusBadge status={tool.toolCondition} />
                                  </TableCell>
                                  <TableCell>
                                    <StatusBadge status={tool.status} />
                                  </TableCell>
                                  <TableCell className="text-xs">
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono font-medium">{tool.remainingLifeHours} h</span>
                                      <StatusBadge status={tool.lifeStatus} />
                                    </div>
                                  </TableCell>
                                  <TableCell className="text-right">
                                    <div className="flex items-center justify-end gap-1.5">
                                      <Button asChild variant="ghost" size="sm">
                                        <Link to="/tools/$toolId" params={{ toolId: tool.id }}>
                                          Manage
                                        </Link>
                                      </Button>
                                        { canManage && tool.status !== "RETIRED" && tool.status !== "IN_USE" && (
                                          <ConfirmDialog
                                            trigger={
                                              <Button
                                                variant="ghost"
                                                size="sm"
                                                className="text-destructive hover:text-destructive"
                                                disabled={retireMutation.isPending}
                                              >
                                                <Archive className="mr-1 size-3.5" />
                                                Retire
                                              </Button>
                                            }
                                            title={`Retire ${tool.toolCode}?`}
                                            description="Retiring sets status to RETIRED and excludes this tool from future allocation while preserving all history."
                                            confirmLabel="Retire tool"
                                            destructive
                                            onConfirm={() => void handleRetire(tool)}
                                          />
                                        )}
                                    </div>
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
