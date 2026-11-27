import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Spinner } from "@/components/common/states";

const schema = z.object({
  current: z.string().min(1, "Enter your current password"),
  next: z.string().min(12, "At least 12 characters").regex(/[A-Z]/, "Include an uppercase letter").regex(/[a-z]/, "Include a lowercase letter").regex(/[0-9]/, "Include a number"),
  confirm: z.string(),
}).refine((v) => v.next === v.confirm, { path: ["confirm"], message: "Passwords do not match" })
  .refine((v) => v.next !== v.current, { path: ["next"], message: "New password must differ from the current one" });
type V = z.infer<typeof schema>;

export function ChangePasswordForm() {
  const [busy, setBusy] = useState(false);
  const form = useForm<V>({ resolver: zodResolver(schema), defaultValues: { current: "", next: "", confirm: "" } });
  const pw = form.watch("next");
  const score = [pw.length >= 12, /[A-Z]/.test(pw), /[a-z]/.test(pw), /[0-9]/.test(pw), /[^A-Za-z0-9]/.test(pw)].filter(Boolean).length;
  const submit = () => { setBusy(true); setTimeout(() => { setBusy(false); form.reset(); toast.success("Password changed (demo)", { description: "Other sessions will be signed out." }); }, 700); };
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="grid max-w-md gap-4 p-4">
        {(["current", "next", "confirm"] as const).map((n) => (
          <FormField key={n} control={form.control} name={n} render={({ field }) => (
            <FormItem><FormLabel>{{ current: "Current password", next: "New password", confirm: "Confirm new password" }[n]}</FormLabel>
              <FormControl><Input type="password" autoComplete={n === "current" ? "current-password" : "new-password"} {...field} /></FormControl><FormMessage /></FormItem>
          )} />
        ))}
        <div aria-label="Password strength"><div className="flex gap-1">{[0, 1, 2, 3, 4].map((i) => <span key={i} className={`h-1 flex-1 rounded-full ${i < score ? (score >= 4 ? "bg-success" : "bg-warning") : "bg-muted"}`} />)}</div>
          <p className="mt-1 text-[11px] text-muted-foreground">12+ characters with upper, lower case and a number.</p></div>
        <Button type="submit" disabled={busy} className="w-fit">{busy && <Spinner />}Update password</Button>
      </form>
    </Form>
  );
}
