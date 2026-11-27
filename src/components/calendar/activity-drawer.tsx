import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import type { Activity } from "@/types/erp";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { DetailRow } from "@/components/common/page-header";
import { PriorityBadge, StatusBadge } from "@/components/common/status-badge";
import { WORK_ORDERS, MACHINES } from "@/data/master";
import { useErp } from "@/context/erp-context";
import { COMMERCIAL_ROLES } from "@/config/roles";
import { fmtDur } from "./activity-table";

export function ActivityDrawer({ activity, onClose }: { activity: Activity | null; onClose: () => void }) {
  const { role } = useErp();
  const wo = WORK_ORDERS.find((w) => w.id === activity?.workOrder);
  const machine = MACHINES.find((m) => m.id === activity?.machine);
  const showCustomer = COMMERCIAL_ROLES.includes(role) || role === "qc";

  return (
    <Sheet open={!!activity} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        {activity && (
          <>
            <SheetHeader className="border-b pb-4">
              <p className="font-mono text-[11px] text-muted-foreground">{activity.id}</p>
              <SheetTitle className="text-base">{activity.title}</SheetTitle>
              <SheetDescription asChild>
                <div className="flex flex-wrap items-center gap-2"><StatusBadge status={activity.status} /><PriorityBadge priority={activity.priority} />
                  <span className="text-xs">{format(parseISO(activity.date), "EEE, d MMM yyyy")} · {activity.time} · {fmtDur(activity.durationMin)}</span>
                </div>
              </SheetDescription>
            </SheetHeader>
            <Tabs defaultValue="overview" className="px-4">
              <TabsList className="h-8"><TabsTrigger value="overview" className="text-xs">Overview</TabsTrigger><TabsTrigger value="instructions" className="text-xs">Instructions</TabsTrigger><TabsTrigger value="history" className="text-xs">History</TabsTrigger></TabsList>
              <TabsContent value="overview">
                <dl>
                  <DetailRow label="Work order"><span className="font-mono">{activity.workOrder}</span>{wo && <span className="block text-xs font-normal text-muted-foreground">{wo.title}</span>}</DetailRow>
                  {wo && showCustomer && <DetailRow label="Customer">{wo.customer}</DetailRow>}
                  {wo && <DetailRow label="WO progress">{wo.progress}% · <StatusBadge status={wo.status} /></DetailRow>}
                  <DetailRow label="Part"><span className="font-mono">{activity.part}</span></DetailRow>
                  <DetailRow label="Batch"><span className="font-mono">{activity.batch}</span></DetailRow>
                  <DetailRow label="Machine"><span className="font-mono">{activity.machine}</span>{machine && <span className="block text-xs font-normal text-muted-foreground">{machine.name} · {machine.type}</span>}</DetailRow>
                  <DetailRow label="Assigned to">{activity.employee}</DetailRow>
                  <DetailRow label="Schedule">{activity.time} for {fmtDur(activity.durationMin)}</DetailRow>
                </dl>
              </TabsContent>
              <TabsContent value="instructions"><p className="rounded-md border bg-muted/40 p-3 text-sm leading-relaxed">{activity.instructions}</p></TabsContent>
              <TabsContent value="history">
                <ol className="space-y-3 border-l pl-4">
                  {activity.history.map((h, i) => (
                    <li key={i} className="relative text-sm"><span className="absolute -left-[21px] top-1.5 size-2 rounded-full bg-primary" />
                      <p className="font-medium">{h.note}</p><p className="text-xs text-muted-foreground">{h.by} · {h.at}</p></li>
                  ))}
                </ol>
              </TabsContent>
            </Tabs>
            <div className="mt-auto flex gap-2 border-t p-4">
              <Button size="sm" variant="outline" className="flex-1" onClick={onClose}>Close</Button>
              {role !== "owner" && <Button size="sm" className="flex-1" onClick={() => toast.success("Acknowledged", { description: `${activity.id} marked as reviewed (demo).` })}>Acknowledge</Button>}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
