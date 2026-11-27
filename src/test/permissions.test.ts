import { describe, it, expect } from "vitest";
import { canManage } from "@/components/users/permissions";

describe("user management permissions", () => {
  it("Owner can manage Admin accounts", () => expect(canManage("owner", { role: "admin" })).toBe(true));
  it("Admin cannot manage Admin accounts", () => expect(canManage("admin", { role: "admin" })).toBe(false));
  it("Admin manages employee roles 3–6", () => {
    for (const r of ["planner", "shopfloor", "qc", "dispatch"] as const) expect(canManage("admin", { role: r })).toBe(true);
  });
  it("Nobody manages the Owner account here", () => {
    expect(canManage("owner", { role: "owner" })).toBe(false);
    expect(canManage("admin", { role: "owner" })).toBe(false);
  });
  it("Employees cannot manage users", () => expect(canManage("dispatch", { role: "shopfloor" })).toBe(false));
});
