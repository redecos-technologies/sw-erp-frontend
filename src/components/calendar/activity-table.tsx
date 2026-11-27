import { Eye } from "lucide-react";
import type { Activity } from "@/types/erp";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { PriorityBadge, StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/states";

export const fmtDur = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60 ? `${m % 60}m` : ""}`.trim() : `${m}m`);

export function ActivityTable({ rows, onOpen, empty = "No activities" }: { rows: Activity[]; onOpen: (a: Activity) => void; empty?: string }) {
  if (rows.length === 0) return <EmptyState title={empty} description="Nothing matches this view for the selected date." />;
  return (
    <div className="overflow-x-auto">
      <Table className="text-xs">
        <TableHeader>
          <TableRow className="bg-muted/50 hover:bg-muted/50">
            {["Time", "Activity", "Work order", "Part", "Batch", "Machine", "Assigned", "Priority", "Duration", "Status", ""].map((h) => (
              <TableHead key={h} className="h-8 whitespace-nowrap px-3 text-[11px] font-semibold uppercase tracking-wide">{h}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((a) => (
            <TableRow key={a.id} className="cursor-pointer" onClick={() => onOpen(a)}>
              <TableCell className="tabular px-3 py-2 font-medium">{a.time}</TableCell>
              <TableCell className="max-w-[240px] truncate px-3 py-2 font-medium">{a.title}</TableCell>
              <TableCell className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-primary">{a.workOrder}</TableCell>
              <TableCell className="whitespace-nowrap px-3 py-2 font-mono text-[11px]">{a.part}</TableCell>
              <TableCell className="whitespace-nowrap px-3 py-2 font-mono text-[11px]">{a.batch}</TableCell>
              <TableCell className="whitespace-nowrap px-3 py-2 font-mono text-[11px]">{a.machine}</TableCell>
              <TableCell className="whitespace-nowrap px-3 py-2">{a.employee}</TableCell>
              <TableCell className="px-3 py-2"><PriorityBadge priority={a.priority} /></TableCell>
              <TableCell className="tabular whitespace-nowrap px-3 py-2">{fmtDur(a.durationMin)}</TableCell>
              <TableCell className="px-3 py-2"><StatusBadge status={a.status} /></TableCell>
              <TableCell className="px-2 py-1 text-right">
                <Button variant="ghost" size="icon" className="size-7" aria-label={`Open ${a.title}`} onClick={(e) => { e.stopPropagation(); onOpen(a); }}><Eye className="size-3.5" /></Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
