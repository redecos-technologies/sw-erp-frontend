import { cn } from "@/lib/utils";

type Tone = "success" | "warning" | "danger" | "info" | "teal" | "neutral";
const TONES: Record<Tone, string> = {
  success: "bg-success/10 text-success ring-success/25",
  warning: "bg-warning/10 text-warning ring-warning/25",
  danger: "bg-destructive/10 text-destructive ring-destructive/25",
  info: "bg-primary/10 text-primary ring-primary/25",
  teal: "bg-teal/10 text-teal ring-teal/25",
  neutral: "bg-muted text-muted-foreground ring-border",
};

const MAP: Record<string, { tone: Tone; label?: string }> = {
  completed: { tone: "success", label: "Completed" }, in_progress: { tone: "info", label: "In progress" },
  scheduled: { tone: "neutral", label: "Scheduled" }, delayed: { tone: "danger", label: "Delayed" },
  pending_approval: { tone: "warning", label: "Pending approval" },
  ACTIVE: { tone: "success" }, INACTIVE: { tone: "neutral" }, LOCKED: { tone: "danger" }, EXPIRED: { tone: "neutral" },
  APPROVED: { tone: "success" }, PENDING: { tone: "warning" }, REJECTED: { tone: "danger" }, REVOKED: { tone: "neutral" },
  ACCEPTED: { tone: "success" }, REWORK: { tone: "warning" }, PAID: { tone: "success" }, DRAFT: { tone: "neutral" },
  PENDING_APPROVAL: { tone: "warning", label: "PENDING APPROVAL" }, OVERDUE: { tone: "danger" },
  RUNNING: { tone: "success" }, IDLE: { tone: "neutral" }, SETUP: { tone: "teal" }, MAINTENANCE: { tone: "warning" },
  AWAITING_PLANNING: { tone: "warning", label: "AWAITING PLANNING" }, PLANNED: { tone: "teal" },
  IN_PRODUCTION: { tone: "info", label: "IN PRODUCTION" }, QC: { tone: "teal", label: "IN QC" }, DELAYED: { tone: "danger" }, COMPLETED: { tone: "success" },
  UNDER_MAINTENANCE: { tone: "warning", label: "UNDER MAINTENANCE" },
  BREAKDOWN: { tone: "danger", label: "BREAKDOWN" },
  DECOMMISSIONED: { tone: "neutral", label: "DECOMMISSIONED" },
  OPEN: { tone: "warning" },
  IN_PROGRESS: { tone: "info", label: "IN PROGRESS" },
  CANCELLED: { tone: "neutral" },
  AVAILABLE: { tone: "success" },
  IN_USE: { tone: "info", label: "IN USE" },
  UNDER_RESHARPENING: { tone: "warning", label: "RESHARPENING" },
  DAMAGED: { tone: "danger" },
  RETIRED: { tone: "neutral" },
  LOST: { tone: "danger" },
  NEW: { tone: "success" },
  USED: { tone: "info" },
  RESHARPENED: { tone: "teal" },
  REFURBISHED: { tone: "teal" },
  HEALTHY: { tone: "success" },
  LOW: { tone: "warning", label: "LOW LIFE" },
  EXHAUSTED: { tone: "danger" },
  NOT_TRACKED: { tone: "neutral", label: "NOT TRACKED" },
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const m = MAP[status] ?? { tone: "neutral" as Tone };
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset", TONES[m.tone], className)}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {m.label ?? status}
    </span>
  );
}

const PRI: Record<string, Tone> = { critical: "danger", high: "warning", medium: "info", low: "neutral" };
export function PriorityBadge({ priority }: { priority: string }) {
  return (
    <span className={cn("inline-flex rounded px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ring-1 ring-inset", TONES[PRI[priority] ?? "neutral"])}>
      {priority}
    </span>
  );
}

export function ToneDot({ tone }: { tone: Tone }) {
  return <span className={cn("inline-block size-2 rounded-full", TONES[tone].split(" ")[1]?.replace("text-", "bg-"))} />;
}
