import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from "@/types/api";

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential !== "undefined" &&
    typeof navigator !== "undefined" &&
    typeof navigator.credentials !== "undefined" &&
    typeof navigator.credentials.create === "function" &&
    typeof navigator.credentials.get === "function"
  );
}

export function base64UrlToUint8Array(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = base64url.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const base64 = padded + "=".repeat(padLen);
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function arrayBufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function formatWebAuthnError(err: unknown): Error {
  if (err instanceof DOMException) {
    switch (err.name) {
      case "NotAllowedError":
        return new Error("Passkey verification was cancelled or timed out. Please try again.");
      case "InvalidStateError":
        return new Error("This authenticator is already registered for your account.");
      case "SecurityError":
        return new Error("WebAuthn requires a secure origin (HTTPS or localhost matching the server RP ID).");
      case "NotSupportedError":
        return new Error("This browser or device does not support the requested passkey algorithm.");
      default:
        return new Error(err.message || "Authenticator interaction failed.");
    }
  }
  return err instanceof Error ? err : new Error("Authenticator interaction failed.");
}

export async function startWebAuthnRegistration(
  options: PublicKeyCredentialCreationOptionsJSON,
): Promise<RegistrationResponseJSON> {
  if (!isWebAuthnSupported()) {
    throw new Error("WebAuthn passkeys are not supported in this browser.");
  }

  const publicKey: PublicKeyCredentialCreationOptions = {
    challenge: base64UrlToUint8Array(options.challenge),
    rp: options.rp,
    user: {
      id: base64UrlToUint8Array(options.user.id),
      name: options.user.name,
      displayName: options.user.displayName,
    },
    pubKeyCredParams:
      options.pubKeyCredParams.length > 0
        ? options.pubKeyCredParams
        : [
            { alg: -7, type: "public-key" },
            { alg: -257, type: "public-key" },
          ],
    ...(options.timeout !== undefined ? { timeout: options.timeout } : {}),
    ...(options.attestation !== undefined ? { attestation: options.attestation } : {}),
    ...(options.authenticatorSelection !== undefined
      ? { authenticatorSelection: options.authenticatorSelection }
      : {}),
    ...(options.extensions !== undefined ? { extensions: options.extensions } : {}),
    ...(options.excludeCredentials
      ? {
          excludeCredentials: options.excludeCredentials.map((c) => ({
            id: base64UrlToUint8Array(c.id),
            type: c.type,
            ...(c.transports ? { transports: c.transports as AuthenticatorTransport[] } : {}),
          })),
        }
      : {}),
  };

  let credential: Credential | null;
  try {
    credential = await navigator.credentials.create({ publicKey });
  } catch (err) {
    throw formatWebAuthnError(err);
  }

  if (!(credential instanceof PublicKeyCredential)) {
    throw new Error("No credential was returned by the authenticator.");
  }

  const attestation = credential.response as AuthenticatorAttestationResponse;
  const transports =
    typeof attestation.getTransports === "function" ? attestation.getTransports() : undefined;

  return {
    id: credential.id,
    rawId: arrayBufferToBase64Url(credential.rawId),
    type: "public-key",
    ...(credential.authenticatorAttachment
      ? { authenticatorAttachment: credential.authenticatorAttachment }
      : {}),
    clientExtensionResults: credential.getClientExtensionResults(),
    response: {
      clientDataJSON: arrayBufferToBase64Url(attestation.clientDataJSON),
      attestationObject: arrayBufferToBase64Url(attestation.attestationObject),
      ...(transports && transports.length > 0 ? { transports } : {}),
    },
  };
}

export async function startWebAuthnAuthentication(
  options: PublicKeyCredentialRequestOptionsJSON,
): Promise<AuthenticationResponseJSON> {
  if (!isWebAuthnSupported()) {
    throw new Error("WebAuthn passkeys are not supported in this browser.");
  }

  const publicKey: PublicKeyCredentialRequestOptions = {
    challenge: base64UrlToUint8Array(options.challenge),
    ...(options.rpId !== undefined ? { rpId: options.rpId } : {}),
    ...(options.timeout !== undefined ? { timeout: options.timeout } : {}),
    ...(options.userVerification !== undefined ? { userVerification: options.userVerification } : {}),
    ...(options.extensions !== undefined ? { extensions: options.extensions } : {}),
    ...(options.allowCredentials
      ? {
          allowCredentials: options.allowCredentials.map((c) => ({
            id: base64UrlToUint8Array(c.id),
            type: c.type,
            ...(c.transports ? { transports: c.transports as AuthenticatorTransport[] } : {}),
          })),
        }
      : {}),
  };

  let credential: Credential | null;
  try {
    credential = await navigator.credentials.get({ publicKey });
  } catch (err) {
    throw formatWebAuthnError(err);
  }

  if (!(credential instanceof PublicKeyCredential)) {
    throw new Error("No assertion was returned by the authenticator.");
  }

  const assertion = credential.response as AuthenticatorAssertionResponse;
  const userHandle = assertion.userHandle
    ? arrayBufferToBase64Url(assertion.userHandle)
    : undefined;

  return {
    id: credential.id,
    rawId: arrayBufferToBase64Url(credential.rawId),
    type: "public-key",
    ...(credential.authenticatorAttachment
      ? { authenticatorAttachment: credential.authenticatorAttachment }
      : {}),
    clientExtensionResults: credential.getClientExtensionResults(),
    response: {
      clientDataJSON: arrayBufferToBase64Url(assertion.clientDataJSON),
      authenticatorData: arrayBufferToBase64Url(assertion.authenticatorData),
      signature: arrayBufferToBase64Url(assertion.signature),
      ...(userHandle !== undefined ? { userHandle } : {}),
    },
  };
}

