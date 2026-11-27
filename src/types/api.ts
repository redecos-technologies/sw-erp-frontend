import type { Device, DeviceStatus, ErpUser, Role, Session } from "@/types/erp";

export type RoleId = 1 | 2 | 3 | 4 | 5 | 6;

const ROLE_BY_ID: Record<RoleId, Role> = {
  1: "owner",
  2: "admin",
  3: "planner",
  4: "shopfloor",
  5: "qc",
  6: "dispatch",
};

const ID_BY_ROLE: Record<Role, RoleId> = {
  owner: 1,
  admin: 2,
  planner: 3,
  shopfloor: 4,
  qc: 5,
  dispatch: 6,
};

export function roleIdToRole(roleId: number): Role {
  return ROLE_BY_ID[roleId as RoleId] ?? "shopfloor";
}

export function roleToRoleId(role: Role): RoleId {
  return ID_BY_ROLE[role];
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  message?: string;
  data: T;
}

export interface ApiValidationDetail {
  path: string;
  message: string;
}

export interface ApiErrorEnvelope {
  success: false;
  error: {
    message: string;
    details?: { code?: string; [key: string]: unknown } | ApiValidationDetail[];
  };
}

export interface WebAuthnCredentialDescriptorJSON {
  id: string;
  type: "public-key";
  transports?: string[];
}

export interface PublicKeyCredentialCreationOptionsJSON {
  challenge: string;
  rp: { name: string; id?: string };
  user: { id: string; name: string; displayName: string };
  pubKeyCredParams: Array<{ alg: number; type: "public-key" }>;
  timeout?: number;
  attestation?: AttestationConveyancePreference;
  excludeCredentials?: WebAuthnCredentialDescriptorJSON[];
  authenticatorSelection?: AuthenticatorSelectionCriteria;
  extensions?: AuthenticationExtensionsClientInputs;
}

export interface PublicKeyCredentialRequestOptionsJSON {
  challenge: string;
  rpId?: string;
  timeout?: number;
  userVerification?: UserVerificationRequirement;
  allowCredentials?: WebAuthnCredentialDescriptorJSON[];
  extensions?: AuthenticationExtensionsClientInputs;
}

export interface RegistrationResponseJSON {
  id: string;
  rawId: string;
  type: "public-key";
  authenticatorAttachment?: string;
  clientExtensionResults: AuthenticationExtensionsClientOutputs;
  response: {
    clientDataJSON: string;
    attestationObject: string;
    transports?: string[];
  };
}

export interface AuthenticationResponseJSON {
  id: string;
  rawId: string;
  type: "public-key";
  authenticatorAttachment?: string;
  clientExtensionResults: AuthenticationExtensionsClientOutputs;
  response: {
    clientDataJSON: string;
    authenticatorData: string;
    signature: string;
    userHandle?: string;
  };
}

export interface AuthUserSummary {
  id: string;
  fullName: string;
  roleId: RoleId;
  email?: string;
}

export interface AuthMeDto {
  id: string;
  email: string | null;
  companyId: string;
  roleId: RoleId;
  permissions: string[];
  deviceId: string;
  sessionId: string;
}

export interface RegisterCompanyRequest {
  companyName: string;
  companySlug: string;
  industry?: string;
  address?: string;
  phone?: string;
  companyEmail?: string;
  fullName: string;
  email: string;
  password: string;
}

export interface RegisterCompanyResponse {
  status: "DEVICE_ENROLLMENT_REQUIRED";
  onboardingRequired: true;
  enrollmentToken: string;
  registrationOptions: PublicKeyCredentialCreationOptionsJSON;
  expiresAt: string;
  company: {
    id: string;
    name: string;
    slug: string;
  };
  user: {
    id: string;
    fullName: string;
    email: string;
    roleId: 1;
  };
}

export type LoginRequest =
  | { email: string; password: string }
  | { companySlug: string; username: string; password: string };

export type LoginResponse =
  | {
      status: "WEBAUTHN_REQUIRED";
      authChallengeToken: string;
      authenticationOptions: PublicKeyCredentialRequestOptionsJSON;
      expiresAt: string;
      user: AuthUserSummary;
    }
  | {
      status: "DEVICE_REGISTRATION_REQUIRED";
      enrollmentToken: string;
      registrationOptions: PublicKeyCredentialCreationOptionsJSON;
      expiresAt: string;
      user: AuthUserSummary;
    };

export interface RefreshResponse {
  accessToken: string;
  expiresIn: number;
  sessionId: string;
  deviceId: string;
  user: AuthUserSummary;
}

export interface LogoutResponse {
  loggedOut: boolean;
}

export interface LogoutAllResponse {
  loggedOutAll: boolean;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface ChangePasswordResponse {
  changed: boolean;
}

export type EnrollmentSessionRequest =
  | { email: string; password: string; deviceName?: string }
  | { companySlug: string; username: string; password: string; deviceName?: string };

export interface EnrollmentSessionResponse {
  status: "DEVICE_ENROLLMENT_REQUIRED";
  enrollmentToken: string;
  registrationOptions: PublicKeyCredentialCreationOptionsJSON;
  expiresAt: string;
  user: AuthUserSummary;
}

export interface RegistrationOptionsRequest {
  deviceName?: string;
}

export interface RegistrationOptionsResponse {
  options: PublicKeyCredentialCreationOptionsJSON;
  challengeType: "ONBOARDING_REGISTRATION" | "DEVICE_REGISTRATION";
  expiresAt: string;
}

export interface RegistrationVerifyRequest {
  deviceName?: string;
  response: RegistrationResponseJSON;
}

export interface DeviceUserDto {
  id: string;
  fullName: string;
  email: string | null;
  username: string | null;
  roleId: RoleId;
  isActive: boolean;
}

export interface DeviceSummaryDto {
  id: string;
  companyId: string;
  userId: string;
  credentialId: string;
  counter: number;
  deviceName: string;
  authenticatorType: string;
  credentialBackedUp: boolean;
  transports: string[];
  status: DeviceStatus;
  trustedViaOnboarding: boolean;
  approvedBy: string | null;
  approvedAt: string | null;
  rejectedBy: string | null;
  rejectedAt: string | null;
  revokedBy: string | null;
  revokedAt: string | null;
  registeredAt: string;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
  user: DeviceUserDto;
}

export type RegistrationVerifyResponse =
  | {
      status: "APPROVED";
      trustedViaOnboarding: true;
      device: DeviceSummaryDto;
      accessToken: string;
      expiresIn: number;
      sessionId: string;
      user: AuthUserSummary;
    }
  | {
      status: "PENDING";
      trustedViaOnboarding: false;
      device: DeviceSummaryDto;
    };

export interface AuthenticationOptionsResponse {
  options: PublicKeyCredentialRequestOptionsJSON;
  expiresAt: string;
}

export interface AuthenticationVerifyRequest {
  response: AuthenticationResponseJSON;
}

export interface AuthenticationVerifyResponse {
  accessToken: string;
  expiresIn: number;
  sessionId: string;
  deviceId: string;
  user: AuthUserSummary;
}

export interface ListDevicesQuery {
  status?: DeviceStatus;
  userId?: string;
}

export interface SessionDto {
  id: string;
  deviceId: string;
  status: "ACTIVE" | "EXPIRED" | "REVOKED";
  userAgent: string | null;
  ipAddress: string | null;
  lastActivityAt: string;
  expiresAt: string;
  createdAt: string;
  isCurrent: boolean;
  device: {
    id: string;
    deviceName: string;
    authenticatorType: string;
    status: DeviceStatus;
  };
}

export interface RevokeSessionResponse {
  revokedSessionId: string;
  isCurrentSession: boolean;
}

export interface CompanyDto {
  id: string;
  name: string;
  slug: string;
  industry: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateCompanyRequest {
  name?: string;
  industry?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface UserPublicRecord {
  id: string;
  companyId: string;
  roleId: RoleId;
  email: string | null;
  username: string | null;
  fullName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type CreateUserRequest =
  | { roleId: 2; fullName: string; email: string; password: string }
  | { roleId: 3 | 4 | 5 | 6; fullName: string; username: string; password: string };

export interface UpdateUserRoleRequest {
  roleId: RoleId;
  email?: string;
  username?: string;
}

export interface TransferOwnershipRequest {
  newOwnerId: string;
  newOwnerEmail: string;
}

export interface TransferOwnershipResponse {
  previousOwnerId: string;
  newOwnerId: string;
  roleId: 1;
}

export function mapUserRecordToErpUser(u: UserPublicRecord): ErpUser {
  return {
    id: u.id,
    fullName: u.fullName,
    login: u.email ?? u.username ?? u.id,
    email: u.email,
    username: u.username,
    role: roleIdToRole(u.roleId),
    status: u.isActive ? "ACTIVE" : "INACTIVE",
    createdAt: u.createdAt,
    lastLogin: u.lastLoginAt,
  };
}

export function mapDeviceDtoToDevice(d: DeviceSummaryDto): Device {
  const transportsLabel = d.transports.length > 0 ? ` (${d.transports.join(", ")})` : "";
  return {
    id: d.id,
    name: d.deviceName,
    userId: d.userId,
    userName: d.user.fullName,
    role: roleIdToRole(d.user.roleId),
    registeredAt: d.registeredAt,
    lastUsedAt: d.lastUsedAt,
    status: d.status,
    trustedOnboarding: d.trustedViaOnboarding,
    authenticator: `${d.authenticatorType}${transportsLabel}`,
    credentialId: d.credentialId,
    counter: d.counter,
    credentialBackedUp: d.credentialBackedUp,
    transports: d.transports,
    approvedAt: d.approvedAt,
    rejectedAt: d.rejectedAt,
    revokedAt: d.revokedAt,
  };
}

function summarizeUserAgent(ua: string | null): string {
  if (!ua) return "Unknown client";
  if (/Edg\//i.test(ua)) return "Edge";
  if (/Chrome\//i.test(ua)) return "Chrome";
  if (/Firefox\//i.test(ua)) return "Firefox";
  if (/Safari\//i.test(ua)) return "Safari";
  return "Browser";
}

export function mapSessionDtoToSession(s: SessionDto): Session {
  return {
    id: s.id,
    deviceId: s.deviceId,
    device: s.device.deviceName,
    browser: summarizeUserAgent(s.userAgent),
    userAgent: s.userAgent ?? "Not recorded",
    ip: s.ipAddress ?? "—",
    createdAt: s.createdAt,
    lastActivity: s.lastActivityAt,
    expiresAt: s.expiresAt,
    status: s.status,
    current: s.isCurrent,
    authenticatorType: s.device.authenticatorType,
    deviceStatus: s.device.status,
  };
}

