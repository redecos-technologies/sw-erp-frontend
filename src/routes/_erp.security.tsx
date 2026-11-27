import { createFileRoute, Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { Fingerprint, KeyRound, MonitorSmartphone, ShieldCheck, LifeBuoy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { KpiCard, KpiGrid } from "@/components/common/kpi-card";
import { PageHeader, Section } from "@/components/common/page-header";
import { ChangePasswordForm } from "@/components/security/change-password-form";
import { LogoutAllButton, SessionList } from "@/components/security/session-list";
import { AUDIT, SESSIONS } from "@/data/security";
import { useErp } from "@/context/erp-context";

export const Route = createFileRoute("/_erp/security")({
  head: () => ({ meta: [{ title: "Security · Single Window ERP" }, { name: "description", content: "Security overview, password and sessions." }, { property: "og:title", content: "Security · Single Window ERP" }, { property: "og:description", content: "Security overview, password and sessions." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: SecurityPage,
});

function SecurityPage() {
  const { role } = useErp();
  return (
    <>
      <PageHeader title="Security overview" description="Your sign-in methods, password and sessions." actions={<LogoutAllButton />} />
      <KpiGrid cols={4}>
        <KpiCard label="Passkey / security key" value="Enrolled" icon={Fingerprint} tone="success" hint="Touch ID · approved" />
        <KpiCard label="Password last changed" value="42 days" icon={KeyRound} hint="rotate every 90 days" />
        <KpiCard label="Active sessions" value={SESSIONS.filter((s) => s.status === "ACTIVE").length} icon={MonitorSmartphone} tone="teal" />
        <KpiCard label="Account status" value="Protected" icon={ShieldCheck} tone="success" />
      </KpiGrid>
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Change password"><ChangePasswordForm /></Section>
        <Section title="Recent security events">
          <ul className="divide-y">{AUDIT.map((a) => <li key={a.at} className="px-4 py-2.5 text-xs"><p className="font-medium">{a.event}</p><p className="text-muted-foreground">{a.actor} · {format(parseISO(a.at), "d MMM, HH:mm")}</p></li>)}</ul>
        </Section>
      </div>
      <Section title="Sessions" actions={<Button asChild size="sm" variant="outline" className="h-7 text-xs"><Link to="/sessions">Manage</Link></Button>}><SessionList /></Section>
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
