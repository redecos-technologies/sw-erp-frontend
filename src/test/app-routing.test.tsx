import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("matches customer list, create, and detail routes", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    expect(router.matchRoutes("/customers").at(-1)?.routeId).toBe("/_erp/customers/");
    expect(router.matchRoutes("/customers/new").at(-1)?.routeId).toBe("/_erp/customers/new");
    expect(router.matchRoutes("/customers/cust-1").at(-1)?.routeId).toBe(
      "/_erp/customers/$customerId",
    );
  });

  it("matches machine list, create, and detail routes", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    expect(router.matchRoutes("/machines").at(-1)?.routeId).toBe("/_erp/machines/");
    expect(router.matchRoutes("/machines/new").at(-1)?.routeId).toBe("/_erp/machines/new");
    expect(router.matchRoutes("/machines/attributes").at(-1)?.routeId).toBe(
      "/_erp/machines/attributes",
    );
    expect(router.matchRoutes("/machines/mch-1").at(-1)?.routeId).toBe(
      "/_erp/machines/$machineId",
    );
  });

    it("matches single-table physical tool routes", () => {
      const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

      expect(router.matchRoutes("/tools").at(-1)?.routeId).toBe("/_erp/tools/");
      expect(router.matchRoutes("/tools/new").at(-1)?.routeId).toBe("/_erp/tools/new");
      expect(router.matchRoutes("/tools/tool-1").at(-1)?.routeId).toBe("/_erp/tools/$toolId");
    });

    it("matches work order list, create, and detail routes", () => {
      const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

      expect(router.matchRoutes("/work-orders").at(-1)?.routeId).toBe("/_erp/work-orders/");
      expect(router.matchRoutes("/work-orders/new").at(-1)?.routeId).toBe("/_erp/work-orders/new");
      expect(router.matchRoutes("/work-orders/wo-1").at(-1)?.routeId).toBe(
        "/_erp/work-orders/$workOrderId",
      );
    });

    it("matches QC Management, Invoices, and Dispatch routes", () => {
      const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

      expect(router.matchRoutes("/planning").at(-1)?.routeId).toBe("/_erp/planning/");
      expect(router.matchRoutes("/shop-floor").at(-1)?.routeId).toBe("/_erp/shop-floor/");
      expect(router.matchRoutes("/shop-floor/batch-1").at(-1)?.routeId).toBe(
        "/_erp/shop-floor/$batchId",
      );
      expect(router.matchRoutes("/qc").at(-1)?.routeId).toBe("/_erp/qc/");
      expect(router.matchRoutes("/qc/qc-sub-1").at(-1)?.routeId).toBe("/_erp/qc/$submissionId");

      expect(router.matchRoutes("/invoices").at(-1)?.routeId).toBe("/_erp/invoices/");
      expect(router.matchRoutes("/invoices/new").at(-1)?.routeId).toBe("/_erp/invoices/new");
      expect(router.matchRoutes("/invoices/inv-demo-1").at(-1)?.routeId).toBe(
        "/_erp/invoices/$invoiceId",
      );

      expect(router.matchRoutes("/dispatch").at(-1)?.routeId).toBe("/_erp/dispatch/");
      expect(router.matchRoutes("/dispatch/dsp-demo-1").at(-1)?.routeId).toBe(
        "/_erp/dispatch/$dispatchId",
      );
      expect(router.matchRoutes("/shifts").at(-1)?.routeId).toBe("/_erp/shifts/");
    });
  });
