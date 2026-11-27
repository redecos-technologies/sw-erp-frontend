import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Activity, Role } from "@/types/erp";
import { buildActivities } from "@/data/activities";
import { todayInZone } from "@/utils/iso-week";

interface ErpState {
  role: Role; setRole: (r: Role) => void;
  timezone: string; setTimezone: (tz: string) => void;
  theme: "light" | "dark"; setTheme: (t: "light" | "dark") => void;
  today: Date; activities: Activity[];
}

const Ctx = createContext<ErpState | null>(null);

export function ErpProvider({ children }: { children: ReactNode }) {
  const [role, setRoleState] = useState<Role>("owner");
  const [timezone, setTz] = useState("Asia/Kolkata");
  const [theme, setThemeState] = useState<"light" | "dark">("light");

  useEffect(() => {
    const r = localStorage.getItem("swerp.role") as Role | null;
    if (r) setRoleState(r);
    const tz = localStorage.getItem("swerp.tz");
    if (tz) setTz(tz);
    if (localStorage.getItem("swerp.theme") === "dark") setThemeState("dark");
  }, []);
  useEffect(() => { document.documentElement.classList.toggle("dark", theme === "dark"); }, [theme]);

  const setRole = useCallback((r: Role) => { setRoleState(r); localStorage.setItem("swerp.role", r); }, []);
  const setTimezone = useCallback((t: string) => { setTz(t); localStorage.setItem("swerp.tz", t); }, []);
  const setTheme = useCallback((t: "light" | "dark") => { setThemeState(t); localStorage.setItem("swerp.theme", t); }, []);

  const todayKey = todayInZone(timezone).getTime();
  const today = useMemo(() => new Date(todayKey), [todayKey]);
  const activities = useMemo(() => buildActivities(today), [today]);

  const value = useMemo(() => ({ role, setRole, timezone, setTimezone, theme, setTheme, today, activities }),
    [role, setRole, timezone, setTimezone, theme, setTheme, today, activities]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useErp() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useErp must be used inside ErpProvider");
  return v;
}

export function useRoleActivities() {
  const { activities, role } = useErp();
  return useMemo(() => activities.filter((a) => a.roles.includes(role)), [activities, role]);
}
