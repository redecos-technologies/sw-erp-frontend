import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Fingerprint, KeyRound, Hourglass, XCircle, Ban, Clock, ShieldX, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/common/states";
import { InfoList, StatusPanel } from "./status-screen";

function PasskeyPrompt({ cta, next }: { cta: string; next: () => void }) {
  const [state, setState] = useState<"idle" | "waiting" | "error">("idle");
  return (
    <div className="space-y-4">
      {state === "error" && <Alert variant="destructive"><AlertCircle className="size-4" /><AlertDescription>The request was cancelled or timed out. Try again.</AlertDescription></Alert>}
      <Button className="h-11 w-full" disabled={state === "waiting"} onClick={() => { setState("waiting"); setTimeout(next, 1100); }}>
        {state === "waiting" ? <><Spinner />Waiting for your authenticator…</> : <><Fingerprint className="size-4" />{cta}</>}
      </Button>
      <button type="button" className="text-[11px] text-muted-foreground underline" onClick={() => setState("error")}>Preview error state</button>
      <p className="text-xs text-muted-foreground">Uses your device’s passkey (Touch ID, Face ID, Windows Hello) or a hardware security key. Credentials can be synced or copied by some platforms, so approval authorises a credential — not one unique physical computer.</p>
    </div>
  );
}

export function DeviceSetup() {
  const navigate = useNavigate();
  const [name, setName] = useState("Office laptop");
  return (
    <StatusPanel icon={KeyRound} tone="info">
      <InfoList rows={[["Account", "Initial Owner"], ["Approval", "Automatic for the first Owner credential"]]} />
      <div className="space-y-1.5"><Label htmlFor="dev-name">Device name</Label><Input id="dev-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
      <PasskeyPrompt cta="Register passkey" next={() => navigate({ to: "/dashboard" })} />
    </StatusPanel>
  );
}

export function WebAuthn() {
  const navigate = useNavigate();
  return (
    <StatusPanel icon={Fingerprint} tone="info">
      <InfoList rows={[["Signed in as", "rajesh@precisioncnc.in"], ["Company", "precision-cnc"]]} />
      <PasskeyPrompt cta="Verify with passkey" next={() => navigate({ to: "/dashboard" })} />
      <p className="text-center text-xs">Using a new device? <Link to="/auth/$screen" params={{ screen: "device-enroll" }} className="text-primary hover:underline">Enroll this device</Link></p>
    </StatusPanel>
  );
}

export function DeviceEnroll() {
  const navigate = useNavigate();
  const [name, setName] = useState("Shop Floor Kiosk B");
  return (
    <StatusPanel icon={KeyRound} tone="teal">
      <p className="text-sm text-muted-foreground">This credential will stay inactive until the company Owner approves it.</p>
      <div className="space-y-1.5"><Label htmlFor="enroll-name">Device name</Label><Input id="enroll-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
      <PasskeyPrompt cta="Create credential & request approval" next={() => navigate({ to: "/auth/$screen", params: { screen: "device-pending" } })} />
    </StatusPanel>
  );
}

export function DevicePending() {
  return (
    <StatusPanel icon={Hourglass} tone="warning">
      <InfoList rows={[["Device", "Shop Floor Kiosk B"], ["Requested", "Just now"], ["Approver", "Company Owner"]]} />
      <p className="text-sm text-muted-foreground">You’ll be able to sign in once approved. This page refreshes automatically.</p>
      <div className="flex items-center gap-2 text-xs text-muted-foreground"><Spinner />Checking approval status…</div>
      <Button variant="outline" asChild className="w-full"><Link to="/login">Back to sign in</Link></Button>
    </StatusPanel>
  );
}

export function DeviceRejected() {
  return (
    <StatusPanel icon={XCircle} tone="danger">
      <p className="text-sm text-muted-foreground">The Owner rejected this device. It cannot be used to sign in.</p>
      <InfoList rows={[["Reason", "Unrecognised device — please use the shop floor kiosk."], ["Decided", "30 Oct 2026, 22:55"]]} />
      <Button asChild className="w-full"><Link to="/auth/$screen" params={{ screen: "device-enroll" }}>Enroll a different device</Link></Button>
    </StatusPanel>
  );
}

export function DeviceRevoked() {
  return (
    <StatusPanel icon={Ban} tone="danger">
      <p className="text-sm text-muted-foreground">Access from this device was revoked and its sessions have ended. Contact your company Owner if this is unexpected.</p>
      <Button asChild variant="outline" className="w-full"><Link to="/login">Back to sign in</Link></Button>
    </StatusPanel>
  );
}

export function SessionExpired() {
  return (
    <StatusPanel icon={Clock} tone="warning">
      <p className="text-sm text-muted-foreground">For your security, you were signed out after a period of inactivity. Unsaved changes may be lost.</p>
      <Button asChild className="w-full"><Link to="/login">Sign in again</Link></Button>
    </StatusPanel>
  );
}

export function UnauthorizedScreen() {
  return (
    <StatusPanel icon={ShieldX} tone="danger">
      <p className="text-sm text-muted-foreground">Your role does not have permission to open this page. Error 403.</p>
      <Button asChild className="w-full"><Link to="/dashboard">Go to my dashboard</Link></Button>
    </StatusPanel>
  );
}

export function Done({ text }: { text: string }) {
  return <StatusPanel icon={CheckCircle2} tone="success"><p className="text-sm text-muted-foreground">{text}</p><Button asChild className="w-full"><Link to="/login">Back to sign in</Link></Button></StatusPanel>;
}
