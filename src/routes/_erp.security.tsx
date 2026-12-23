import { createFileRoute, Link } from "@tanstack/react-router";
import { Fingerprint, KeyRound, MonitorSmartphone, ShieldCheck, LifeBuoy, PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { KpiCard, KpiGrid } from "@/components/common/kpi-card";
import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { ChangePasswordForm } from "@/components/security/change-password-form";
import { LogoutAllButton, SessionList } from "@/components/security/session-list";
import { AUDIT } from "@/data/security";
import { useErp } from "@/context/erp-context";
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import { useSessionsQuery } from "@/hooks/use-erp-queries";

export const Route = createFileRoute("/_erp/security")({
  head: () => ({ meta: [{ title: "Security · Single Window ERP" }, { name: "description", content: "Security overview, password and sessions." }, { property: "og:title", content: "Security · Single Window ERP" }, { property: "og:description", content: "Security overview, password and sessions." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: SecurityPage,
});

function SecurityPage() {
  const { role, isAuthenticated, authUser } = useErp();
  const { formatDateTime } = useDateTimeFormatter();
  const { data: sessions = [] } = useSessionsQuery();
  const activeCount = sessions.filter((s) => s.status === "ACTIVE").length;
  const currentSession = sessions.find((s) => s.current);

  return (
    <>
      <PageHeader
        title="Security overview"
        description="Your sign-in methods, password and sessions."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline">
              <Link to="/auth/$screen" params={{ screen: "device-enroll" }}>
                <PlusCircle className="size-4" />Enroll new device
              </Link>
            </Button>
            <LogoutAllButton />
          </div>
        }
      />
      <KpiGrid cols={4}>
        <KpiCard
          label="Passkey / security key"
          value="Enrolled"
          icon={Fingerprint}
          tone="success"
          hint={currentSession ? `${currentSession.device} · ${currentSession.deviceStatus ?? "APPROVED"}` : "WebAuthn verified"}
        />
        <KpiCard label="Password policy" value="Argon2id" icon={KeyRound} hint="8–128 chars · revokes sessions" />
        <KpiCard label="Active sessions" value={activeCount} icon={MonitorSmartphone} tone="teal" />
        <KpiCard label="Account status" value="Protected" icon={ShieldCheck} tone="success" />
      </KpiGrid>
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Change password"><ChangePasswordForm /></Section>
        {isAuthenticated && authUser ? (
          <Section title="Current security context">
            <dl className="px-4">
              <DetailRow label="User ID"><span className="font-mono text-xs">{authUser.id}</span></DetailRow>
              <DetailRow label="Device ID"><span className="font-mono text-xs">{authUser.deviceId}</span></DetailRow>
              <DetailRow label="Session ID"><span className="font-mono text-xs">{authUser.sessionId}</span></DetailRow>
              <DetailRow label="Token scope"><span className="font-mono text-xs">15m JWT + rotating refresh cookie</span></DetailRow>
            </dl>
          </Section>
        ) : (
          <Section title="Recent security events">
            <ul className="divide-y">
              {AUDIT.map((a) => (
                <li key={a.at} className="px-4 py-2.5 text-xs">
                  <p className="font-medium">{a.event}</p>
                  <p className="text-muted-foreground">{a.actor} · {formatDateTime(a.at)}</p>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>
      <Section
        title="Sessions"
        actions={<Button asChild size="sm" variant="outline" className="h-7 text-xs"><Link to="/sessions">Manage</Link></Button>}
      >
        <SessionList />
      </Section>
      {role === "owner" && (
        <Section title="Account recovery" description="Future backend features — preview only">
          <div className="flex flex-wrap gap-2 p-4">
            <Button asChild size="sm" variant="outline"><Link to="/auth/$screen" params={{ screen: "recovery-codes" }}><LifeBuoy className="size-4" />Recovery codes</Link></Button>
            <Button asChild size="sm" variant="outline"><Link to="/auth/$screen" params={{ screen: "owner-recovery" }}>Owner device recovery</Link></Button>
          </div>
        </Section>
      )}
    </>
  );
}
