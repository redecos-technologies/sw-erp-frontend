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
import { ApiError, authApi } from "@/lib/api-client";
import { setEnrollmentFlow, setWebAuthnFlow } from "@/lib/auth-flow";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Sign in · Single Window ERP" }, { name: "description", content: "Sign in to your company workspace." }, { property: "og:title", content: "Sign in · Single Window ERP" }, { property: "og:description", content: "Sign in to your company workspace." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Login,
});

const schema = z
  .object({
    mode: z.enum(["owner", "employee"]),
    email: z.string().trim(),
    slug: z.string().trim().toLowerCase(),
    username: z.string().trim(),
    password: z.string().min(1, "Enter your password").max(128),
  })
  .superRefine((v, ctx) => {
    if (v.mode === "owner" && !z.string().email().safeParse(v.email).success) {
      ctx.addIssue({ code: "custom", path: ["email"], message: "Enter a valid email" });
    }
    if (v.mode === "employee") {
      if (v.slug.length < 1 || v.slug.length > 64) {
        ctx.addIssue({ code: "custom", path: ["slug"], message: "Enter your company slug" });
      }
      if (v.username.trim().length < 1 || v.username.trim().length > 64) {
        ctx.addIssue({ code: "custom", path: ["username"], message: "Enter your username" });
      }
    }
  });
type V = z.infer<typeof schema>;

function Login() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const form = useForm<V>({
    resolver: zodResolver(schema),
    defaultValues: { mode: "owner", email: "", slug: "", username: "", password: "" },
  });
  const mode = form.watch("mode");

  const submit = async (v: V) => {
    setErr(null);
    setBusy(true);
    try {
      const payload =
        v.mode === "owner"
          ? { email: v.email.toLowerCase(), password: v.password }
          : { companySlug: v.slug.toLowerCase(), username: v.username, password: v.password };

      const res = await authApi.login(payload);
      if (res.status === "WEBAUTHN_REQUIRED") {
        setWebAuthnFlow({
          authChallengeToken: res.authChallengeToken,
          authenticationOptions: res.authenticationOptions,
          expiresAt: res.expiresAt,
          user: res.user,
          identifier: v.mode === "owner" ? v.email.toLowerCase() : v.username,
          ...(v.mode === "employee" ? { companySlug: v.slug.toLowerCase() } : {}),
        });
        await navigate({ to: "/auth/$screen", params: { screen: "webauthn" } });
        return;
      }

      setEnrollmentFlow({
        enrollmentToken: res.enrollmentToken,
        registrationOptions: res.registrationOptions,
        expiresAt: res.expiresAt,
        user: res.user,
        onboardingRequired: true,
      });
      await navigate({ to: "/auth/$screen", params: { screen: "device-setup" } });
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.status === 403 && e.code === "DEVICE_PENDING_APPROVAL") {
          await navigate({ to: "/auth/$screen", params: { screen: "device-pending" } });
          return;
        }
        if (e.status === 403 && e.code === "DEVICE_REVOKED") {
          await navigate({ to: "/auth/$screen", params: { screen: "device-revoked" } });
          return;
        }
        if (e.status === 403 && e.code === "DEVICE_REJECTED") {
          await navigate({ to: "/auth/$screen", params: { screen: "device-rejected" } });
          return;
        }
        setErr(e.message);
      } else {
        setErr(e instanceof Error ? e.message : "Unable to sign in. Check that the backend server is reachable.");
      }
    } finally {
      setBusy(false);
    }
  };

  const txt = (name: "email" | "slug" | "username" | "password", label: string, type = "text", ac = "off", placeholder?: string) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input type={type} autoComplete={ac} placeholder={placeholder} {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <AuthLayout title="Sign in" description="Access your company workspace.">
      <Tabs
        value={mode}
        onValueChange={(v) => {
          form.setValue("mode", v as V["mode"]);
          form.clearErrors();
          setErr(null);
        }}
      >
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="owner">Owner / Admin</TabsTrigger>
          <TabsTrigger value="employee">Employee</TabsTrigger>
        </TabsList>
      </Tabs>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(submit)} className="mt-5 space-y-4" noValidate>
          {err && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{err}</AlertDescription>
            </Alert>
          )}
          {mode === "owner" ? (
            txt("email", "Work email", "email", "email", "owner@company.com")
          ) : (
            <>
              {txt("slug", "Company slug", "text", "organization", "precision-moulds")}
              {txt("username", "Username", "text", "username", "operator.name")}
            </>
          )}
          {txt("password", "Password", "password", "current-password")}
          <div className="flex items-center justify-between text-xs">
            <Link to="/auth/$screen" params={{ screen: "device-enroll" }} className="text-muted-foreground hover:text-primary hover:underline">
              Enroll a new device
            </Link>
            <Link to="/auth/$screen" params={{ screen: "forgot-password" }} className="text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? (
              <>
                <Spinner />
                Verifying…
              </>
            ) : (
              "Continue"
            )}
          </Button>
          <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <Fingerprint className="size-3.5" />
            Next step: confirm with your passkey or security key
          </p>
        </form>
      </Form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        New company?{" "}
        <Link to="/register" className="font-medium text-primary hover:underline">
          Register your company
        </Link>
      </p>
    </AuthLayout>
  );
}
