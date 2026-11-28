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
  });
