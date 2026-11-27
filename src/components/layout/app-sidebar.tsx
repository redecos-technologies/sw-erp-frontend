import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ChevronDown, LogOut } from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader,
  SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { LogoMark } from "@/components/common/logo";
import { useErp } from "@/context/erp-context";
import { usePendingDevicesQuery } from "@/hooks/use-erp-queries";
import { hrefOf, navForRole, type NavItem } from "@/config/navigation";
import { roleLabel, roleUser } from "@/config/roles";
import { COMPANY } from "@/data/company";
import { cn } from "@/lib/utils";

function ItemLink({ item, active }: { item: NavItem; active: boolean }) {
  const cls = "flex items-center gap-2";
  const inner = <><item.icon className="size-4 shrink-0" /><span className="truncate">{item.title}</span></>;
  return (
    <SidebarMenuButton asChild isActive={active} tooltip={item.title} size="sm" className="h-8">
      {item.target.kind === "path"
        ? <Link to={item.target.to} className={cls}>{inner}</Link>
        : <Link to="/modules/$module" params={{ module: item.target.module }} className={cls}>{inner}</Link>}
    </SidebarMenuButton>
  );
}

export const initials = (n: string) => n.split(" ").filter(Boolean).map((p) => p[0]).join("").slice(0, 2).toUpperCase();

export function AppSidebar() {
  const { role, isAuthenticated, authUser, company, logout } = useErp();
  const navigate = useNavigate();
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const path = useRouterState({ select: (s) => s.location.pathname });
  const groups = navForRole(role);
  const { data: pendingDevices } = usePendingDevicesQuery();

  const isActive = (i: NavItem) => { const h = hrefOf(i.target); return path === h || path.startsWith(`${h}/`); };
  const userName = isAuthenticated && authUser ? authUser.fullName : roleUser(role);
  const companyLabel = isAuthenticated && company ? company.name : COMPANY.shortName;

  const handleLogout = async () => {
    if (isAuthenticated) {
      await logout();
    }
    await navigate({ to: "/login" });
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-2.5 px-1 py-1">
          <LogoMark className="size-8 shrink-0 rounded-md ring-1 ring-sidebar-border" />
          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-semibold text-sidebar-accent-foreground">Single Window ERP</p>
              <p className="truncate text-[11px] text-sidebar-foreground/70">{companyLabel}</p>
            </div>
          )}
        </div>
      </SidebarHeader>
      <SidebarContent className="gap-0 py-1">
        {groups.map((g) => {
          const hasActive = g.items.some(isActive);
          return (
            <Collapsible key={g.label} defaultOpen className="group/collapsible" {...(hasActive ? { open: true } : {})}>
              <SidebarGroup className="py-1">
                <SidebarGroupLabel asChild className="text-[10px] font-semibold uppercase tracking-[0.08em] text-sidebar-foreground/55">
                  <CollapsibleTrigger className="flex w-full items-center">
                    {g.label}
                    <ChevronDown className="ml-auto size-3.5 transition-transform group-data-[state=closed]/collapsible:-rotate-90" />
                  </CollapsibleTrigger>
                </SidebarGroupLabel>
                <CollapsibleContent>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {g.items.map((item) => {
                        const badgeCount =
                          item.target.kind === "path" && item.target.to === "/devices" && isAuthenticated
                            ? (pendingDevices?.length ?? 0) || undefined
                            : item.badge;
                        return (
                          <SidebarMenuItem key={item.title}>
                            <ItemLink item={item} active={isActive(item)} />
                            {badgeCount !== undefined && (
                              <SidebarMenuBadge className={cn("rounded px-1.5 text-[10px] font-semibold", item.badgeTone === "warning" ? "bg-warning text-warning-foreground" : "bg-primary text-primary-foreground")}>
                                {badgeCount}
                              </SidebarMenuBadge>
                            )}
                          </SidebarMenuItem>
                        );
                      })}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </CollapsibleContent>
              </SidebarGroup>
            </Collapsible>
          );
        })}
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg" tooltip="My profile">
              <Link to="/profile">
                <Avatar className="size-8 rounded-md"><AvatarFallback className="rounded-md bg-sidebar-primary text-xs text-sidebar-primary-foreground">{initials(userName)}</AvatarFallback></Avatar>
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-sm font-medium text-sidebar-accent-foreground">{userName}</p>
                  <p className="truncate text-[11px] text-sidebar-foreground/70">{roleLabel(role)}</p>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Log out" size="sm" onClick={() => void handleLogout()}>
              <LogOut className="size-4" /><span>Log out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
