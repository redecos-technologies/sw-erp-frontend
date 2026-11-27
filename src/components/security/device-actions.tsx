import { useState } from "react";
import { toast } from "sonner";
import { Check, X, Ban } from "lucide-react";
import type { Device } from "@/types/erp";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { roleLabel } from "@/config/roles";

type Mode = null | "approve" | "reject" | "revoke";
const COPY = {
  approve: { title: "Approve device", body: "This credential will be able to sign in to the company workspace.", cta: "Approve device" },
  reject: { title: "Reject device", body: "The credential will be blocked. The user must enroll again to retry.", cta: "Reject device" },
  revoke: { title: "Revoke device", body: "The credential is disabled immediately and all sessions created with it end.", cta: "Revoke device" },
};

export function DeviceActions({ device, size = "sm" }: { device: Device; size?: "sm" | "xs" }) {
  const [mode, setMode] = useState<Mode>(null);
  const [reason, setReason] = useState("");
  const cls = size === "xs" ? "h-7 px-2 text-xs" : "";
  const c = mode ? COPY[mode] : null;
  return (
    <>
      <div className="flex justify-end gap-1.5">
        {device.status === "PENDING" && <>
          <Button size="sm" className={cls} onClick={() => setMode("approve")}><Check className="size-3.5" />Approve</Button>
          <Button size="sm" variant="outline" className={cls} onClick={() => setMode("reject")}><X className="size-3.5" />Reject</Button>
        </>}
        {device.status === "APPROVED" && !device.trustedOnboarding && <Button size="sm" variant="outline" className={`${cls} text-destructive`} onClick={() => setMode("revoke")}><Ban className="size-3.5" />Revoke</Button>}
      </div>
      <Dialog open={!!mode} onOpenChange={(o) => { if (!o) { setMode(null); setReason(""); } }}>
        {c && <DialogContent>
          <DialogHeader><DialogTitle>{c.title}</DialogTitle><DialogDescription>{c.body}</DialogDescription></DialogHeader>
          <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-y-1.5 rounded-md border bg-muted/40 p-3 text-sm">
            <dt className="text-muted-foreground">Device</dt><dd className="font-medium">{device.name}</dd>
            <dt className="text-muted-foreground">User</dt><dd>{device.userName} · {roleLabel(device.role)}</dd>
            <dt className="text-muted-foreground">Authenticator</dt><dd>{device.authenticator}</dd>
            <dt className="text-muted-foreground">Platform</dt><dd>{device.platform}</dd>
          </dl>
          {mode !== "approve" && <div className="space-y-1.5"><Label htmlFor="reason">Reason (recorded in audit log)</Label><Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} /></div>}
          {mode === "approve" && <p className="text-xs text-muted-foreground">Approval authorises this passkey/security-key credential. It does not bind access to one specific physical computer.</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setMode(null)}>Cancel</Button>
            <Button variant={mode === "approve" ? "default" : "destructive"} disabled={mode !== "approve" && reason.trim().length < 5}
              onClick={() => { toast.success(`${c.cta.replace(" device", "")}d: ${device.name} (demo)`); setMode(null); setReason(""); }}>{c.cta}</Button>
          </DialogFooter>
        </DialogContent>}
      </Dialog>
    </>
  );
}
