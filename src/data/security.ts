import type { Device, ErpUser, Session } from "@/types/erp";

export const USERS: ErpUser[] = [
  { id: "USR-001", fullName: "Rajesh Menon", login: "rajesh@precisioncnc.in", role: "owner", status: "ACTIVE", createdAt: "2026-01-12", lastLogin: "2026-11-27T08:12:00", department: "Management", phone: "+91 98470 12345" },
  { id: "USR-002", fullName: "Priya Nair", login: "priya@precisioncnc.in", role: "admin", status: "ACTIVE", createdAt: "2026-01-14", lastLogin: "2026-11-27T07:58:00", department: "Operations", phone: "+91 98470 22311" },
  { id: "USR-003", fullName: "Kiran Das", login: "kiran@precisioncnc.in", role: "admin", status: "INACTIVE", createdAt: "2026-02-03", lastLogin: "2026-09-18T16:40:00", department: "Operations", phone: "+91 98470 33410" },
  { id: "USR-004", fullName: "Arun Kumar", login: "arun.kumar", role: "planner", status: "ACTIVE", createdAt: "2026-01-20", lastLogin: "2026-11-27T06:05:00", department: "CAM Programming", phone: "+91 98470 44120" },
  { id: "USR-005", fullName: "Suresh Pillai", login: "suresh.p", role: "shopfloor", status: "ACTIVE", createdAt: "2026-01-22", lastLogin: "2026-11-27T05:52:00", department: "Shop Floor · Shift A", phone: "+91 98470 55021" },
  { id: "USR-006", fullName: "Manoj Thomas", login: "manoj.t", role: "shopfloor", status: "ACTIVE", createdAt: "2026-02-10", lastLogin: "2026-11-26T21:47:00", department: "Shop Floor · Shift B", phone: "+91 98470 66510" },
  { id: "USR-007", fullName: "Deepa Varghese", login: "deepa.v", role: "qc", status: "ACTIVE", createdAt: "2026-01-25", lastLogin: "2026-11-27T07:31:00", department: "Quality Assurance", phone: "+91 98470 77230" },
  { id: "USR-008", fullName: "Vikram Shetty", login: "vikram.s", role: "dispatch", status: "ACTIVE", createdAt: "2026-02-01", lastLogin: "2026-11-27T09:02:00", department: "Commercial", phone: "+91 98470 88140" },
  { id: "USR-009", fullName: "Anil Joseph", login: "anil.j", role: "shopfloor", status: "LOCKED", createdAt: "2026-03-15", lastLogin: "2026-11-20T14:11:00", department: "Shop Floor · Shift A", phone: "+91 98470 99312" },
];

export const DEVICES: Device[] = [
  { id: "DEV-001", name: "Rajesh's MacBook Pro", userId: "USR-001", userName: "Rajesh Menon", role: "owner", registeredAt: "2026-01-12T10:04:00", lastUsedAt: "2026-11-27T08:12:00", status: "APPROVED", trustedOnboarding: true, authenticator: "Touch ID (platform)", platform: "macOS · Chrome 131" },
  { id: "DEV-002", name: "Ops Office Desktop", userId: "USR-002", userName: "Priya Nair", role: "admin", registeredAt: "2026-01-14T11:20:00", lastUsedAt: "2026-11-27T07:58:00", status: "APPROVED", trustedOnboarding: false, authenticator: "Windows Hello", platform: "Windows 11 · Edge 131" },
  { id: "DEV-003", name: "CAM Workstation 02", userId: "USR-004", userName: "Arun Kumar", role: "planner", registeredAt: "2026-01-20T09:15:00", lastUsedAt: "2026-11-27T06:05:00", status: "APPROVED", trustedOnboarding: false, authenticator: "YubiKey 5 NFC", platform: "Windows 11 · Chrome 131" },
  { id: "DEV-004", name: "Shop Floor Kiosk A", userId: "USR-005", userName: "Suresh Pillai", role: "shopfloor", registeredAt: "2026-11-26T15:42:00", lastUsedAt: "2026-11-26T15:42:00", status: "PENDING", trustedOnboarding: false, authenticator: "Security key", platform: "Android 14 · Chrome" },
  { id: "DEV-005", name: "QC Lab Tablet", userId: "USR-007", userName: "Deepa Varghese", role: "qc", registeredAt: "2026-11-27T07:20:00", lastUsedAt: "2026-11-27T07:20:00", status: "PENDING", trustedOnboarding: false, authenticator: "Android passkey", platform: "Android 15 · Chrome" },
  { id: "DEV-006", name: "Vikram's iPhone", userId: "USR-008", userName: "Vikram Shetty", role: "dispatch", registeredAt: "2026-11-25T18:03:00", lastUsedAt: "2026-11-25T18:03:00", status: "PENDING", trustedOnboarding: false, authenticator: "Face ID (platform)", platform: "iOS 18 · Safari" },
  { id: "DEV-007", name: "Unknown Windows PC", userId: "USR-006", userName: "Manoj Thomas", role: "shopfloor", registeredAt: "2026-10-30T22:51:00", lastUsedAt: "2026-10-30T22:51:00", status: "REJECTED", trustedOnboarding: false, authenticator: "Windows Hello", platform: "Windows 10 · Chrome" },
  { id: "DEV-008", name: "Old Dispatch Laptop", userId: "USR-008", userName: "Vikram Shetty", role: "dispatch", registeredAt: "2026-02-01T10:00:00", lastUsedAt: "2026-08-14T17:30:00", status: "REVOKED", trustedOnboarding: false, authenticator: "Windows Hello", platform: "Windows 10 · Edge" },
];

export const SESSIONS: Session[] = [
  { id: "SES-8F21", device: "MacBook Pro", browser: "Chrome 131", userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/537.36 Chrome/131.0 Safari/537.36", ip: "103.41.24.18", createdAt: "2026-11-27T08:12:00", lastActivity: "2026-11-27T10:21:00", expiresAt: "2026-11-27T20:12:00", status: "ACTIVE", current: true, location: "Kochi, IN" },
  { id: "SES-7C03", device: "iPad Air", browser: "Safari 18", userAgent: "Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Safari/604.1", ip: "103.41.24.22", createdAt: "2026-11-26T18:40:00", lastActivity: "2026-11-26T21:05:00", expiresAt: "2026-11-27T18:40:00", status: "ACTIVE", current: false, location: "Kochi, IN" },
  { id: "SES-5A9E", device: "Windows Desktop", browser: "Edge 131", userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Edg/131.0", ip: "49.207.11.140", createdAt: "2026-11-25T09:00:00", lastActivity: "2026-11-25T17:44:00", expiresAt: "2026-11-25T21:00:00", status: "EXPIRED", current: false, location: "Bengaluru, IN" },
  { id: "SES-31D7", device: "Android Phone", browser: "Chrome Mobile", userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36", ip: "—", createdAt: "2026-11-21T07:10:00", lastActivity: "2026-11-21T07:32:00", expiresAt: "2026-11-21T19:10:00", status: "REVOKED", current: false, location: "Unknown" },
];

export const AUDIT = [
  { at: "2026-11-27T08:12:00", actor: "Rajesh Menon", event: "Signed in with Touch ID", level: "info" },
  { at: "2026-11-27T07:20:00", actor: "Deepa Varghese", event: "Enrolled new device “QC Lab Tablet” — awaiting approval", level: "warning" },
  { at: "2026-11-26T15:42:00", actor: "Suresh Pillai", event: "Enrolled new device “Shop Floor Kiosk A”", level: "warning" },
  { at: "2026-11-21T07:35:00", actor: "Rajesh Menon", event: "Revoked session SES-31D7", level: "info" },
  { at: "2026-10-30T22:55:00", actor: "Rajesh Menon", event: "Rejected device “Unknown Windows PC”", level: "error" },
];
