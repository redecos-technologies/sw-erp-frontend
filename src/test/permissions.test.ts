import { describe, it, expect } from "vitest";
import { canManage } from "@/components/users/permissions";
import { hrefOf, navForRole } from "@/config/navigation";
import {
  canManageMachineFilterSets,
  canReadCustomers,
  canViewWorkOrderCustomer,
} from "@/hooks/use-erp-queries";
import {
  canAccessCommercialCustomerInfo,
  canAccessPlannerWorkspace,
  canCreateProductionBatches,
  canReadProductionBatches,
  canReadProductionPlans,
  canSearchEligibleMachines,
  canWriteProductionPlans,
} from "@/hooks/use-production-plan-queries";
import { canAccessShopFloorWorkspace } from "@/hooks/use-shop-floor-queries";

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

describe("Stage 3B Phase 1 role permissions", () => {
  it("restricts customer visibility to owner, admin, and dispatch", () => {
    expect(canReadCustomers("owner")).toBe(true);
    expect(canReadCustomers("admin")).toBe(true);
    expect(canReadCustomers("dispatch")).toBe(true);
    expect(canReadCustomers("planner")).toBe(false);
    expect(canReadCustomers("shopfloor")).toBe(false);
    expect(canReadCustomers("qc")).toBe(false);

    expect(canViewWorkOrderCustomer("owner")).toBe(true);
    expect(canViewWorkOrderCustomer("admin")).toBe(true);
    expect(canViewWorkOrderCustomer("dispatch")).toBe(true);
    expect(canViewWorkOrderCustomer("planner")).toBe(false);
    expect(canViewWorkOrderCustomer("shopfloor")).toBe(false);
    expect(canViewWorkOrderCustomer("qc")).toBe(false);
  });

  it("allows owner, admin, and planner to manage machine filter sets", () => {
    expect(canManageMachineFilterSets("owner", ["machine_filter_set:manage"])).toBe(true);
    expect(canManageMachineFilterSets("admin", ["machine_filter_set:manage"])).toBe(true);
    expect(canManageMachineFilterSets("planner", ["machine_filter_set:manage"])).toBe(true);
    expect(canManageMachineFilterSets("planner", ["machine:read"])).toBe(false);
    expect(canManageMachineFilterSets("shopfloor")).toBe(false);
    expect(canManageMachineFilterSets("qc")).toBe(false);
    expect(canManageMachineFilterSets("dispatch")).toBe(false);
  });
});

describe("Stage 3C Production Planning permissions & navigation", () => {
  it("enforces role and claim matrix across all 6 roles", () => {
    expect(canReadProductionPlans("owner", ["production_plan:read"])).toBe(true);
    expect(canReadProductionPlans("admin", ["production_plan:read"])).toBe(true);
    expect(canReadProductionPlans("planner", ["production_plan:read"])).toBe(true);
    expect(canReadProductionPlans("shopfloor", ["production_plan:read"])).toBe(true);
    expect(canReadProductionPlans("qc", ["production_plan:read"])).toBe(true);
    expect(canReadProductionPlans("dispatch", ["production_plan:read"])).toBe(false);
    expect(canReadProductionPlans("planner", ["work_order:read"])).toBe(false);

    expect(canWriteProductionPlans("planner", ["work_order:plan"])).toBe(true);
    expect(canWriteProductionPlans("owner", ["work_order:plan"])).toBe(false);
    expect(canWriteProductionPlans("admin", ["work_order:plan"])).toBe(false);
    expect(canWriteProductionPlans("shopfloor", ["work_order:plan"])).toBe(false);
    expect(canWriteProductionPlans("planner", ["production_plan:read"])).toBe(false);

    expect(canSearchEligibleMachines("owner", ["production_plan:read"])).toBe(true);
    expect(canSearchEligibleMachines("admin", ["production_plan:read"])).toBe(true);
    expect(canSearchEligibleMachines("planner", ["production_plan:read"])).toBe(true);
    expect(canSearchEligibleMachines("shopfloor", ["production_plan:read"])).toBe(false);

    expect(canAccessPlannerWorkspace("owner", ["production_plan:read"])).toBe(true);
    expect(canAccessPlannerWorkspace("admin", ["production_plan:read"])).toBe(true);
    expect(canAccessPlannerWorkspace("planner", ["production_plan:read"])).toBe(true);
    expect(canAccessPlannerWorkspace("shopfloor", ["production_plan:read"])).toBe(false);
    expect(canAccessPlannerWorkspace("qc", ["production_plan:read"])).toBe(false);
    expect(canAccessPlannerWorkspace("dispatch", ["production_plan:read"])).toBe(false);

    expect(canReadProductionBatches("dispatch", ["production_batch:read"])).toBe(true);
    expect(canCreateProductionBatches("planner", ["production_batch:create"])).toBe(true);
    expect(canCreateProductionBatches("shopfloor", ["production_batch:create"])).toBe(true);
    expect(canCreateProductionBatches("owner", ["production_batch:create"])).toBe(false);
    expect(canCreateProductionBatches("admin", ["production_batch:create"])).toBe(false);

    expect(canAccessCommercialCustomerInfo("owner")).toBe(true);
    expect(canAccessCommercialCustomerInfo("admin")).toBe(true);
    expect(canAccessCommercialCustomerInfo("dispatch")).toBe(true);
    expect(canAccessCommercialCustomerInfo("planner")).toBe(false);
    expect(canAccessCommercialCustomerInfo("shopfloor")).toBe(false);
    expect(canAccessCommercialCustomerInfo("qc")).toBe(false);
  });

  it("exposes Production Planning entry at /planning for owner, admin, and planner only", () => {
    for (const r of ["owner", "admin", "planner"] as const) {
      const mfg = navForRole(r).find((g) => g.label === "Manufacturing");
      const entry = mfg?.items.find((i) => i.title === "Production Planning");
      expect(entry).toBeTruthy();
      expect(hrefOf(entry!.target)).toBe("/planning");
    }

    for (const r of ["shopfloor", "qc", "dispatch"] as const) {
      const mfg = navForRole(r).find((g) => g.label === "Manufacturing");
      expect(mfg?.items.some((i) => i.title === "Production Planning")).toBe(false);
    }
  });

  it("exposes Shop Floor entry at /shop-floor and enforces shop_floor:execute + production_batch:read across roles", () => {
    expect(
      canAccessShopFloorWorkspace("owner", ["shop_floor:execute", "production_batch:read"]),
    ).toBe(true);
    expect(
      canAccessShopFloorWorkspace("admin", ["shop_floor:execute", "production_batch:read"]),
    ).toBe(true);
    expect(
      canAccessShopFloorWorkspace("shopfloor", ["shop_floor:execute", "production_batch:read"]),
    ).toBe(true);
    expect(
      canAccessShopFloorWorkspace("planner", ["production_batch:read", "production_plan:read"]),
    ).toBe(false);
    expect(canAccessShopFloorWorkspace("qc", ["production_batch:read", "qc:read"])).toBe(false);
    expect(canAccessShopFloorWorkspace("dispatch", ["production_batch:read", "dispatch:bill"])).toBe(
      false,
    );

    for (const r of ["owner", "admin", "shopfloor"] as const) {
      const mfg = navForRole(r).find((g) => g.label === "Manufacturing");
      const entry = mfg?.items.find((i) => i.title === "Shop Floor");
      expect(entry).toBeTruthy();
      expect(hrefOf(entry!.target)).toBe("/shop-floor");
    }

    for (const r of ["planner", "qc", "dispatch"] as const) {
      const mfg = navForRole(r).find((g) => g.label === "Manufacturing");
      expect(mfg?.items.some((i) => i.title === "Shop Floor")).toBe(false);
    }
  });
});
