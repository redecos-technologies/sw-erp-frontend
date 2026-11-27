import { AlertTriangle, Inbox, Loader2, ShieldX } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <span className="grid size-10 place-items-center rounded-full bg-muted text-muted-foreground"><Inbox className="size-5" /></span>
      <p className="mt-3 text-sm font-medium">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", description, onRetry }: { title?: string | undefined; description?: string | undefined; onRetry?: (() => void) | undefined }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <span className="grid size-10 place-items-center rounded-full bg-destructive/10 text-destructive"><AlertTriangle className="size-5" /></span>
      <p className="mt-3 text-sm font-medium">{title}</p>
      {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
      {onRetry && <Button size="sm" variant="outline" className="mt-4" onClick={onRetry}>Retry</Button>}
    </div>
  );
}

export function LoadingState({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2 p-4" aria-busy>
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-8 w-full" />)}
    </div>
  );
}

export function Spinner() { return <Loader2 className="size-4 animate-spin" />; }

export function Unauthorized({ message = "Your role does not have access to this area." }: { message?: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-20 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive"><ShieldX className="size-6" /></span>
      <h1 className="mt-4 text-lg font-semibold">Unauthorized access</h1>
      <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      <Button asChild size="sm" className="mt-5"><Link to="/dashboard">Back to dashboard</Link></Button>
    </div>
  );
}

export function DemoNotice({ children }: { children: ReactNode }) {
  return <div className="rounded-md border border-dashed border-warning/50 bg-warning/5 px-3 py-2 text-xs text-warning">{children}</div>;
}
