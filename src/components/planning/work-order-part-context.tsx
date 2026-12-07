import { Calendar, ShieldAlert } from "lucide-react";

import { DetailRow, Section } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { formatUomQuantity } from "@/lib/quantity-precision";
import { cn } from "@/lib/utils";
import type { PlanningPartSummaryDto } from "@/types/production-plans";

export function WorkOrderPartContextSection({
  part,
  committedBatchQuantity,
  isOverdue,
}: {
  part: PlanningPartSummaryDto;
  committedBatchQuantity?: string | null | undefined;
  isOverdue?: boolean | undefined;
}) {
  const requiredFormatted =
    formatUomQuantity(part.requiredQuantity, part.unitOfMeasure) ?? part.requiredQuantity;
  const committedFormatted = committedBatchQuantity
    ? formatUomQuantity(committedBatchQuantity, part.unitOfMeasure)
    : null;

  return (
    <Section
      title="Work Order Part Specification"
      description="Customer-redacted engineering reference (customer identity and commercial PO details are hidden)"
      actions={
        <div className="flex items-center gap-1.5">
          <StatusBadge status={part.priority} />
          {isOverdue && <StatusBadge status="OVERDUE" />}
        </div>
      }
    >
      <div className="grid gap-0 md:grid-cols-2 md:divide-x">
        <dl className="px-4 py-2">
          <DetailRow label="Work Order #">
            <span className="font-mono">{part.workOrderNumber}</span>
            {part.workOrderTitle ? (
              <span className="ml-2 font-normal text-muted-foreground">
                · {part.workOrderTitle}
              </span>
            ) : null}
          </DetailRow>
          <DetailRow label="Position #">
            <span className="tabular font-mono">Pos #{part.positionNumber}</span>
          </DetailRow>
          <DetailRow label="Part Number">
            <span className="font-mono">{part.partNumber}</span>
          </DetailRow>
          <DetailRow label="Part Name">{part.partName ?? "—"}</DetailRow>
          <DetailRow label="Drawing & Rev">
            {part.drawingNumber ? (
              <span className="font-mono">
                {part.drawingNumber}
                {part.drawingRevision ? ` (Rev ${part.drawingRevision})` : ""}
              </span>
            ) : (
              "—"
            )}
          </DetailRow>
        </dl>

        <dl className="border-t px-4 py-2 md:border-t-0">
          <DetailRow label="Material">{part.material}</DetailRow>
          <DetailRow label="Required Qty">
            <span className="tabular font-semibold">
              {requiredFormatted} {part.unitOfMeasure}
            </span>
            {committedFormatted !== null && (
              <span className="tabular ml-2 text-xs font-normal text-muted-foreground">
                (Committed batches: {committedFormatted} {part.unitOfMeasure})
              </span>
            )}
          </DetailRow>
          <DetailRow label="Unit of Measure">
            <span className="font-mono">{part.unitOfMeasure}</span>
          </DetailRow>
          <DetailRow label="Due Date">
            <span className={cn("tabular inline-flex items-center gap-1.5", isOverdue && "text-destructive")}>
              <Calendar className="size-3.5 shrink-0" />
              {part.dueDate}
            </span>
          </DetailRow>
          <DetailRow label="Technical Notes">
            <span className="whitespace-pre-wrap font-normal text-muted-foreground">
              {part.technicalNotes ?? "No technical notes recorded on this work order part."}
            </span>
          </DetailRow>
        </dl>
      </div>

      <div className="flex items-center gap-2 border-t bg-muted/20 px-4 py-2 text-[11px] text-muted-foreground">
        <ShieldAlert className="size-3.5 shrink-0" />
        <span>
          Raw stock dimensions belong to the Production Plan revision and remain distinct from
          finished-part blueprint specifications above.
        </span>
      </div>
    </Section>
  );
}
