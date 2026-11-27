import { Outlet, createFileRoute } from "@tanstack/react-router";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { TopBar } from "@/components/layout/top-bar";
import { Spinner } from "@/components/common/states";
import { useErp } from "@/context/erp-context";

export const Route = createFileRoute("/_erp")({ component: AppShell });

function AppShell() {
  const { isAuthLoading } = useErp();

  if (isAuthLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner />
          Restoring session…
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={200}>
      <SidebarProvider>
        <div className="flex min-h-screen w-full">
          <AppSidebar />
          <SidebarInset className="min-w-0 overflow-x-hidden bg-background">
            <TopBar />
            <main className="mx-auto w-full max-w-[1600px] flex-1 space-y-4 p-3 md:p-5">
              <Outlet />
            </main>
          </SidebarInset>
        </div>
      </SidebarProvider>
    </TooltipProvider>
  );
}
