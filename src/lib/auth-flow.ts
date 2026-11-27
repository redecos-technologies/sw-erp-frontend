import type {
  AuthUserSummary,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
} from "@/types/api";

export interface EnrollmentFlowState {
  enrollmentToken: string;
  registrationOptions: PublicKeyCredentialCreationOptionsJSON;
  expiresAt: string;
  user: AuthUserSummary;
  company?: { id: string; name: string; slug: string } | undefined;
  onboardingRequired?: boolean | undefined;
  deviceName?: string | undefined;
}

export interface WebAuthnFlowState {
  authChallengeToken: string;
  authenticationOptions: PublicKeyCredentialRequestOptionsJSON;
  expiresAt: string;
  user: AuthUserSummary;
  identifier: string;
  companySlug?: string | undefined;
}

export interface PendingDeviceFlowState {
  deviceName: string;
  registeredAt: string;
  userName?: string | undefined;
}

const KEY_ENROLLMENT = "swerp.flow.enrollment";
const KEY_WEBAUTHN = "swerp.flow.webauthn";
const KEY_PENDING = "swerp.flow.pending";

function writeSession<T>(key: string, value: T | null) {
  if (typeof window === "undefined") return;
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function readSession<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function setEnrollmentFlow(state: EnrollmentFlowState | null) {
  writeSession(KEY_ENROLLMENT, state);
}

export function getEnrollmentFlow(): EnrollmentFlowState | null {
  return readSession<EnrollmentFlowState>(KEY_ENROLLMENT);
}

export function setWebAuthnFlow(state: WebAuthnFlowState | null) {
  writeSession(KEY_WEBAUTHN, state);
}

export function getWebAuthnFlow(): WebAuthnFlowState | null {
  return readSession<WebAuthnFlowState>(KEY_WEBAUTHN);
}

export function setPendingDeviceFlow(state: PendingDeviceFlowState | null) {
  writeSession(KEY_PENDING, state);
}

export function getPendingDeviceFlow(): PendingDeviceFlowState | null {
  return readSession<PendingDeviceFlowState>(KEY_PENDING);
}

export function clearAllAuthFlows() {
  writeSession(KEY_ENROLLMENT, null);
  writeSession(KEY_WEBAUTHN, null);
  writeSession(KEY_PENDING, null);
}

