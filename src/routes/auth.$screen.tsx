import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import type { ComponentType } from "react";
import { AuthLayout, FutureBadge } from "@/components/auth/auth-layout";
import { DeviceEnroll, DevicePending, DeviceRejected, DeviceRevoked, DeviceSetup, SessionExpired, UnauthorizedScreen, WebAuthn } from "@/components/auth/device-screens";
import { ForgotPassword, OwnerRecovery, RecoveryCodes, ResetPassword } from "@/components/auth/future-screens";

const SCREENS: Record<string, { title: string; description: string; C: ComponentType; future?: boolean }> = {
  "device-setup": { title: "Set up your first device", description: "Register a passkey or security key to protect the Owner account.", C: DeviceSetup },
  webauthn: { title: "Confirm it’s you", description: "Use the passkey or security key registered for this account.", C: WebAuthn },
  "device-enroll": { title: "Enroll an additional device", description: "Register a new credential for your account.", C: DeviceEnroll },
  "device-pending": { title: "Device awaiting approval", description: "Your company Owner has been notified.", C: DevicePending },
  "device-rejected": { title: "Device rejected", description: "This credential was not approved.", C: DeviceRejected },
  "device-revoked": { title: "Device access revoked", description: "This credential can no longer sign in.", C: DeviceRevoked },
  "session-expired": { title: "Session expired", description: "Please sign in again to continue.", C: SessionExpired },
  unauthorized: { title: "Unauthorized access", description: "You don’t have access to this area.", C: UnauthorizedScreen },
  "forgot-password": { title: "Forgot password", description: "We’ll email you a reset link.", C: ForgotPassword, future: true },
  "reset-password": { title: "Reset password", description: "Choose a new password for your account.", C: ResetPassword, future: true },
  "recovery-codes": { title: "Recovery codes", description: "Backup codes for Owner account recovery.", C: RecoveryCodes, future: true },
  "owner-recovery": { title: "Owner device recovery", description: "Regain access when all Owner devices are lost.", C: OwnerRecovery, future: true },
};

export const Route = createFileRoute("/auth/$screen")({
  loader: ({ params }) => { const s = SCREENS[params.screen]; if (!s) throw notFound(); return { title: s.title, description: s.description }; },
  head: ({ loaderData }) => {
    const t = `${loaderData?.title ?? "Account"} · Single Window ERP`;
    const d = loaderData?.description ?? "Single Window ERP account";
    return { meta: [{ title: t }, { name: "description", content: d }, { property: "og:title", content: t }, { property: "og:description", content: d }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] };
  },
  component: Screen,
  notFoundComponent: () => <div className="grid min-h-screen place-items-center text-sm">Page not found. <Link to="/login" className="text-primary underline">Sign in</Link></div>,
  errorComponent: () => <div className="grid min-h-screen place-items-center text-sm">This page didn’t load.</div>,
});

function Screen() {
  const { screen } = Route.useParams();
  const s = SCREENS[screen];
  if (!s) return null;
  return <AuthLayout title={s.title} description={s.description} {...(s.future ? { badge: <FutureBadge /> } : {})}><s.C /></AuthLayout>;
}
