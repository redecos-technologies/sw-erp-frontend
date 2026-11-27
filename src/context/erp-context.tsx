import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { Activity, Role } from "@/types/erp";
import {
  roleIdToRole,
  type AuthMeDto,
  type AuthUserSummary,
  type CompanyDto,
  type RoleId,
} from "@/types/api";
import { buildActivities } from "@/data/activities";
import { todayInZone } from "@/utils/iso-week";
import {
  ApiError,
  authApi,
  companiesApi,
  getCookie,
  setAccessToken,
  setSessionInvalidatedHandler,
} from "@/lib/api-client";
import { clearAllAuthFlows } from "@/lib/auth-flow";

export interface AuthSessionUser {
  id: string;
  fullName: string;
  email: string | null;
  companyId: string;
  roleId: RoleId;
  permissions: string[];
  deviceId: string;
  sessionId: string;
}

interface CompleteAuthSessionParams {
  accessToken: string;
  user?: AuthUserSummary | undefined;
  sessionId?: string | undefined;
  deviceId?: string | undefined;
}

interface ErpState {
  role: Role;
  setRole: (r: Role) => void;
  timezone: string;
  setTimezone: (tz: string) => void;
  theme: "light" | "dark";
  setTheme: (t: "light" | "dark") => void;
  today: Date;
  activities: Activity[];
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  authUser: AuthSessionUser | null;
  company: CompanyDto | null;
  setCompanyState: (company: CompanyDto) => void;
  completeAuthSession: (params: CompleteAuthSessionParams) => Promise<void>;
  clearAuthSession: () => void;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
}

const LIVE_SESSION_KEY = "swerp.live";
const USER_NAME_KEY = "swerp.userName";

const Ctx = createContext<ErpState | null>(null);

export function ErpProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [demoRole, setDemoRoleState] = useState<Role>("owner");
  const [timezone, setTz] = useState("Asia/Kolkata");
  const [theme, setThemeState] = useState<"light" | "dark">("light");
  const [authUser, setAuthUser] = useState<AuthSessionUser | null>(null);
  const [company, setCompanyState] = useState<CompanyDto | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(LIVE_SESSION_KEY) === "1" || Boolean(getCookie("sw_erp_csrf_token"));
  });

  const bootAttemptedRef = useRef(false);

  const hydrateSession = useCallback(async (meHint?: AuthUserSummary) => {
    const [me, companyData] = await Promise.all([authApi.me(), companiesApi.getMe()]);
    const storedName = typeof window !== "undefined" ? sessionStorage.getItem(USER_NAME_KEY) : null;
    const fullName = meHint?.fullName ?? storedName ?? me.email ?? "ERP User";
    if (typeof window !== "undefined" && meHint?.fullName) {
      sessionStorage.setItem(USER_NAME_KEY, meHint.fullName);
    }
    const resolved: AuthSessionUser = {
      id: me.id,
      fullName,
      email: me.email,
      companyId: me.companyId,
      roleId: me.roleId,
      permissions: me.permissions,
      deviceId: me.deviceId,
      sessionId: me.sessionId,
    };
    setAuthUser(resolved);
    setCompanyState(companyData);
  }, []);

  const clearAuthSession = useCallback(() => {
    setAccessToken(null);
    if (typeof window !== "undefined") {
      localStorage.removeItem(LIVE_SESSION_KEY);
      sessionStorage.removeItem(USER_NAME_KEY);
    }
    setAuthUser(null);
    setCompanyState(null);
    queryClient.clear();
  }, [queryClient]);

  const completeAuthSession = useCallback(
    async (params: CompleteAuthSessionParams) => {
      setAccessToken(params.accessToken);
      if (typeof window !== "undefined") {
        localStorage.setItem(LIVE_SESSION_KEY, "1");
        if (params.user?.fullName) {
          sessionStorage.setItem(USER_NAME_KEY, params.user.fullName);
        }
      }
      clearAllAuthFlows();
      try {
        await hydrateSession(params.user);
      } catch (err) {
        // Fallback if /auth/me or /companies/me fails unexpectedly right after login
        if (params.user && params.sessionId && params.deviceId) {
          setAuthUser({
            id: params.user.id,
            fullName: params.user.fullName,
            email: params.user.email ?? null,
            companyId: "",
            roleId: params.user.roleId,
            permissions: [],
            deviceId: params.deviceId,
            sessionId: params.sessionId,
          });
        } else {
          throw err;
        }
      }
    },
    [hydrateSession],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear client state even if the token/cookie was already revoked server-side
    } finally {
      clearAuthSession();
    }
  }, [clearAuthSession]);

  const logoutAll = useCallback(async () => {
    try {
      await authApi.logoutAll();
    } finally {
      clearAuthSession();
    }
  }, [clearAuthSession]);

  useEffect(() => {
    const r = localStorage.getItem("swerp.role") as Role | null;
    if (r) setDemoRoleState(r);
    const tz = localStorage.getItem("swerp.tz");
    if (tz) setTz(tz);
    if (localStorage.getItem("swerp.theme") === "dark") setThemeState("dark");
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    setSessionInvalidatedHandler((reason) => {
      clearAuthSession();
      void navigate({
        to: "/auth/$screen",
        params: { screen: reason === "device_revoked" ? "device-revoked" : "session-expired" },
      });
    });
    return () => setSessionInvalidatedHandler(null);
  }, [clearAuthSession, navigate]);

  useEffect(() => {
    if (bootAttemptedRef.current || typeof window === "undefined") return;
    bootAttemptedRef.current = true;

    const hadLiveSession = localStorage.getItem(LIVE_SESSION_KEY) === "1";
    const hasCsrfCookie = Boolean(getCookie("sw_erp_csrf_token"));
    if (!hadLiveSession && !hasCsrfCookie) {
      setIsAuthLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const refreshed = await authApi.refresh();
        if (cancelled) return;
        localStorage.setItem(LIVE_SESSION_KEY, "1");
        await hydrateSession(refreshed.user);
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof ApiError ? err.message.toLowerCase() : "";
        clearAuthSession();
        if (hadLiveSession) {
          const isRevoked = msg.includes("revoked") && msg.includes("device");
          const path = window.location.pathname;
          const isPublicRoute =
            path === "/" ||
            path === "/login" ||
            path === "/register" ||
            path === "/workspaces" ||
            path.startsWith("/auth/");
          if (!isPublicRoute) {
            void navigate({
              to: "/auth/$screen",
              params: { screen: isRevoked ? "device-revoked" : "session-expired" },
            });
          }
        }
      } finally {
        if (!cancelled) setIsAuthLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [clearAuthSession, hydrateSession, navigate]);

  const setRole = useCallback((r: Role) => {
    setDemoRoleState(r);
    localStorage.setItem("swerp.role", r);
  }, []);

  const setTimezone = useCallback((t: string) => {
    setTz(t);
    localStorage.setItem("swerp.tz", t);
  }, []);

  const setTheme = useCallback((t: "light" | "dark") => {
    setThemeState(t);
    localStorage.setItem("swerp.theme", t);
  }, []);

  const role: Role = authUser ? roleIdToRole(authUser.roleId) : demoRole;
  const isAuthenticated = authUser !== null;

  const todayKey = todayInZone(timezone).getTime();
  const today = useMemo(() => new Date(todayKey), [todayKey]);
  const activities = useMemo(() => buildActivities(today), [today]);

  const value = useMemo(
    () => ({
      role,
      setRole,
      timezone,
      setTimezone,
      theme,
      setTheme,
      today,
      activities,
      isAuthenticated,
      isAuthLoading,
      authUser,
      company,
      setCompanyState,
      completeAuthSession,
      clearAuthSession,
      logout,
      logoutAll,
    }),
    [
      role,
      setRole,
      timezone,
      setTimezone,
      theme,
      setTheme,
      today,
      activities,
      isAuthenticated,
      isAuthLoading,
      authUser,
      company,
      completeAuthSession,
      clearAuthSession,
      logout,
      logoutAll,
    ],
  );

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

export type { AuthMeDto };
