import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { ChangePasswordForm } from "@/components/security/change-password-form";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useErp } from "@/context/erp-context";
import { useCompanyQuery, useUpdateMyPreferencesMutation } from "@/hooks/use-erp-queries";
import { COMMON_IANA_TIMEZONES, type TimeFormatPreference } from "@/lib/datetime";
import { roleLabel } from "@/config/roles";
import { USERS } from "@/data/security";
import { COMPANY } from "@/data/company";

const COMPANY_DEFAULT_VALUE = "__COMPANY_DEFAULT__";

export const Route = createFileRoute("/_erp/profile")({
  head: () => ({ meta: [{ title: "My Profile · Single Window ERP" }, { name: "description", content: "Your account profile." }, { property: "og:title", content: "My Profile · Single Window ERP" }, { property: "og:description", content: "Your account profile." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Profile,
});

function Profile() {
  const {
    role,
    timezone,
    companyTimezone,
    userTimezone,
    timeFormat,
    setUserTimezone,
    setTimeFormat,
    isAuthenticated,
    authUser,
  } = useErp();
  const { data: company } = useCompanyQuery();
  const updatePrefs = useUpdateMyPreferencesMutation();

  const handleUserTimezoneChange = async (value: string) => {
    const nextTz = value === COMPANY_DEFAULT_VALUE ? null : value;
    if (!isAuthenticated) {
      setUserTimezone(nextTz);
      toast.success(nextTz ? `Display timezone set to ${nextTz}` : `Using company default (${companyTimezone})`);
      return;
    }
    try {
      await updatePrefs.mutateAsync({ timezone: nextTz });
      toast.success(nextTz ? `Personal timezone saved as ${nextTz}` : `Reverted to company timezone (${companyTimezone})`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update timezone preference");
    }
  };

  const handleTimeFormatChange = async (nextFmt: TimeFormatPreference) => {
    if (!isAuthenticated) {
      setTimeFormat(nextFmt);
      toast.success(`Time format set to ${nextFmt}`);
      return;
    }
    try {
      await updatePrefs.mutateAsync({ timeFormat: nextFmt });
      toast.success(`Time format saved (${nextFmt})`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update time format");
    }
  };

  const tzOptions = userTimezone && !COMMON_IANA_TIMEZONES.includes(userTimezone as (typeof COMMON_IANA_TIMEZONES)[number])
    ? [userTimezone, ...COMMON_IANA_TIMEZONES]
    : [...COMMON_IANA_TIMEZONES];

  const preferencesSection = (
    <Section
      title="Display Timezone & Clock Format"
      description="Personal preference overrides company timezone for display without altering stored UTC instants."
    >
      <div className="grid gap-4 p-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="user-tz">Personal timezone override</Label>
          <Select
            value={userTimezone ?? COMPANY_DEFAULT_VALUE}
            disabled={updatePrefs.isPending}
            onValueChange={(v) => void handleUserTimezoneChange(v)}
          >
            <SelectTrigger id="user-tz" className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={COMPANY_DEFAULT_VALUE}>
                Company default ({companyTimezone})
              </SelectItem>
              {tzOptions.map((tz) => (
                <SelectItem key={tz} value={tz}>
                  {tz}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Effective display timezone: <span className="font-mono">{timezone}</span>
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="user-time-fmt">Time format</Label>
          <Select
            value={timeFormat}
            disabled={updatePrefs.isPending}
            onValueChange={(v) => void handleTimeFormatChange(v as TimeFormatPreference)}
          >
            <SelectTrigger id="user-time-fmt" className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="24h">24-hour (14:30)</SelectItem>
              <SelectItem value="12h">12-hour (02:30 pm)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </Section>
  );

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
              <DetailRow label="Effective timezone"><span className="font-mono text-xs">{timezone}</span></DetailRow>
              <DetailRow label="Company default timezone"><span className="font-mono text-xs">{companyTimezone}</span></DetailRow>
              <DetailRow label="Device ID"><span className="font-mono text-xs">{authUser.deviceId}</span></DetailRow>
              <DetailRow label="Session ID"><span className="font-mono text-xs">{authUser.sessionId}</span></DetailRow>
              <DetailRow label="Status"><StatusBadge status="ACTIVE" /></DetailRow>
            </dl>
          </Section>
          <div className="space-y-4">
            {preferencesSection}
            <Section title="Change password"><ChangePasswordForm /></Section>
          </div>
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
          <DetailRow label="Effective timezone"><span className="font-mono text-xs">{timezone}</span></DetailRow>
          <DetailRow label="Status"><StatusBadge status={u.status} /></DetailRow>
        </dl></Section>
        <div className="space-y-4">
          {preferencesSection}
          <Section title="Change password"><ChangePasswordForm /></Section>
        </div>
      </div>
    </>
  );
}
