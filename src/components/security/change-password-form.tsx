import { useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Spinner } from "@/components/common/states";
import { useErp } from "@/context/erp-context";
import { useChangePasswordMutation } from "@/hooks/use-erp-queries";

const schema = z
  .object({
    current: z.string().min(1, "Enter your current password").max(128),
    next: z.string().min(8, "At least 8 characters").max(128),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { path: ["confirm"], message: "Passwords do not match" })
  .refine((v) => v.next !== v.current, { path: ["next"], message: "New password must differ from the current one" });
type V = z.infer<typeof schema>;

export function ChangePasswordForm() {
  const { isAuthenticated } = useErp();
  const navigate = useNavigate();
  const mutation = useChangePasswordMutation();
  const form = useForm<V>({ resolver: zodResolver(schema), defaultValues: { current: "", next: "", confirm: "" } });
  const pw = form.watch("next");
  const score = [pw.length >= 8, pw.length >= 12, /[A-Z]/.test(pw), /[a-z]/.test(pw), /[0-9]/.test(pw)].filter(Boolean).length;

  const submit = async (v: V) => {
    if (!isAuthenticated) {
      form.reset();
      toast.success("Password changed (demo)", { description: "Other sessions will be signed out." });
      return;
    }

    try {
      await mutation.mutateAsync({ currentPassword: v.current, newPassword: v.next });
      form.reset();
      toast.success("Password changed", {
        description: "All active sessions have been revoked. Please sign in again.",
      });
      await navigate({ to: "/login" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update password.");
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="grid max-w-md gap-4 p-4">
        {(["current", "next", "confirm"] as const).map((n) => (
          <FormField
            key={n}
            control={form.control}
            name={n}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{{ current: "Current password", next: "New password", confirm: "Confirm new password" }[n]}</FormLabel>
                <FormControl>
                  <Input type="password" autoComplete={n === "current" ? "current-password" : "new-password"} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
        <div aria-label="Password strength">
          <div className="flex gap-1">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className={`h-1 flex-1 rounded-full ${i < score ? (score >= 4 ? "bg-success" : "bg-warning") : "bg-muted"}`} />
            ))}
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">8–128 characters. Changing your password signs out all active sessions.</p>
        </div>
        <Button type="submit" disabled={mutation.isPending} className="w-fit">
          {mutation.isPending && <Spinner />}
          Update password
        </Button>
      </form>
    </Form>
  );
}
