import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Fingerprint, KeyRound, Hourglass, XCircle, Ban, Clock, ShieldX, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/common/states";
import { useErp } from "@/context/erp-context";
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import { roleIdToRole } from "@/types/api";
import { roleLabel } from "@/config/roles";
import { ApiError, devicesApi } from "@/lib/api-client";
import {
  getEnrollmentFlow,
  getPendingDeviceFlow,
  getWebAuthnFlow,
  setEnrollmentFlow,
  setPendingDeviceFlow,
  type EnrollmentFlowState,
} from "@/lib/auth-flow";
import { isWebAuthnSupported, startWebAuthnAuthentication, startWebAuthnRegistration } from "@/lib/webauthn";
import { InfoList, StatusPanel } from "./status-screen";

const PASSKEY_NOTE =
  "Uses your device’s passkey (Touch ID, Face ID, Windows Hello) or a hardware security key. Credentials can be synced or copied by some platforms, so approval authorises a credential — not one unique physical computer.";

export function DeviceSetup() {
  const navigate = useNavigate();
  const { completeAuthSession } = useErp();
  const [flow, setFlow] = useState<EnrollmentFlowState | null>(() => getEnrollmentFlow());
  const [name, setName] = useState(() => flow?.deviceName ?? "Primary Workstation");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [needsRefreshOptions, setNeedsRefreshOptions] = useState(false);

  if (!flow) {
    return (
      <StatusPanel icon={KeyRound} tone="info">
        <p className="text-sm text-muted-foreground">
          Start by registering a company or signing in to receive a device enrollment session.
        </p>
        <div className="flex gap-2">
          <Button asChild className="flex-1"><Link to="/register">Register company</Link></Button>
          <Button asChild variant="outline" className="flex-1"><Link to="/login">Sign in</Link></Button>
        </div>
      </StatusPanel>
    );
  }

  const handleRegister = async () => {
    setErr(null);
    setBusy(true);
    try {
      let options = flow.registrationOptions;
      if (needsRefreshOptions) {
        const fresh = await devicesApi.getRegistrationOptions(
          name.trim() ? { deviceName: name.trim() } : undefined,
          flow.enrollmentToken,
        );
        options = fresh.options;
        const updated = { ...flow, registrationOptions: options, expiresAt: fresh.expiresAt };
        setFlow(updated);
        setEnrollmentFlow(updated);
      }

      const credential = await startWebAuthnRegistration(options);
      setNeedsRefreshOptions(true);

      const verifyRes = await devicesApi.verifyRegistration(
        {
          ...(name.trim() ? { deviceName: name.trim() } : {}),
          response: credential,
        },
        flow.enrollmentToken,
      );

      if (verifyRes.status === "APPROVED") {
        await completeAuthSession({
          accessToken: verifyRes.accessToken,
          expiresIn: verifyRes.expiresIn,
          user: verifyRes.user,
          sessionId: verifyRes.sessionId,
          deviceId: verifyRes.device.id,
        });
        await navigate({ to: "/dashboard" });
        return;
      }

      setPendingDeviceFlow({
        deviceName: verifyRes.device.deviceName,
        registeredAt: verifyRes.device.registeredAt,
        userName: verifyRes.device.user.fullName,
      });
      setEnrollmentFlow(null);
      await navigate({ to: "/auth/$screen", params: { screen: "device-pending" } });
    } catch (e) {
      setNeedsRefreshOptions(true);
      setErr(e instanceof Error ? e.message : "Failed to register passkey.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <StatusPanel icon={KeyRound} tone="info">
      <InfoList
        rows={[
          ["Account", `${flow.user.fullName} (${roleLabel(roleIdToRole(flow.user.roleId))})`],
          ...(flow.company ? ([["Company", `${flow.company.name} (${flow.company.slug})`]] as [string, string][]) : []),
          ["Approval", flow.user.roleId === 1 ? "Automatic for the first Owner credential" : "Requires Owner approval"],
        ]}
      />
      <div className="space-y-1.5">
        <Label htmlFor="dev-name">Device name</Label>
        <Input id="dev-name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} disabled={busy} />
      </div>
      {err && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{err}</AlertDescription>
        </Alert>
      )}
      {!isWebAuthnSupported() && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>This browser does not support WebAuthn passkeys.</AlertDescription>
        </Alert>
      )}
      <Button className="h-11 w-full" disabled={busy || !name.trim()} onClick={handleRegister}>
        {busy ? <><Spinner />Waiting for your authenticator…</> : <><Fingerprint className="size-4" />Register passkey</>}
      </Button>
      <p className="text-xs text-muted-foreground">{PASSKEY_NOTE}</p>
    </StatusPanel>
  );
}

export function WebAuthn() {
  const navigate = useNavigate();
  const { completeAuthSession } = useErp();
  const [flow, setFlow] = useState(() => getWebAuthnFlow());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [needsRefreshOptions, setNeedsRefreshOptions] = useState(false);

  if (!flow) {
    return (
      <StatusPanel icon={Fingerprint} tone="info">
        <p className="text-sm text-muted-foreground">
          Enter your password on the sign-in page to begin passkey verification.
        </p>
        <Button asChild className="w-full"><Link to="/login">Go to sign in</Link></Button>
      </StatusPanel>
    );
  }

  const handleAuthenticate = async () => {
    setErr(null);
    setBusy(true);
    try {
      let options = flow.authenticationOptions;
      if (needsRefreshOptions) {
        const fresh = await devicesApi.getAuthenticationOptions(flow.authChallengeToken);
        options = fresh.options;
        setFlow({ ...flow, authenticationOptions: options, expiresAt: fresh.expiresAt });
      }

      const assertion = await startWebAuthnAuthentication(options);
      setNeedsRefreshOptions(true);

      const res = await devicesApi.verifyAuthentication({ response: assertion }, flow.authChallengeToken);
      await completeAuthSession({
        accessToken: res.accessToken,
        expiresIn: res.expiresIn,
        user: res.user,
        sessionId: res.sessionId,
        deviceId: res.deviceId,
      });
      await navigate({ to: "/dashboard" });
    } catch (e) {
      setNeedsRefreshOptions(true);
      if (e instanceof ApiError && e.status === 403) {
        if (e.code === "DEVICE_PENDING_APPROVAL") {
          await navigate({ to: "/auth/$screen", params: { screen: "device-pending" } });
          return;
        }
        if (e.code === "DEVICE_REVOKED") {
          await navigate({ to: "/auth/$screen", params: { screen: "device-revoked" } });
          return;
        }
        if (e.code === "DEVICE_REJECTED") {
          await navigate({ to: "/auth/$screen", params: { screen: "device-rejected" } });
          return;
        }
      }
      setErr(e instanceof Error ? e.message : "Passkey verification failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <StatusPanel icon={Fingerprint} tone="info">
      <InfoList
        rows={[
          ["Signed in as", `${flow.user.fullName} (${flow.identifier})`],
          ...(flow.companySlug ? ([["Company", flow.companySlug]] as [string, string][]) : []),
          ["Role", roleLabel(roleIdToRole(flow.user.roleId))],
        ]}
      />
      {err && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{err}</AlertDescription>
        </Alert>
      )}
      <Button className="h-11 w-full" disabled={busy} onClick={handleAuthenticate}>
        {busy ? <><Spinner />Waiting for your authenticator…</> : <><Fingerprint className="size-4" />Verify with passkey</>}
      </Button>
      <p className="text-center text-xs">
        Using a new device?{" "}
        <Link to="/auth/$screen" params={{ screen: "device-enroll" }} className="text-primary hover:underline">
          Enroll this device
        </Link>
      </p>
      <p className="text-xs text-muted-foreground">{PASSKEY_NOTE}</p>
    </StatusPanel>
  );
}

export function DeviceEnroll() {
  const navigate = useNavigate();
  const { isAuthenticated, completeAuthSession } = useErp();
  const [mode, setMode] = useState<"owner" | "employee">("owner");
  const [email, setEmail] = useState("");
  const [companySlug, setCompanySlug] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [deviceName, setDeviceName] = useState("New Work Device");
  const [enrollmentToken, setEnrollmentToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);

    try {
      const trimmedName = deviceName.trim() || "New Device";
      let tokenToUse = enrollmentToken;
      let options;

      if (isAuthenticated) {
        const res = await devicesApi.getRegistrationOptions({ deviceName: trimmedName });
        options = res.options;
      } else if (tokenToUse) {
        const res = await devicesApi.getRegistrationOptions({ deviceName: trimmedName }, tokenToUse);
        options = res.options;
      } else {
        const sessionPayload =
          mode === "owner"
            ? { email: email.trim().toLowerCase(), password, deviceName: trimmedName }
            : {
                companySlug: companySlug.trim().toLowerCase(),
                username: username.trim(),
                password,
                deviceName: trimmedName,
              };
        const sessionRes = await devicesApi.createEnrollmentSession(sessionPayload);
        tokenToUse = sessionRes.enrollmentToken;
        setEnrollmentToken(tokenToUse);
        options = sessionRes.registrationOptions;
      }

      const credential = await startWebAuthnRegistration(options);
      const verifyRes = await devicesApi.verifyRegistration(
        { deviceName: trimmedName, response: credential },
        isAuthenticated ? undefined : tokenToUse,
      );

      if (verifyRes.status === "APPROVED") {
        await completeAuthSession({
          accessToken: verifyRes.accessToken,
          expiresIn: verifyRes.expiresIn,
          user: verifyRes.user,
          sessionId: verifyRes.sessionId,
          deviceId: verifyRes.device.id,
        });
        await navigate({ to: "/dashboard" });
        return;
      }

      setPendingDeviceFlow({
        deviceName: verifyRes.device.deviceName,
        registeredAt: verifyRes.device.registeredAt,
        userName: verifyRes.device.user.fullName,
      });
      await navigate({ to: "/auth/$screen", params: { screen: "device-pending" } });
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not enroll device.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <StatusPanel icon={KeyRound} tone="teal">
      <p className="text-sm text-muted-foreground">
        This credential will stay pending until the company Owner approves it.
      </p>
      <form onSubmit={handleEnroll} className="space-y-4">
        {err && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{err}</AlertDescription>
          </Alert>
        )}

        {!isAuthenticated && !enrollmentToken && (
          <>
            <Tabs value={mode} onValueChange={(v) => { setMode(v as "owner" | "employee"); setErr(null); }}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="owner">Owner / Admin</TabsTrigger>
                <TabsTrigger value="employee">Employee</TabsTrigger>
              </TabsList>
            </Tabs>
            {mode === "owner" ? (
              <div className="space-y-1.5">
                <Label htmlFor="enroll-email">Work email</Label>
                <Input id="enroll-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} disabled={busy} />
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="enroll-slug">Company slug</Label>
                  <Input id="enroll-slug" required value={companySlug} onChange={(e) => setCompanySlug(e.target.value)} disabled={busy} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="enroll-username">Username</Label>
                  <Input id="enroll-username" required value={username} onChange={(e) => setUsername(e.target.value)} disabled={busy} />
                </div>
              </>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="enroll-password">Password</Label>
              <Input id="enroll-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} disabled={busy} />
            </div>
          </>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="enroll-name">Device name</Label>
          <Input id="enroll-name" value={deviceName} maxLength={100} required onChange={(e) => setDeviceName(e.target.value)} disabled={busy} />
        </div>

        <Button type="submit" className="h-11 w-full" disabled={busy || !deviceName.trim()}>
          {busy ? (
            <>
              <Spinner />
              Waiting for your authenticator…
            </>
          ) : (
            <>
              <Fingerprint className="size-4" />
              Create credential &amp; request approval
            </>
          )}
        </Button>
      </form>
      <p className="text-xs text-muted-foreground">{PASSKEY_NOTE}</p>
    </StatusPanel>
  );
}

export function DevicePending() {
  const { formatDateTime } = useDateTimeFormatter();
  const pending = getPendingDeviceFlow();
  const requestedText = pending?.registeredAt
    ? formatDateTime(pending.registeredAt)
    : "Just now";

  return (
    <StatusPanel icon={Hourglass} tone="warning">
      <InfoList
        rows={[
          ["Device", pending?.deviceName ?? "Enrolled passkey device"],
          ["Requested", requestedText],
          ["Approver", "Company Owner"],
        ]}
      />
      <p className="text-sm text-muted-foreground">
        You’ll be able to sign in once the company Owner approves this device from Device Management.
      </p>
      <Button variant="outline" asChild className="w-full">
        <Link to="/login">Back to sign in</Link>
      </Button>
    </StatusPanel>
  );
}

export function DeviceRejected() {
  return (
    <StatusPanel icon={XCircle} tone="danger">
      <p className="text-sm text-muted-foreground">
        The Owner rejected this device. It cannot be used to sign in.
      </p>
      <Button asChild className="w-full">
        <Link to="/auth/$screen" params={{ screen: "device-enroll" }}>
          Enroll a different device
        </Link>
      </Button>
      <Button asChild variant="outline" className="w-full">
        <Link to="/login">Back to sign in</Link>
      </Button>
    </StatusPanel>
  );
}

export function DeviceRevoked() {
  return (
    <StatusPanel icon={Ban} tone="danger">
      <p className="text-sm text-muted-foreground">
        Access from this device was revoked and its sessions have ended. Contact your company Owner if this is unexpected.
      </p>
      <Button asChild variant="outline" className="w-full">
        <Link to="/login">Back to sign in</Link>
      </Button>
    </StatusPanel>
  );
}

export function SessionExpired() {
  return (
    <StatusPanel icon={Clock} tone="warning">
      <p className="text-sm text-muted-foreground">
        For your security, your session expired or was revoked. Please sign in again to continue.
      </p>
      <Button asChild className="w-full">
        <Link to="/login">Sign in again</Link>
      </Button>
    </StatusPanel>
  );
}

export function UnauthorizedScreen() {
  return (
    <StatusPanel icon={ShieldX} tone="danger">
      <p className="text-sm text-muted-foreground">Your role does not have permission to open this page. Error 403.</p>
      <Button asChild className="w-full">
        <Link to="/dashboard">Go to my dashboard</Link>
      </Button>
    </StatusPanel>
  );
}

export function Done({ text }: { text: string }) {
  return (
    <StatusPanel icon={CheckCircle2} tone="success">
      <p className="text-sm text-muted-foreground">{text}</p>
      <Button asChild className="w-full">
        <Link to="/login">Back to sign in</Link>
      </Button>
    </StatusPanel>
  );
}
