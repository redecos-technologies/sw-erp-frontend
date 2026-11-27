import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { SESSIONS } from "@/data/security";

export const Route = createFileRoute("/_erp/sessions/$sessionId")({
  loader: ({ params }) => { const session = SESSIONS.find((s) => s.id === params.sessionId); if (!session) throw notFound(); return { session }; },
  head: () => ({ meta: [{ title: "Session Details · Single Window ERP" }, { name: "description", content: "Session details." }, { property: "og:title", content: "Session Details · Single Window ERP" }, { property: "og:description", content: "Session details." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: SessionDetail,
  notFoundComponent: () => <div className="py-20 text-center text-sm">Session not found. <Link to="/sessions" className="text-primary underline">Back</Link></div>,
  errorComponent: () => <div className="py-20 text-center text-sm">Could not load this session.</div>,
});

const f = (s: string) => format(parseISO(s), "d MMM yyyy, HH:mm");

function SessionDetail() {
  const { session: s } = Route.useLoaderData();
  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit"><Link to="/sessions"><ArrowLeft className="size-4" />All sessions</Link></Button>
      <PageHeader eyebrow={<span className="font-mono">{s.id}</span>} title={`${s.device} · ${s.browser}`} description={s.current ? "This is your current session." : undefined}
        actions={s.status === "ACTIVE" ? <ConfirmDialog trigger={<Button size="sm" variant="destructive">{s.current ? "Log out" : "Revoke session"}</Button>} title={s.current ? "Log out?" : "Revoke this session?"} description="The session ends immediately." confirmLabel="Confirm" destructive onConfirm={() => toast.success("Done (demo)")} /> : undefined} />
      <Section title="Session"><dl className="px-4">
        <DetailRow label="Status"><StatusBadge status={s.status} /></DetailRow>
        <DetailRow label="Device">{s.device}</DetailRow>
        <DetailRow label="Browser">{s.browser}</DetailRow>
        <DetailRow label="User agent"><span className="font-mono text-xs font-normal">{s.userAgent}</span></DetailRow>
        <DetailRow label="IP address">{s.ip === "—" ? "Not available" : s.ip}</DetailRow>
        <DetailRow label="Approx. location">{s.location}</DetailRow>
        <DetailRow label="Created">{f(s.createdAt)}</DetailRow>
        <DetailRow label="Last activity">{f(s.lastActivity)}</DetailRow>
        <DetailRow label="Expires">{f(s.expiresAt)}</DetailRow>
      </dl></Section>
    </>
  );
}
