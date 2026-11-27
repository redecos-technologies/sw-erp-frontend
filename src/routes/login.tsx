import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, Fingerprint } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { AuthLayout } from "@/components/auth/auth-layout";
import { Spinner } from "@/components/common/states";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Sign in · Single Window ERP" }, { name: "description", content: "Sign in to your company workspace." }, { property: "og:title", content: "Sign in · Single Window ERP" }, { property: "og:description", content: "Sign in to your company workspace." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Login,
});

const schema = z.object({ mode: z.enum(["owner", "employee"]), email: z.string(), slug: z.string(), username: z.string(), password: z.string().min(1, "Enter your password") })
  .superRefine((v, ctx) => {
    if (v.mode === "owner" && !z.string().email().safeParse(v.email).success) ctx.addIssue({ code: "custom", path: ["email"], message: "Enter a valid email" });
    if (v.mode === "employee") {
      if (!/^[a-z0-9-]{3,}$/.test(v.slug)) ctx.addIssue({ code: "custom", path: ["slug"], message: "Lowercase letters, numbers and hyphens" });
      if (v.username.trim().length < 3) ctx.addIssue({ code: "custom", path: ["username"], message: "Enter your username" });
    }
  });
type V = z.infer<typeof schema>;

function Login() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const form = useForm<V>({ resolver: zodResolver(schema), defaultValues: { mode: "owner", email: "", slug: "precision-cnc", username: "", password: "" } });
  const mode = form.watch("mode");
  const submit = (v: V) => {
    setErr(null); setBusy(true);
    setTimeout(() => { setBusy(false); if (v.password === "wrong") setErr("Incorrect credentials. 4 attempts remaining before the account is locked."); else navigate({ to: "/auth/$screen", params: { screen: "webauthn" } }); }, 800);
  };
  const txt = (name: "email" | "slug" | "username" | "password", label: string, type = "text", ac = "off") => (
    <FormField control={form.control} name={name} render={({ field }) => <FormItem><FormLabel>{label}</FormLabel><FormControl><Input type={type} autoComplete={ac} {...field} /></FormControl><FormMessage /></FormItem>} />
  );
  return (
    <AuthLayout title="Sign in" description="Access your company workspace.">
      <Tabs value={mode} onValueChange={(v) => { form.setValue("mode", v as V["mode"]); form.clearErrors(); }}>
        <TabsList className="grid w-full grid-cols-2"><TabsTrigger value="owner">Owner / Admin</TabsTrigger><TabsTrigger value="employee">Employee</TabsTrigger></TabsList>
      </Tabs>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(submit)} className="mt-5 space-y-4" noValidate>
          {err && <Alert variant="destructive"><AlertCircle className="size-4" /><AlertDescription>{err}</AlertDescription></Alert>}
          {mode === "owner" ? txt("email", "Work email", "email", "email") : <>{txt("slug", "Company slug")}{txt("username", "Username", "text", "username")}</>}
          {txt("password", "Password", "password", "current-password")}
          <div className="flex justify-end"><Link to="/auth/$screen" params={{ screen: "forgot-password" }} className="text-xs text-primary hover:underline">Forgot password?</Link></div>
          <Button type="submit" className="w-full" disabled={busy}>{busy ? <><Spinner />Verifying…</> : "Continue"}</Button>
          <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground"><Fingerprint className="size-3.5" />Next step: confirm with your passkey or security key</p>
        </form>
      </Form>
      <p className="mt-6 text-center text-sm text-muted-foreground">New company? <Link to="/register" className="font-medium text-primary hover:underline">Register your company</Link></p>
      <p className="mt-2 text-center text-[11px] text-muted-foreground">Tip: password “wrong” shows the error state.</p>
    </AuthLayout>
  );
}
