import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { AuthLayout } from "@/components/auth/auth-layout";
import { Spinner } from "@/components/common/states";
import { ApiError, authApi } from "@/lib/api-client";
import { setEnrollmentFlow } from "@/lib/auth-flow";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/register")({
  head: () => ({ meta: [{ title: "Register Company · Single Window ERP" }, { name: "description", content: "Register your company and initial Owner." }, { property: "og:title", content: "Register Company · Single Window ERP" }, { property: "og:description", content: "Register your company and initial Owner." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Register,
});

const optionalTrimmed = (min: number, max: number, label: string) =>
  z.string().trim().refine((v) => v === "" || (v.length >= min && v.length <= max), {
    message: `${label} must be between ${min} and ${max} characters`,
  });

const companySchema = z.object({
  companyName: z.string().trim().min(2, "Enter the company name (2–150 chars)").max(150),
  companySlug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "2–64 lowercase letters, numbers or hyphens")
    .max(64)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and single hyphens only"),
  industry: optionalTrimmed(1, 100, "Industry"),
  phone: optionalTrimmed(5, 30, "Phone"),
  companyEmail: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => v === "" || z.string().email().safeParse(v).success, {
      message: "Enter a valid company email",
    }),
  address: optionalTrimmed(1, 300, "Address"),
});

const ownerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name").max(120),
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    password: z.string().min(8, "At least 8 characters").max(128),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });

type CompanyValues = z.infer<typeof companySchema>;
type OwnerValues = z.infer<typeof ownerSchema>;

const STEPS = ["Company", "Initial Owner", "First device"];

function Steps({ at }: { at: number }) {
  return (
    <ol className="mb-6 flex items-center gap-2">
      {STEPS.map((s, i) => (
        <li key={s} className="flex flex-1 items-center gap-2 text-xs">
          <span
            className={cn(
              "grid size-6 shrink-0 place-items-center rounded-full border text-[11px] font-semibold",
              i < at
                ? "border-success bg-success text-success-foreground"
                : i === at
                  ? "border-primary bg-primary text-primary-foreground"
                  : "text-muted-foreground",
            )}
          >
            {i < at ? <Check className="size-3" /> : i + 1}
          </span>
          <span className={cn("truncate", i === at ? "font-medium" : "text-muted-foreground")}>{s}</span>
        </li>
      ))}
    </ol>
  );
}

function Register() {
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const navigate = useNavigate();

  const cf = useForm<CompanyValues>({
    resolver: zodResolver(companySchema),
    defaultValues: { companyName: "", companySlug: "", industry: "", phone: "", companyEmail: "", address: "" },
  });
  const of = useForm<OwnerValues>({
    resolver: zodResolver(ownerSchema),
    defaultValues: { fullName: "", email: "", password: "", confirm: "" },
  });

  const submitAll = async (ownerValues: OwnerValues) => {
    setErr(null);
    setBusy(true);
    const c = cf.getValues();
    try {
      const res = await authApi.register({
        companyName: c.companyName,
        companySlug: c.companySlug,
        ...(c.industry ? { industry: c.industry } : {}),
        ...(c.address ? { address: c.address } : {}),
        ...(c.phone ? { phone: c.phone } : {}),
        ...(c.companyEmail ? { companyEmail: c.companyEmail } : {}),
        fullName: ownerValues.fullName,
        email: ownerValues.email,
        password: ownerValues.password,
      });

      setEnrollmentFlow({
        enrollmentToken: res.enrollmentToken,
        registrationOptions: res.registrationOptions,
        expiresAt: res.expiresAt,
        user: res.user,
        company: res.company,
        onboardingRequired: res.onboardingRequired,
      });
      await navigate({ to: "/auth/$screen", params: { screen: "device-setup" } });
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.fieldErrors?.length) {
          for (const f of e.fieldErrors) {
            if (f.path === "companyName" || f.path === "companySlug" || f.path === "industry" || f.path === "phone" || f.path === "companyEmail" || f.path === "address") {
              cf.setError(f.path, { message: f.message });
              setStep(0);
            } else if (f.path === "fullName" || f.path === "email" || f.path === "password") {
              of.setError(f.path, { message: f.message });
            }
          }
        }
        setErr(e.message);
      } else {
        setErr(e instanceof Error ? e.message : "Registration failed. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title={step === 0 ? "Register your company" : "Create the initial Owner"}
      description={
        step === 0
          ? "Each company gets an isolated workspace."
          : "The Owner governs Admins, devices and company settings."
      }
    >
      <Steps at={step} />
      {err && (
        <Alert variant="destructive" className="mb-4">
          <AlertCircle className="size-4" />
          <AlertDescription>{err}</AlertDescription>
        </Alert>
      )}
      {step === 0 ? (
        <Form {...cf}>
          <form onSubmit={cf.handleSubmit(() => { setErr(null); setStep(1); })} className="space-y-4">
            <FormField
              control={cf.control}
              name="companyName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Company name</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      onChange={(e) => {
                        field.onChange(e);
                        if (!cf.getFieldState("companySlug").isDirty) {
                          cf.setValue(
                            "companySlug",
                            e.target.value
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, "-")
                              .replace(/^-|-$/g, "")
                              .slice(0, 64),
                          );
                        }
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={cf.control}
              name="companySlug"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Company slug</FormLabel>
                  <FormControl>
                    <Input className="font-mono" {...field} />
                  </FormControl>
                  <FormDescription>Employees use this to sign in. It cannot be changed later.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={cf.control}
                name="industry"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Industry <span className="text-xs font-normal text-muted-foreground">(optional)</span></FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={cf.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone <span className="text-xs font-normal text-muted-foreground">(optional)</span></FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={cf.control}
                name="companyEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Company email <span className="text-xs font-normal text-muted-foreground">(optional)</span></FormLabel>
                    <FormControl>
                      <Input type="email" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={cf.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address <span className="text-xs font-normal text-muted-foreground">(optional)</span></FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <Button type="submit" className="w-full">Continue</Button>
          </form>
        </Form>
      ) : (
        <Form {...of}>
          <form onSubmit={of.handleSubmit(submitAll)} className="space-y-4">
            {(["fullName", "email", "password", "confirm"] as const).map((n) => (
              <FormField
                key={n}
                control={of.control}
                name={n}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {{ fullName: "Full name", email: "Owner email", password: "Password", confirm: "Confirm password" }[n]}
                    </FormLabel>
                    <FormControl>
                      <Input
                        type={n === "password" || n === "confirm" ? "password" : n === "email" ? "email" : "text"}
                        autoComplete={n === "email" ? "email" : n === "password" || n === "confirm" ? "new-password" : "name"}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
            <div className="flex gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={() => setStep(0)}>
                Back
              </Button>
              <Button type="submit" className="flex-1" disabled={busy}>
                {busy ? (
                  <>
                    <Spinner />
                    Creating company…
                  </>
                ) : (
                  "Create Owner & set up device"
                )}
              </Button>
            </div>
          </form>
        </Form>
      )}
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already registered?{" "}
        <Link to="/login" className="font-medium text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
