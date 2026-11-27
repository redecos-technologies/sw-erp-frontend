import { createFileRoute } from "@tanstack/react-router";
import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { ChangePasswordForm } from "@/components/security/change-password-form";
import { useErp } from "@/context/erp-context";
import { useCompanyQuery } from "@/hooks/use-erp-queries";
import { roleLabel } from "@/config/roles";
import { USERS } from "@/data/security";
import { COMPANY } from "@/data/company";

export const Route = createFileRoute("/_erp/profile")({
  head: () => ({ meta: [{ title: "My Profile · Single Window ERP" }, { name: "description", content: "Your account profile." }, { property: "og:title", content: "My Profile · Single Window ERP" }, { property: "og:description", content: "Your account profile." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Profile,
});

function Profile() {
  const { role, timezone, isAuthenticated, authUser } = useErp();
  const { data: company } = useCompanyQuery();

  if (isAuthenticated && authUser) {
    return (
      <>
        <PageHeader title="My profile" description={`${roleLabel(role)} · ${company?.name ?? "Company Workspace"}`} />
        <div className="grid gap-4 lg:grid-cols-2">
          <Section title="Account">
            <dl className="px-4">
              <DetailRow label="Full name">{authUser.fullName}</DetailRow>
              <DetailRow label="Email">
                {authUser.email ? <span className="font-mono">{authUser.email}</span> : <span className="text-muted-foreground">Employee username sign-in</span>}
              </DetailRow>
              <DetailRow label="Role">{roleLabel(role)}</DetailRow>
              <DetailRow label="Company">{company?.name ?? authUser.companyId}</DetailRow>
              <DetailRow label="Timezone">{timezone}</DetailRow>
              <DetailRow label="Device ID"><span className="font-mono text-xs">{authUser.deviceId}</span></DetailRow>
              <DetailRow label="Session ID"><span className="font-mono text-xs">{authUser.sessionId}</span></DetailRow>
              <DetailRow label="Status"><StatusBadge status="ACTIVE" /></DetailRow>
            </dl>
          </Section>
          <Section title="Change password"><ChangePasswordForm /></Section>
        </div>
      </>
    );
  }

  const u = USERS.find((x) => x.role === role) ?? USERS[0]!;
  return (
    <>
      <PageHeader title="My profile" description={`${roleLabel(role)} · ${COMPANY.name}`} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Account"><dl className="px-4">
          <DetailRow label="Full name">{u.fullName}</DetailRow>
          <DetailRow label={u.login.includes("@") ? "Email" : "Username"}><span className="font-mono">{u.login}</span></DetailRow>
          <DetailRow label="Role">{roleLabel(role)}</DetailRow>
          <DetailRow label="Department">{u.department}</DetailRow>
          <DetailRow label="Phone">{u.phone}</DetailRow>
          <DetailRow label="Company">{COMPANY.name}</DetailRow>
          <DetailRow label="Timezone">{timezone}</DetailRow>
          <DetailRow label="Status"><StatusBadge status={u.status} /></DetailRow>
        </dl></Section>
        <Section title="Change password"><ChangePasswordForm /></Section>
      </div>
    </>
  );
}
