import { useState } from "react";
import { toast } from "sonner";
import { Copy, Download, LifeBuoy, Mail, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Done } from "./device-screens";
import { StatusPanel } from "./status-screen";

export function ForgotPassword() {
  const [sent, setSent] = useState(false);
  if (sent) return <Done text="If an account exists for that email, a reset link is on its way." />;
  return (
    <StatusPanel icon={Mail} tone="info">
      <div className="space-y-1.5"><Label htmlFor="fp-email">Work email</Label><Input id="fp-email" type="email" placeholder="name@company.com" /></div>
      <Button className="w-full" onClick={() => setSent(true)}>Send reset link</Button>
      <p className="text-xs text-muted-foreground">Employees without email should ask their Admin to reset their password.</p>
    </StatusPanel>
  );
}

export function ResetPassword() {
  const [done, setDone] = useState(false);
  if (done) return <Done text="Your password has been reset. All other sessions were signed out." />;
  return (
    <StatusPanel icon={KeyRound} tone="info">
      <div className="space-y-1.5"><Label htmlFor="rp-1">New password</Label><Input id="rp-1" type="password" /></div>
      <div className="space-y-1.5"><Label htmlFor="rp-2">Confirm new password</Label><Input id="rp-2" type="password" /></div>
      <Button className="w-full" onClick={() => setDone(true)}>Reset password</Button>
    </StatusPanel>
  );
}

const CODES = ["7KQ2-M9XD", "P4WN-8RTA", "Z3HB-L6CE", "Q8VJ-2FYK", "N5DU-W7GS", "C9RM-4TPX", "H2LA-6QZN", "Y6EF-3KJB"];

export function RecoveryCodes() {
  return (
    <StatusPanel icon={LifeBuoy} tone="teal">
      <p className="text-sm text-muted-foreground">Each code works once. Store them somewhere safe and offline.</p>
      <div className="grid grid-cols-2 gap-2 rounded-md border bg-muted/40 p-4 font-mono text-sm">{CODES.map((c) => <span key={c}>{c}</span>)}</div>
      <div className="flex gap-2">
        <Button variant="outline" className="flex-1" onClick={() => toast.success("Copied (demo)")}><Copy className="size-4" />Copy</Button>
        <Button variant="outline" className="flex-1" onClick={() => toast.success("Downloaded (demo)")}><Download className="size-4" />Download</Button>
      </div>
    </StatusPanel>
  );
}

export function OwnerRecovery() {
  return (
    <StatusPanel icon={LifeBuoy} tone="warning">
      <p className="text-sm text-muted-foreground">Lost every approved Owner device? Verify with a recovery code to enroll a replacement credential.</p>
      <div className="space-y-1.5"><Label htmlFor="or-email">Owner email</Label><Input id="or-email" type="email" /></div>
      <div className="space-y-1.5"><Label htmlFor="or-code">Recovery code</Label><Input id="or-code" className="font-mono" placeholder="XXXX-XXXX" /></div>
      <Button className="w-full">Verify & enroll new device</Button>
    </StatusPanel>
  );
}
