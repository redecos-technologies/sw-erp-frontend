import { Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import { Monitor, Smartphone, Tablet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { StatusBadge } from "@/components/common/status-badge";
import { SESSIONS } from "@/data/security";

const icon = (d: string) => (/phone|android/i.test(d) ? Smartphone : /ipad|tablet/i.test(d) ? Tablet : Monitor);

export function SessionList() {
  return (
    <ul className="divide-y">
      {SESSIONS.map((s) => {
        const Icon = icon(s.device);
        return (
          <li key={s.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 px-4 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
            <span className="grid size-9 place-items-center rounded-md bg-muted text-muted-foreground"><Icon className="size-4" /></span>
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                <Link to="/sessions/$sessionId" params={{ sessionId: s.id }} className="hover:text-primary hover:underline">{s.device} · {s.browser}</Link>
                {s.current && <span className="rounded bg-teal px-1.5 py-0.5 text-[10px] font-bold uppercase text-teal-foreground">This session</span>}
                <StatusBadge status={s.status} />
              </p>
              <p className="truncate text-xs text-muted-foreground">IP {s.ip} · {s.location} · Last activity {format(parseISO(s.lastActivity), "d MMM, HH:mm")} · Expires {format(parseISO(s.expiresAt), "d MMM, HH:mm")}</p>
            </div>
            <div className="col-span-2 flex justify-end sm:col-span-1">
              {s.status === "ACTIVE" && (s.current
                ? <ConfirmDialog trigger={<Button size="sm" variant="outline" className="h-7 text-xs">Log out</Button>} title="Log out of this session?" description="You will be returned to the sign-in screen." confirmLabel="Log out" onConfirm={() => toast.success("Logged out (demo)")} />
                : <ConfirmDialog trigger={<Button size="sm" variant="outline" className="h-7 text-xs text-destructive">Revoke</Button>} title="Revoke session?" description={`${s.device} (${s.browser}) will be signed out immediately.`} confirmLabel="Revoke session" destructive onConfirm={() => toast.success("Session revoked (demo)")} />)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function LogoutAllButton() {
  return (
    <ConfirmDialog trigger={<Button size="sm" variant="destructive">Log out all sessions</Button>} title="Log out of all sessions?"
      description="Every active session, including this one, will end. You will need to sign in again on each device." confirmLabel="Log out everywhere" destructive
      onConfirm={() => toast.success("All sessions ended (demo)")} />
  );
}
