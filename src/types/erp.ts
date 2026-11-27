export type Role = "owner" | "admin" | "planner" | "shopfloor" | "qc" | "dispatch";

export type ActivityStatus = "scheduled" | "in_progress" | "completed" | "delayed" | "pending_approval";
export type Priority = "critical" | "high" | "medium" | "low";
export type ActivityType =
  | "machining" | "setup" | "planning" | "inspection" | "rework"
  | "invoice" | "dispatch" | "payment" | "approval" | "maintenance";

export interface ActivityHistory { at: string; by: string; note: string }

export interface Activity {
  id: string;
  date: string; // yyyy-MM-dd
  time: string; // HH:mm
  title: string;
  type: ActivityType;
  workOrder: string;
  part: string;
  batch: string;
  machine: string;
  employee: string;
  priority: Priority;
  durationMin: number;
  status: ActivityStatus;
  roles: Role[];
  instructions: string;
  history: ActivityHistory[];
}

export type AccountStatus = "ACTIVE" | "INACTIVE" | "LOCKED";
export interface ErpUser {
  id: string;
  fullName: string;
  login: string;
  email?: string | null | undefined;
  username?: string | null | undefined;
  role: Role;
  status: AccountStatus;
  createdAt: string;
  lastLogin: string | null;
  department?: string | undefined;
  phone?: string | undefined;
}

export type DeviceStatus = "PENDING" | "APPROVED" | "REJECTED" | "REVOKED";
export interface Device {
  id: string;
  name: string;
  userId: string;
  userName: string;
  role: Role;
  registeredAt: string;
  lastUsedAt: string | null;
  status: DeviceStatus;
  trustedOnboarding: boolean;
  authenticator: string;
  platform?: string | undefined;
  credentialId?: string | undefined;
  counter?: number | undefined;
  credentialBackedUp?: boolean | undefined;
  transports?: string[] | undefined;
  approvedAt?: string | null | undefined;
  rejectedAt?: string | null | undefined;
  revokedAt?: string | null | undefined;
}

export interface Session {
  id: string;
  deviceId?: string | undefined;
  device: string;
  browser?: string | undefined;
  userAgent: string;
  ip: string;
  createdAt: string;
  lastActivity: string;
  expiresAt: string;
  status: "ACTIVE" | "EXPIRED" | "REVOKED";
  current: boolean;
  location?: string | undefined;
  authenticatorType?: string | undefined;
  deviceStatus?: DeviceStatus | undefined;
}

export interface Machine { id: string; name: string; type: string; status: "RUNNING" | "IDLE" | "SETUP" | "MAINTENANCE"; utilization: number }
export interface WorkOrder {
  id: string; customer: string; title: string; parts: number; qty: number; due: string;
  status: "AWAITING_PLANNING" | "PLANNED" | "IN_PRODUCTION" | "QC" | "COMPLETED" | "DELAYED"; progress: number; value: number;
}
