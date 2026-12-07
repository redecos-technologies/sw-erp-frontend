import { CheckCircle2, FileEdit, Layers } from "lucide-react";

import { Section } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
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
import { formatUomQuantity } from "@/lib/quantity-precision";
import { cn } from "@/lib/utils";
import type { WorkOrderUnitOfMeasure } from "@/types/api";
import type { PlanRevisionSummaryDto } from "@/types/production-plans";

function formatShortDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString();
}

export function PlanRevisionHistory({
  revisions,
  selectedRevisionId,
  activeReleasedRevisionId,
  currentRevisionId,
  unitOfMeasure,
  onSelectRevision,
}: {
  revisions: PlanRevisionSummaryDto[];
  selectedRevisionId: string | null;
  activeReleasedRevisionId: string | null;
  currentRevisionId: string | null;
  unitOfMeasure: WorkOrderUnitOfMeasure;
  onSelectRevision: (revId: string) => void;
}) {
  return (
    <Section
      title="Revision History"
      description="Released and superseded revisions remain immutable audit records alongside any open draft."
    >
      {revisions.length === 0 ? (
        <EmptyState
          title="No revisions recorded"
          description="Revisions created for this production plan will appear here."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Revision</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Planned Qty</TableHead>
              <TableHead>Operations</TableHead>
              <TableHead>Reason / Notes</TableHead>
              <TableHead>Timeline</TableHead>
              <TableHead className="text-right">Inspect</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {revisions.map((rev) => {
              const isSelected = rev.id === selectedRevisionId;
              const isActiveReleased = rev.id === activeReleasedRevisionId;
              const isCurrent = rev.id === currentRevisionId;
              const qtyLabel = formatUomQuantity(rev.plannedQuantity, unitOfMeasure) ?? rev.plannedQuantity;
              const reasonText =
                rev.cancellationReason ?? rev.changeReason ?? rev.quantityIncreaseReason ?? "—";

              return (
                <TableRow
                  key={rev.id}
                  className={cn(isSelected && "bg-primary/5")}
                >
                  <TableCell className="align-top">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-semibold">Rev v{rev.revisionNumber}</span>
                      {isActiveReleased && (
                        <Badge variant="outline" className="gap-1 border-primary/40 text-[10px] text-primary">
                          <CheckCircle2 className="size-2.5" />
                          Active Released
                        </Badge>
                      )}
                      {isCurrent && rev.status === "DRAFT" && (
                        <Badge variant="outline" className="gap-1 border-warning/40 text-[10px] text-warning">
                          <FileEdit className="size-2.5" />
                          Current Draft
                        </Badge>
                      )}
                    </div>
                  </TableCell>

                  <TableCell className="align-top">
                    <StatusBadge status={rev.status} />
                  </TableCell>

                  <TableCell className="tabular align-top text-xs font-medium">
                    {qtyLabel} {unitOfMeasure}
                  </TableCell>

                  <TableCell className="tabular align-top text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Layers className="size-3" />
                      {rev.operationCount} {rev.operationCount === 1 ? "op" : "ops"}
                    </span>
                  </TableCell>

                  <TableCell className="max-w-[260px] align-top text-xs text-muted-foreground">
                    <p className="line-clamp-2">{reasonText}</p>
                  </TableCell>

                  <TableCell className="align-top text-[11px] text-muted-foreground">
                    <div>Created {formatShortDate(rev.createdAt)}</div>
                    {rev.releasedAt && <div>Released {formatShortDate(rev.releasedAt)}</div>}
                    {rev.cancelledAt && <div>Cancelled {formatShortDate(rev.cancelledAt)}</div>}
                  </TableCell>

                  <TableCell className="text-right align-top">
                    <Button
                      type="button"
                      size="sm"
                      variant={isSelected ? "secondary" : "outline"}
                      className="h-7 text-xs"
                      onClick={() => onSelectRevision(rev.id)}
                    >
                      {isSelected
                        ? "Viewing"
                        : rev.status === "DRAFT"
                          ? "Open Draft"
                          : "View"}
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </Section>
  );
}
