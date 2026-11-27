import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { MoreHorizontal, UserCog, UserX, Trash2, Crown } from "lucide-react";
import type { ErpUser, Role } from "@/types/erp";
import { roleToRoleId } from "@/types/api";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/common/states";
import { ROLES } from "@/config/roles";
import { useErp } from "@/context/erp-context";
import {
  useDeactivateUserMutation,
  useDeleteUserMutation,
  useTransferOwnershipMutation,
  useUpdateUserRoleMutation,
} from "@/hooks/use-erp-queries";
import { canManage, EMPLOYEE_ROLES } from "./permissions";

type Mode = null | "role" | "deactivate" | "delete" | "transfer";

export function UserActions({
  user,
  variant = "menu",
  onDeleted,
}: {
  user: ErpUser;
  variant?: "menu" | "buttons";
  onDeleted?: () => void;
}) {
  const navigate = useNavigate();
  const { role, isAuthenticated } = useErp();
  const [mode, setMode] = useState<Mode>(null);
  const [newRole, setNewRole] = useState<Role>(user.role);
  const [transitionEmail, setTransitionEmail] = useState(user.email ?? "");
  const [transitionUsername, setTransitionUsername] = useState(user.username ?? "");
  const [newOwnerEmail, setNewOwnerEmail] = useState(user.email ?? "");
  const [confirm, setConfirm] = useState("");

  const updateRoleMutation = useUpdateUserRoleMutation();
  const deactivateMutation = useDeactivateUserMutation();
  const deleteMutation = useDeleteUserMutation();
  const transferMutation = useTransferOwnershipMutation();

  if (!canManage(role, user)) {
    return variant === "menu" ? null : <p className="text-xs text-muted-foreground">You cannot manage this account.</p>;
  }

  const roleOptions =
    role === "owner" ? ROLES.filter((r) => r.id !== "owner") : ROLES.filter((r) => EMPLOYEE_ROLES.includes(r.id as Role));
  const canTransfer = role === "owner" && user.status === "ACTIVE" && EMPLOYEE_ROLES.includes(user.role);
  const canDeactivate = user.status === "ACTIVE";

  const needsEmail = newRole === "admin" && !user.email;
  const needsUsername = newRole !== "admin" && !user.username;

  const close = () => {
    setMode(null);
    setConfirm("");
    setNewRole(user.role);
    setTransitionEmail(user.email ?? "");
    setTransitionUsername(user.username ?? "");
    setNewOwnerEmail(user.email ?? "");
  };

  const typed = mode === "delete" || mode === "transfer";
  const busy =
    updateRoleMutation.isPending ||
    deactivateMutation.isPending ||
    deleteMutation.isPending ||
    transferMutation.isPending;

  const handleSaveRole = async () => {
    if (!isAuthenticated) {
      toast.success("Role updated (demo)");
      close();
      return;
    }

    try {
      await updateRoleMutation.mutateAsync({
        userId: user.id,
        body: {
          roleId: roleToRoleId(newRole),
          ...(needsEmail ? { email: transitionEmail.trim().toLowerCase() } : {}),
          ...(needsUsername ? { username: transitionUsername.trim() } : {}),
        },
      });
      toast.success("User role updated successfully");
      close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update user role.");
    }
  };

  const handleConfirmAction = async () => {
    if (!isAuthenticated) {
      toast.success(
        mode === "delete"
          ? "User deleted (demo)"
          : mode === "transfer"
            ? "Ownership transfer requested (demo)"
            : "Account deactivated (demo)",
      );
      close();
      return;
    }

    try {
      if (mode === "deactivate") {
        await deactivateMutation.mutateAsync(user.id);
        toast.success("User deactivated successfully");
        close();
      } else if (mode === "delete") {
        await deleteMutation.mutateAsync(user.id);
        toast.success("User deleted successfully");
        close();
        onDeleted?.();
      } else if (mode === "transfer") {
        await transferMutation.mutateAsync({
          newOwnerId: user.id,
          newOwnerEmail: newOwnerEmail.trim().toLowerCase(),
        });
        toast.success("Ownership transferred successfully", {
          description: "All sessions were revoked. Sign in again with your Admin email.",
        });
        close();
        await navigate({ to: "/login" });
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Action failed.");
    }
  };

  const roleInvalid =
    (needsEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(transitionEmail.trim())) ||
    (needsUsername && !/^[a-zA-Z0-9._-]{3,64}$/.test(transitionUsername.trim()));

  const transferEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newOwnerEmail.trim());
  const alertDisabled =
    busy ||
    (typed && confirm !== user.login) ||
    (mode === "transfer" && !transferEmailValid);

  return (
    <>
      {variant === "menu" ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-7" aria-label={`Actions for ${user.fullName}`}>
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => { setNewRole(user.role); setMode("role"); }}>
              <UserCog className="size-4" />Change role
            </DropdownMenuItem>
            {canDeactivate && (
              <DropdownMenuItem onSelect={() => setMode("deactivate")}>
                <UserX className="size-4" />Deactivate
              </DropdownMenuItem>
            )}
            {canTransfer && (
              <DropdownMenuItem onSelect={() => setMode("transfer")}>
                <Crown className="size-4" />Transfer ownership
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setMode("delete")}>
              <Trash2 className="size-4" />Delete user
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => { setNewRole(user.role); setMode("role"); }}>
            <UserCog className="size-4" />Change role
          </Button>
          {canDeactivate && (
            <Button size="sm" variant="outline" onClick={() => setMode("deactivate")}>
              <UserX className="size-4" />Deactivate
            </Button>
          )}
          {canTransfer && (
            <Button size="sm" variant="outline" onClick={() => setMode("transfer")}>
              <Crown className="size-4" />Transfer ownership
            </Button>
          )}
          <Button size="sm" variant="destructive" onClick={() => setMode("delete")}>
            <Trash2 className="size-4" />Delete
          </Button>
        </div>
      )}

      <Dialog open={mode === "role"} onOpenChange={(o) => !o && close()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change role</DialogTitle>
            <DialogDescription>
              {user.fullName}’s permissions change immediately and active sessions are revoked.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="new-role">New role</Label>
              <Select value={newRole} onValueChange={(v) => setNewRole(v as Role)}>
                <SelectTrigger id="new-role"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {roleOptions.map((r) => <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {needsEmail && (
              <div className="space-y-1.5">
                <Label htmlFor="transition-email">Admin email (required for Admin role)</Label>
                <Input
                  id="transition-email"
                  type="email"
                  placeholder="name@company.com"
                  value={transitionEmail}
                  onChange={(e) => setTransitionEmail(e.target.value)}
                />
              </div>
            )}
            {needsUsername && (
              <div className="space-y-1.5">
                <Label htmlFor="transition-username">Employee username (required for employee roles)</Label>
                <Input
                  id="transition-username"
                  placeholder="firstname.l"
                  value={transitionUsername}
                  onChange={(e) => setTransitionUsername(e.target.value)}
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={close} disabled={busy}>Cancel</Button>
            <Button onClick={() => void handleSaveRole()} disabled={busy || roleInvalid}>
              {updateRoleMutation.isPending && <Spinner />}
              Save role
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={mode === "deactivate" || typed} onOpenChange={(o) => !o && close()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {mode === "delete"
                ? "Delete user?"
                : mode === "transfer"
                  ? "Transfer company ownership?"
                  : "Deactivate user?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {mode === "delete" && `${user.fullName} and all linked devices and sessions will be permanently deleted.`}
              {mode === "deactivate" && `${user.fullName} will be signed out of all sessions and cannot sign in.`}
              {mode === "transfer" && `${user.fullName} becomes the Owner and you will be demoted to Admin. All active sessions for both accounts will end immediately.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {mode === "transfer" && (
            <div className="space-y-1.5">
              <Label htmlFor="new-owner-email">New Owner email address</Label>
              <Input
                id="new-owner-email"
                type="email"
                placeholder="newowner@company.com"
                value={newOwnerEmail}
                onChange={(e) => setNewOwnerEmail(e.target.value)}
              />
            </div>
          )}
          {typed && (
            <div className="space-y-1.5">
              <Label htmlFor="confirm-text">
                Type <span className="font-mono">{user.login}</span> to confirm
              </Label>
              <Input id="confirm-text" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={alertDisabled}
              className={mode === "delete" ? buttonVariants({ variant: "destructive" }) : undefined}
              onClick={(e) => {
                e.preventDefault();
                void handleConfirmAction();
              }}
            >
              {busy && <Spinner />}
              {mode === "delete" ? "Delete user" : mode === "transfer" ? "Transfer ownership" : "Deactivate"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
