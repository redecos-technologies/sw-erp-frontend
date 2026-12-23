import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { ErrorState, LoadingState } from "@/components/common/states";
import { useErp } from "@/context/erp-context";
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import { useRevokeSessionMutation, useSessionsQuery } from "@/hooks/use-erp-queries";

export const Route = createFileRoute("/_erp/sessions/$sessionId")({
  head: () => ({ meta: [{ title: "Session Details · Single Window ERP" }, { name: "description", content: "Session details." }, { property: "og:title", content: "Session Details · Single Window ERP" }, { property: "og:description", content: "Session details." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: SessionDetail,
  notFoundComponent: () => <div className="py-20 text-center text-sm">Session not found. <Link to="/sessions" className="text-primary underline">Back</Link></div>,
  errorComponent: () => <div className="py-20 text-center text-sm">Could not load this session.</div>,
});

function SessionDetail() {
  const { sessionId } = Route.useParams();
  const navigate = useNavigate();
  const { isAuthenticated, logout } = useErp();
  const { formatDateTime: f } = useDateTimeFormatter();
  const { data: sessions = [], isLoading, isError, error, refetch } = useSessionsQuery();
  const revokeMutation = useRevokeSessionMutation();

  if (isAuthenticated && isLoading) return <LoadingState rows={5} />;
  if (isAuthenticated && isError) {
    return <ErrorState title="Could not load session" description={error?.message} onRetry={() => void refetch()} />;
  }

  const s = sessions.find((item) => item.id === sessionId);
  if (!s) {
    return (
      <div className="py-20 text-center text-sm">
        Session not found. <Link to="/sessions" className="text-primary underline">Back to sessions</Link>
      </div>
    );
  }

  const handleAction = async () => {
    if (!isAuthenticated) {
      toast.success("Done (demo)");
      return;
    }
    try {
      if (s.current) {
        await logout();
        toast.success("Logged out successfully");
        await navigate({ to: "/login" });
      } else {
        const res = await revokeMutation.mutateAsync(s.id);
        toast.success("Session revoked successfully");
        await navigate({ to: res.isCurrentSession ? "/login" : "/sessions" });
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not revoke session.");
    }
  };

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit"><Link to="/sessions"><ArrowLeft className="size-4" />All sessions</Link></Button>
      <PageHeader
        eyebrow={<span className="font-mono">{s.id}</span>}
        title={`${s.device}${s.browser ? ` · ${s.browser}` : ""}`}
        description={s.current ? "This is your current session." : undefined}
        actions={
          s.status === "ACTIVE" ? (
            <ConfirmDialog
              trigger={<Button size="sm" variant="destructive">{s.current ? "Log out" : "Revoke session"}</Button>}
              title={s.current ? "Log out?" : "Revoke this session?"}
              description="The session ends immediately."
              confirmLabel="Confirm"
              destructive
              onConfirm={() => void handleAction()}
            />
          ) : undefined
        }
      />
      <Section title="Session">
        <dl className="px-4">
          <DetailRow label="Status"><StatusBadge status={s.status} /></DetailRow>
          <DetailRow label="Device">{s.device}</DetailRow>
          {s.authenticatorType && <DetailRow label="Authenticator">{s.authenticatorType}</DetailRow>}
          {s.browser && <DetailRow label="Browser">{s.browser}</DetailRow>}
          <DetailRow label="User agent"><span className="font-mono text-xs font-normal">{s.userAgent}</span></DetailRow>
          <DetailRow label="IP address">{s.ip === "—" ? "Not available" : s.ip}</DetailRow>
          {s.location && <DetailRow label="Approx. location">{s.location}</DetailRow>}
          <DetailRow label="Created">{f(s.createdAt)}</DetailRow>
          <DetailRow label="Last activity">{f(s.lastActivity)}</DetailRow>
          <DetailRow label="Expires">{f(s.expiresAt)}</DetailRow>
        </dl>
      </Section>
    </>
  );
}
