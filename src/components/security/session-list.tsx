import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Monitor, Smartphone, Tablet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { useErp } from "@/context/erp-context";
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import { useRevokeSessionMutation, useSessionsQuery } from "@/hooks/use-erp-queries";

const icon = (d: string) => (/phone|android/i.test(d) ? Smartphone : /ipad|tablet/i.test(d) ? Tablet : Monitor);

export function SessionList() {
  const navigate = useNavigate();
  const { isAuthenticated, logout } = useErp();
  const { formatDateTime } = useDateTimeFormatter();
  const { data: sessions = [], isLoading, isError, error, refetch } = useSessionsQuery();
  const revokeMutation = useRevokeSessionMutation();

  if (isAuthenticated && isLoading) {
    return <LoadingState rows={3} />;
  }

  if (isAuthenticated && isError) {
    return <ErrorState title="Could not load sessions" description={error?.message} onRetry={() => void refetch()} />;
  }

  if (sessions.length === 0) {
    return <EmptyState title="No active sessions" />;
  }

  const handleCurrentLogout = async () => {
    if (!isAuthenticated) {
      toast.success("Logged out (demo)");
      return;
    }
    await logout();
    toast.success("Logged out successfully");
    await navigate({ to: "/login" });
  };

  const handleRevoke = async (sessionId: string) => {
    if (!isAuthenticated) {
      toast.success("Session revoked (demo)");
      return;
    }
    try {
      const res = await revokeMutation.mutateAsync(sessionId);
      toast.success("Session revoked successfully");
      if (res.isCurrentSession) {
        await navigate({ to: "/login" });
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not revoke session.");
    }
  };

  return (
    <ul className="divide-y">
      {sessions.map((s) => {
        const Icon = icon(s.device);
        return (
          <li key={s.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 px-4 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
            <span className="grid size-9 place-items-center rounded-md bg-muted text-muted-foreground"><Icon className="size-4" /></span>
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                <Link to="/sessions/$sessionId" params={{ sessionId: s.id }} className="hover:text-primary hover:underline">
                  {s.device}{s.browser ? ` · ${s.browser}` : ""}
                </Link>
                {s.current && (
                  <span className="rounded bg-teal px-1.5 py-0.5 text-[10px] font-bold uppercase text-teal-foreground">
                    This session
                  </span>
                )}
                <StatusBadge status={s.status} />
              </p>
              <p className="truncate text-xs text-muted-foreground">
                IP {s.ip}
                {s.location ? ` · ${s.location}` : ""}
                {" · "}Last activity {formatDateTime(s.lastActivity)}
                {" · "}Expires {formatDateTime(s.expiresAt)}
              </p>
            </div>
            <div className="col-span-2 flex justify-end sm:col-span-1">
              {s.status === "ACTIVE" &&
                (s.current ? (
                  <ConfirmDialog
                    trigger={<Button size="sm" variant="outline" className="h-7 text-xs">Log out</Button>}
                    title="Log out of this session?"
                    description="You will be returned to the sign-in screen."
                    confirmLabel="Log out"
                    onConfirm={() => void handleCurrentLogout()}
                  />
                ) : (
                  <ConfirmDialog
                    trigger={<Button size="sm" variant="outline" className="h-7 text-xs text-destructive">Revoke</Button>}
                    title="Revoke session?"
                    description={`${s.device}${s.browser ? ` (${s.browser})` : ""} will be signed out immediately.`}
                    confirmLabel="Revoke session"
                    destructive
                    onConfirm={() => void handleRevoke(s.id)}
                  />
                ))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function LogoutAllButton() {
  const navigate = useNavigate();
  const { isAuthenticated, logoutAll } = useErp();

  const handleLogoutAll = async () => {
    if (!isAuthenticated) {
      toast.success("All sessions ended (demo)");
      return;
    }
    try {
      await logoutAll();
      toast.success("All active sessions revoked");
      await navigate({ to: "/login" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not revoke all sessions.");
    }
  };

  return (
    <ConfirmDialog
      trigger={<Button size="sm" variant="destructive">Log out all sessions</Button>}
      title="Log out of all sessions?"
      description="Every active session, including this one, will end. You will need to sign in again on each device."
      confirmLabel="Log out everywhere"
      destructive
      onConfirm={() => void handleLogoutAll()}
    />
  );
}
