import { useState } from "react";
import { toast } from "sonner";
import { MoreHorizontal, UserCog, UserX, Trash2, Crown } from "lucide-react";
import type { ErpUser, Role } from "@/types/erp";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ROLES } from "@/config/roles";
import { useErp } from "@/context/erp-context";
import { canManage, EMPLOYEE_ROLES } from "./permissions";

type Mode = null | "role" | "deactivate" | "delete" | "transfer";

export function UserActions({ user, variant = "menu" }: { user: ErpUser; variant?: "menu" | "buttons" }) {
  const { role } = useErp();
  const [mode, setMode] = useState<Mode>(null);
  const [newRole, setNewRole] = useState<string>(user.role);
  const [confirm, setConfirm] = useState("");
  if (!canManage(role, user)) return variant === "menu" ? null : <p className="text-xs text-muted-foreground">You cannot manage this account.</p>;
  const roleOptions = role === "owner" ? ROLES.filter((r) => r.id !== "owner") : ROLES.filter((r) => EMPLOYEE_ROLES.includes(r.id as Role));
  const canTransfer = role === "owner" && user.status === "ACTIVE";
  const close = () => { setMode(null); setConfirm(""); };
  const typed = mode === "delete" || mode === "transfer";

  return (
    <>
      {variant === "menu" ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-7" aria-label={`Actions for ${user.fullName}`}><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setMode("role")}><UserCog className="size-4" />Change role</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setMode("deactivate")}><UserX className="size-4" />{user.status === "ACTIVE" ? "Deactivate" : "Reactivate"}</DropdownMenuItem>
            {canTransfer && <DropdownMenuItem onSelect={() => setMode("transfer")}><Crown className="size-4" />Transfer ownership</DropdownMenuItem>}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setMode("delete")}><Trash2 className="size-4" />Delete user</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setMode("role")}><UserCog className="size-4" />Change role</Button>
          <Button size="sm" variant="outline" onClick={() => setMode("deactivate")}><UserX className="size-4" />{user.status === "ACTIVE" ? "Deactivate" : "Reactivate"}</Button>
          {canTransfer && <Button size="sm" variant="outline" onClick={() => setMode("transfer")}><Crown className="size-4" />Transfer ownership</Button>}
          <Button size="sm" variant="destructive" onClick={() => setMode("delete")}><Trash2 className="size-4" />Delete</Button>
        </div>
      )}

      <Dialog open={mode === "role"} onOpenChange={(o) => !o && close()}>
        <DialogContent>
          <DialogHeader><DialogTitle>Change role</DialogTitle><DialogDescription>{user.fullName}’s navigation and permissions change immediately after saving.</DialogDescription></DialogHeader>
          <Label htmlFor="new-role">New role</Label>
          <Select value={newRole} onValueChange={setNewRole}><SelectTrigger id="new-role"><SelectValue /></SelectTrigger><SelectContent>{roleOptions.map((r) => <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>)}</SelectContent></Select>
          <DialogFooter><Button variant="outline" onClick={close}>Cancel</Button><Button onClick={() => { toast.success("Role updated (demo)"); close(); }}>Save role</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={mode === "deactivate" || typed} onOpenChange={(o) => !o && close()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{mode === "delete" ? "Delete user?" : mode === "transfer" ? "Transfer company ownership?" : user.status === "ACTIVE" ? "Deactivate user?" : "Reactivate user?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {mode === "delete" && `${user.fullName} will be permanently removed. Historical records keep their name for audit purposes.`}
              {mode === "deactivate" && (user.status === "ACTIVE" ? `${user.fullName} will be signed out of all sessions and cannot sign in until reactivated.` : `${user.fullName} will be able to sign in again.`)}
              {mode === "transfer" && `${user.fullName} becomes the Owner. You will lose Owner-only governance, including device approvals and Admin management.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {typed && <div className="space-y-1.5"><Label htmlFor="confirm-text">Type <span className="font-mono">{user.login}</span> to confirm</Label><Input id="confirm-text" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={typed && confirm !== user.login} className={mode === "delete" ? buttonVariants({ variant: "destructive" }) : undefined}
              onClick={() => toast.success(mode === "delete" ? "User deleted (demo)" : mode === "transfer" ? "Ownership transfer requested (demo)" : "Account status updated (demo)")}>
              {mode === "delete" ? "Delete user" : mode === "transfer" ? "Transfer ownership" : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
