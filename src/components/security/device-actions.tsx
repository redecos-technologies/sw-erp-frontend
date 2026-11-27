import { useState } from "react";
import { toast } from "sonner";
import { Check, X, Ban } from "lucide-react";
import type { Device } from "@/types/erp";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/common/states";
import { roleLabel } from "@/config/roles";
import { useErp } from "@/context/erp-context";
import {
  useApproveDeviceMutation,
  useRejectDeviceMutation,
  useRevokeDeviceMutation,
} from "@/hooks/use-erp-queries";

type Mode = null | "approve" | "reject" | "revoke";
const COPY = {
  approve: { title: "Approve device", body: "This credential will be able to sign in to the company workspace.", cta: "Approve device" },
  reject: { title: "Reject device", body: "The credential will be blocked. The user must enroll again to retry.", cta: "Reject device" },
  revoke: { title: "Revoke device", body: "The credential is disabled immediately and all sessions created with it end.", cta: "Revoke device" },
};

export function DeviceActions({ device, size = "sm" }: { device: Device; size?: "sm" | "xs" }) {
  const { isAuthenticated, authUser } = useErp();
  const [mode, setMode] = useState<Mode>(null);
  const approveMutation = useApproveDeviceMutation();
  const rejectMutation = useRejectDeviceMutation();
  const revokeMutation = useRevokeDeviceMutation();

  const busy = approveMutation.isPending || rejectMutation.isPending || revokeMutation.isPending;
  const cls = size === "xs" ? "h-7 px-2 text-xs" : "";
  const c = mode ? COPY[mode] : null;
  const isCurrentDevice = isAuthenticated && authUser?.deviceId === device.id;

  const handleConfirm = async () => {
    if (!mode) return;
    if (!isAuthenticated) {
      toast.success(`${COPY[mode].cta.replace(" device", "")}d: ${device.name} (demo)`);
      setMode(null);
      return;
    }

    try {
      if (mode === "approve") {
        await approveMutation.mutateAsync(device.id);
        toast.success(`Approved: ${device.name}`);
      } else if (mode === "reject") {
        await rejectMutation.mutateAsync(device.id);
        toast.success(`Rejected: ${device.name}`);
      } else if (mode === "revoke") {
        await revokeMutation.mutateAsync(device.id);
        toast.success(`Revoked: ${device.name}`);
      }
      setMode(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Device action failed.");
    }
  };

  return (
    <>
      <div className="flex justify-end gap-1.5">
        {device.status === "PENDING" && (
          <>
            <Button size="sm" className={cls} onClick={() => setMode("approve")}>
              <Check className="size-3.5" />Approve
            </Button>
            <Button size="sm" variant="outline" className={cls} onClick={() => setMode("reject")}>
              <X className="size-3.5" />Reject
            </Button>
          </>
        )}
        {device.status === "APPROVED" && (
          <Button size="sm" variant="outline" className={`${cls} text-destructive`} onClick={() => setMode("revoke")}>
            <Ban className="size-3.5" />Revoke
          </Button>
        )}
      </div>
      <Dialog open={!!mode} onOpenChange={(o) => { if (!o && !busy) setMode(null); }}>
        {c && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{c.title}</DialogTitle>
              <DialogDescription>{c.body}</DialogDescription>
            </DialogHeader>
            <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-y-1.5 rounded-md border bg-muted/40 p-3 text-sm">
              <dt className="text-muted-foreground">Device</dt><dd className="font-medium">{device.name}</dd>
              <dt className="text-muted-foreground">User</dt><dd>{device.userName} · {roleLabel(device.role)}</dd>
              <dt className="text-muted-foreground">Authenticator</dt><dd>{device.authenticator}</dd>
              {device.platform && <><dt className="text-muted-foreground">Platform</dt><dd>{device.platform}</dd></>}
            </dl>
            {mode === "approve" && (
              <p className="text-xs text-muted-foreground">
                Approval authorises this passkey/security-key credential. It does not bind access to one specific physical computer.
              </p>
            )}
            {mode === "revoke" && isCurrentDevice && (
              <p className="text-xs font-medium text-destructive">
                Warning: this is the device you are currently signed in with. Revoking it will end your current session immediately.
              </p>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setMode(null)} disabled={busy}>Cancel</Button>
              <Button
                variant={mode === "approve" ? "default" : "destructive"}
                disabled={busy}
                onClick={() => void handleConfirm()}
              >
                {busy && <Spinner />}
                {c.cta}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
