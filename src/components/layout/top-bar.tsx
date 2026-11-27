import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Bell, Moon, Search, Sun, User, Lock, LogOut, Repeat, ShieldCheck } from "lucide-react";
import { format } from "date-fns";
import { Fragment } from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useErp } from "@/context/erp-context";
import { ROLES, roleLabel, roleUser } from "@/config/roles";
import { NAV, hrefOf } from "@/config/navigation";
import { MODULES } from "@/config/modules";
import { COMPANY } from "@/data/company";
import type { Role } from "@/types/erp";
import { initials } from "./app-sidebar";

const EXTRA: Record<string, string> = { profile: "My Profile", edit: "Edit", settings: "Settings", modules: "Modules" };

function useCrumbs() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const segs = path.split("/").filter(Boolean);
  const all = NAV.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label })));
  const crumbs: string[] = [];
  const first = all.find((i) => hrefOf(i.target) === `/${segs.slice(0, segs[0] === "modules" ? 2 : 1).join("/")}`);
  if (first) crumbs.push(first.group, first.title);
  else if (segs[0]) crumbs.push(EXTRA[segs[0]] ?? segs[0]);
  segs.slice(segs[0] === "modules" ? 2 : 1).forEach((s) => crumbs.push(EXTRA[s] ?? (MODULES[s]?.title ?? s.toUpperCase())));
  return crumbs;
}

export function TopBar() {
  const { role, setRole, theme, setTheme, today, timezone, isAuthenticated, authUser, company, logout } = useErp();
  const navigate = useNavigate();
  const crumbs = useCrumbs();
  const userName = isAuthenticated && authUser ? authUser.fullName : roleUser(role);
  const companyLabel = isAuthenticated && company ? company.name : COMPANY.shortName;

  const handleLogout = async () => {
    if (isAuthenticated) {
      await logout();
    }
    await navigate({ to: "/login" });
  };

  return (
    <header className="sticky top-0 z-20 flex h-12 shrink-0 items-center gap-2 border-b bg-card px-3">
      <SidebarTrigger className="shrink-0" />
      <Separator orientation="vertical" className="h-5" />
      <Breadcrumb className="hidden min-w-0 md:block">
        <BreadcrumbList className="flex-nowrap">
          {crumbs.map((c, i) => (
            <Fragment key={`${c}-${i}`}>
              {i > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem className="truncate">{i === crumbs.length - 1 ? <BreadcrumbPage className="truncate">{c}</BreadcrumbPage> : c}</BreadcrumbItem>
            </Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>
      <div className="ml-auto flex min-w-0 items-center gap-1.5">
        <div className="relative hidden lg:block">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Global search" placeholder="Search work orders, batches, machines…" className="h-8 w-72 pl-8 text-xs" />
        </div>
        <div className="hidden text-right leading-tight xl:block">
          <p className="max-w-44 truncate text-[11px] font-medium">{companyLabel}</p>
          <p className="text-[10px] text-muted-foreground">{format(today, "EEE, d MMM yyyy")} · {timezone}</p>
        </div>
        {isAuthenticated ? (
          <span className="hidden items-center gap-1 rounded-md border bg-muted/40 px-2 py-1 text-xs font-medium sm:inline-flex">
            <ShieldCheck className="size-3.5 text-success" />
            {roleLabel(role)}
          </span>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 gap-1.5 border-dashed border-warning/60 text-xs">
                <Repeat className="size-3.5" /><span className="hidden sm:inline">Demo role:</span> {roleLabel(role)}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="text-xs">Demonstration role selector</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={role} onValueChange={(v) => { setRole(v as Role); navigate({ to: "/dashboard" }); }}>
                {ROLES.map((r) => <DropdownMenuRadioItem key={r.id} value={r.id} className="text-xs">{r.label}<span className="ml-auto text-muted-foreground">{r.user.split(" ")[0]}</span></DropdownMenuRadioItem>)}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <Button variant="ghost" size="icon" className="size-8" aria-label="Toggle theme" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
          {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </Button>
        <Button asChild variant="ghost" size="icon" className="relative size-8" aria-label="Notifications">
          <Link to="/modules/$module" params={{ module: "notifications" }}>
            <Bell className="size-4" /><span className="absolute right-1 top-1 size-2 rounded-full bg-destructive ring-2 ring-card" />
          </Link>
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-8" aria-label="Profile menu">
              <Avatar className="size-7 rounded-md"><AvatarFallback className="rounded-md bg-primary text-[10px] text-primary-foreground">{initials(userName)}</AvatarFallback></Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel><p className="truncate text-sm">{userName}</p><p className="text-xs font-normal text-muted-foreground">{roleLabel(role)}</p></DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild><Link to="/profile"><User className="size-4" /> My profile</Link></DropdownMenuItem>
            <DropdownMenuItem asChild><Link to="/security"><Lock className="size-4" /> Security</Link></DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>{theme === "dark" ? <Moon className="size-4" /> : <Sun className="size-4" />} Theme</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuRadioGroup value={theme} onValueChange={(v) => setTheme(v as "light" | "dark")}>
                  <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void handleLogout()}>
              <LogOut className="size-4" /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
