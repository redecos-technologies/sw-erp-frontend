import { History } from "lucide-react";

import { Section } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import { compareTimestampsChronologically } from "@/lib/datetime";
import type {
  PlanRevisionSummaryDto,
  ProductionPlanAuditEventDto,
} from "@/types/production-plans";

const EVENT_LABELS: Record<string, string> = {
  PLAN_CREATED: "Plan Created",
  REVISION_CREATED: "Revision Created",
  PLAN_RELEASED: "Revision Released",
  REVISION_SUPERSEDED: "Revision Superseded",
  PLAN_CANCELLED: "Plan / Draft Cancelled",
  BATCH_CREATED: "Batch Created",
  QUANTITY_INCREASED: "Quantity Increased",
};

export function PlanAuditHistorySection({
  auditEvents,
  revisions,
}: {
  auditEvents: ProductionPlanAuditEventDto[];
  revisions: PlanRevisionSummaryDto[];
}) {
  const { formatTimestampWithTimezone } = useDateTimeFormatter();
  const revNumberById = new Map(revisions.map((r) => [r.id, r.revisionNumber]));
  const orderedEvents = [...auditEvents].sort((a, b) =>
    compareTimestampsChronologically(a.createdAt, b.createdAt),
  );

  return (
    <Section
      title={`Audit History (${auditEvents.length})`}
      description="Append-only engineering lifecycle events recorded by the backend."
      actions={<History className="size-4 text-muted-foreground" />}
    >
      {auditEvents.length === 0 ? (
        <EmptyState
          title="No audit events recorded"
          description="Lifecycle events such as plan creation, revision release, and supersession appear here."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Event</TableHead>
              <TableHead>Revision</TableHead>
              <TableHead>Transition</TableHead>
              <TableHead>Remarks</TableHead>
              <TableHead>Actor ID</TableHead>
              <TableHead>Recorded At</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orderedEvents.map((ev) => {
              const revNum =
                (ev.planRevisionId ? revNumberById.get(ev.planRevisionId) : undefined) ??
                (typeof ev.metadata?.["revisionNumber"] === "number"
                  ? (ev.metadata["revisionNumber"] as number)
                  : undefined);

              return (
                <TableRow key={ev.id}>
                  <TableCell className="align-top">
                    <Badge variant="outline" className="text-[11px] font-medium">
                      {EVENT_LABELS[ev.eventType] ?? ev.eventType}
                    </Badge>
                  </TableCell>

                  <TableCell className="align-top font-mono text-xs">
                    {revNum !== undefined ? `Rev v${revNum}` : "Plan"}
                  </TableCell>

                  <TableCell className="align-top text-xs">
                    <div className="flex flex-wrap items-center gap-1">
                      {ev.previousStatus ? (
                        <span className="text-muted-foreground">{ev.previousStatus} →</span>
                      ) : null}
                      {ev.newStatus ? <StatusBadge status={ev.newStatus} /> : "—"}
                    </div>
                  </TableCell>

                  <TableCell className="max-w-[280px] align-top text-xs text-muted-foreground">
                    {ev.remarks ?? "—"}
                  </TableCell>

                  <TableCell className="align-top font-mono text-[11px] text-muted-foreground">
                    {ev.actorUserId ?? "System"}
                  </TableCell>

                  <TableCell className="tabular align-top text-[11px] text-muted-foreground">
                    {formatTimestampWithTimezone(ev.createdAt)}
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
