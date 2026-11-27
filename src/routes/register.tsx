import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { AuthLayout } from "@/components/auth/auth-layout";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/register")({
  head: () => ({ meta: [{ title: "Register Company · Single Window ERP" }, { name: "description", content: "Register your company and initial Owner." }, { property: "og:title", content: "Register Company · Single Window ERP" }, { property: "og:description", content: "Register your company and initial Owner." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Register,
});

const company = z.object({ name: z.string().trim().min(3, "Enter the company name"), slug: z.string().regex(/^[a-z0-9-]{3,40}$/, "3–40 lowercase letters, numbers or hyphens"), industry: z.string().trim().min(2, "Enter an industry"), phone: z.string().trim().min(8, "Enter a phone number") });
const owner = z.object({ fullName: z.string().trim().min(2, "Enter your full name"), email: z.string().email("Enter a valid email"), password: z.string().min(12, "At least 12 characters"), confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });
type C = z.infer<typeof company>; type O = z.infer<typeof owner>;

const STEPS = ["Company", "Initial Owner", "First device"];

function Steps({ at }: { at: number }) {
  return (
    <ol className="mb-6 flex items-center gap-2">{STEPS.map((s, i) => (
      <li key={s} className="flex flex-1 items-center gap-2 text-xs">
        <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border text-[11px] font-semibold", i < at ? "border-success bg-success text-success-foreground" : i === at ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground")}>{i < at ? <Check className="size-3" /> : i + 1}</span>
        <span className={cn("truncate", i === at ? "font-medium" : "text-muted-foreground")}>{s}</span>
      </li>))}</ol>
  );
}

function Register() {
  const [step, setStep] = useState(0);
  const navigate = useNavigate();
  const cf = useForm<C>({ resolver: zodResolver(company), defaultValues: { name: "", slug: "", industry: "", phone: "" } });
  const of = useForm<O>({ resolver: zodResolver(owner), defaultValues: { fullName: "", email: "", password: "", confirm: "" } });
  return (
    <AuthLayout title={step === 0 ? "Register your company" : "Create the initial Owner"} description={step === 0 ? "Each company gets an isolated workspace." : "The Owner governs Admins, devices and company settings."}>
      <Steps at={step} />
      {step === 0 ? (
        <Form {...cf}><form onSubmit={cf.handleSubmit(() => setStep(1))} className="space-y-4">
          <FormField control={cf.control} name="name" render={({ field }) => <FormItem><FormLabel>Company name</FormLabel><FormControl><Input {...field} onChange={(e) => { field.onChange(e); if (!cf.getFieldState("slug").isDirty) cf.setValue("slug", e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40)); }} /></FormControl><FormMessage /></FormItem>} />
          <FormField control={cf.control} name="slug" render={({ field }) => <FormItem><FormLabel>Company slug</FormLabel><FormControl><Input className="font-mono" {...field} /></FormControl><FormDescription>Employees use this to sign in. It cannot be changed later.</FormDescription><FormMessage /></FormItem>} />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField control={cf.control} name="industry" render={({ field }) => <FormItem><FormLabel>Industry</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>} />
            <FormField control={cf.control} name="phone" render={({ field }) => <FormItem><FormLabel>Phone</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>} />
          </div>
          <Button type="submit" className="w-full">Continue</Button>
        </form></Form>
      ) : (
        <Form {...of}><form onSubmit={of.handleSubmit(() => navigate({ to: "/auth/$screen", params: { screen: "device-setup" } }))} className="space-y-4">
          {(["fullName", "email", "password", "confirm"] as const).map((n) => (
            <FormField key={n} control={of.control} name={n} render={({ field }) => <FormItem><FormLabel>{{ fullName: "Full name", email: "Email", password: "Password", confirm: "Confirm password" }[n]}</FormLabel><FormControl><Input type={n === "password" || n === "confirm" ? "password" : n === "email" ? "email" : "text"} {...field} /></FormControl><FormMessage /></FormItem>} />
          ))}
          <div className="flex gap-2"><Button type="button" variant="outline" onClick={() => setStep(0)}>Back</Button><Button type="submit" className="flex-1">Create Owner & set up device</Button></div>
        </form></Form>
      )}
      <p className="mt-6 text-center text-sm text-muted-foreground">Already registered? <Link to="/login" className="font-medium text-primary hover:underline">Sign in</Link></p>
    </AuthLayout>
  );
}
