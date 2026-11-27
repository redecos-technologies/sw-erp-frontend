import { useState } from "react";
import { toast } from "sonner";
import { Play, Pause, RotateCw, CheckCheck, Send, AlertOctagon, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Section } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";

type OpState = "READY" | "RUNNING" | "PAUSED" | "COMPLETED" | "SUBMITTED";
const TARGET = 160;

/** Touchscreen-friendly execution preview. Operators record completed quantity only. */
export function OperationConsole() {
  const [state, setState] = useState<OpState>("RUNNING");
  const [done, setDone] = useState(104);
  const [entry, setEntry] = useState(0);
  const tone = { READY: "scheduled", RUNNING: "in_progress", PAUSED: "pending_approval", COMPLETED: "completed", SUBMITTED: "completed" }[state];
  const act = (s: OpState, msg: string) => { setState(s); toast.success(msg, { description: "Demo only — not saved." }); };
  const big = "h-14 text-sm font-bold tracking-wide";

  return (
    <Section title="Current operation · execution terminal" description="OP-20 Rough milling · WO-2026-001 · PART-001 · BATCH-001" actions={<StatusBadge status={tone} />}>
      <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[["Machine", "CNC-01 · Haas VF-2"], ["Tools", "TOOL-001, TOOL-006"], ["Estimated", "3h 00m"], ["Actual", "2h 05m"]].map(([l, v]) => (
              <div key={l} className="rounded-md border bg-muted/40 p-3"><p className="text-[11px] text-muted-foreground">{l}</p><p className="mt-0.5 text-sm font-semibold">{v}</p></div>
            ))}
          </div>
          <div>
            <div className="flex justify-between text-sm"><span className="font-medium">Completed {done} / {TARGET}</span><span className="text-muted-foreground">Remaining {TARGET - done}</span></div>
            <Progress value={(done / TARGET) * 100} className="mt-2 h-3" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Button className={big} disabled={state !== "READY"} onClick={() => act("RUNNING", "Operation started")}><Play />START</Button>
            <Button className={big} variant="outline" disabled={state !== "RUNNING"} onClick={() => act("PAUSED", "Operation paused")}><Pause />PAUSE</Button>
            <Button className={big} variant="outline" disabled={state !== "PAUSED"} onClick={() => act("RUNNING", "Operation resumed")}><RotateCw />RESUME</Button>
            <Button className={`${big} bg-success text-success-foreground hover:bg-success/90`} disabled={state !== "RUNNING" && state !== "PAUSED"} onClick={() => act("COMPLETED", "Operation completed")}><CheckCheck />COMPLETE</Button>
            <Button className={`${big} bg-teal text-teal-foreground hover:bg-teal/90`} disabled={state !== "COMPLETED"} onClick={() => act("SUBMITTED", "Submitted to QC")}><Send />SUBMIT TO QC</Button>
            <Button className={big} variant="destructive" onClick={() => toast.warning("Issue reported to supervisor", { description: "Demo only." })}><AlertOctagon />REPORT ISSUE</Button>
          </div>
        </div>
        <div className="rounded-md border p-4">
          <p className="text-sm font-semibold">Record completed quantity</p>
          <p className="text-xs text-muted-foreground">Enter good pieces finished since last entry.</p>
          <div className="mt-4 flex items-center justify-between gap-2">
            <Button variant="outline" size="icon" className="size-14" aria-label="Decrease" onClick={() => setEntry((e) => Math.max(0, e - 1))}><Minus /></Button>
            <span className="tabular text-4xl font-semibold" aria-live="polite">{entry}</span>
            <Button variant="outline" size="icon" className="size-14" aria-label="Increase" onClick={() => setEntry((e) => Math.min(TARGET - done, e + 1))}><Plus /></Button>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">{[5, 10, 20].map((n) => <Button key={n} variant="secondary" className="h-11" onClick={() => setEntry((e) => Math.min(TARGET - done, e + n))}>+{n}</Button>)}</div>
          <Button className="mt-3 h-12 w-full font-semibold" disabled={entry === 0} onClick={() => { setDone((d) => d + entry); toast.success(`${entry} pieces recorded`); setEntry(0); }}>Record quantity</Button>
        </div>
      </div>
    </Section>
  );
}
