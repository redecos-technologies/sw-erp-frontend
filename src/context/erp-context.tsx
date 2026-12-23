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
import {
  DEFAULT_COMPANY_TIMEZONE,
  resolveEffectiveTimeZone,
  type TimeFormatPreference,
} from "@/lib/datetime";
import { todayInZone } from "@/utils/iso-week";
import {
  ApiError,
  authApi,
  companiesApi,
  getAccessToken,
  getCookie,
  isAccessTokenExpiringSoon,
  setAccessToken,
  setSessionInvalidatedHandler,
  usersApi,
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
  timezone?: string | null;
  timeFormat?: TimeFormatPreference;
}

interface CompleteAuthSessionParams {
  accessToken: string;
  expiresIn?: number | undefined;
  user?: AuthUserSummary | undefined;
  sessionId?: string | undefined;
  deviceId?: string | undefined;
}

interface ErpState {
  role: Role;
  setRole: (r: Role) => void;
  timezone: string;
  companyTimezone: string;
  userTimezone: string | null;
  timeFormat: TimeFormatPreference;
  setTimezone: (tz: string) => void;
  setUserTimezone: (tz: string | null) => void;
  setTimeFormat: (fmt: TimeFormatPreference) => void;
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

type BootRestoreResult =
  | { ok: true; authUser: AuthSessionUser; company: CompanyDto | null }
  | { ok: false; error: unknown };

let activeBootRestore: Promise<BootRestoreResult> | null = null;

function buildSessionUserFromMe(
  me: AuthMeDto,
  meHint?: AuthUserSummary,
  prefs?: { timezone: string | null; timeFormat: TimeFormatPreference } | null,
): AuthSessionUser {
  const storedName = typeof window !== "undefined" ? sessionStorage.getItem(USER_NAME_KEY) : null;
  const fullName = meHint?.fullName ?? storedName ?? me.email ?? "ERP User";
  if (typeof window !== "undefined" && meHint?.fullName) {
    sessionStorage.setItem(USER_NAME_KEY, meHint.fullName);
  }
  return {
    id: me.id,
    fullName,
    email: me.email,
    companyId: me.companyId,
    roleId: me.roleId,
    permissions: me.permissions,
    deviceId: me.deviceId,
    sessionId: me.sessionId,
    timezone: prefs?.timezone ?? null,
    timeFormat: prefs?.timeFormat ?? "24h",
  };
}

const Ctx = createContext<ErpState | null>(null);

export function ErpProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  const [demoRole, setDemoRoleState] = useState<Role>("owner");
  const [demoTimezone, setDemoTimezoneState] = useState<string>(DEFAULT_COMPANY_TIMEZONE);
  const [demoUserTimezone, setDemoUserTimezoneState] = useState<string | null>(null);
  const [demoTimeFormat, setDemoTimeFormatState] = useState<TimeFormatPreference>("24h");
  const [theme, setThemeState] = useState<"light" | "dark">("light");
  const [authUser, setAuthUser] = useState<AuthSessionUser | null>(null);
  const [company, setCompanyState] = useState<CompanyDto | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);

  const authUserRef = useRef<AuthSessionUser | null>(null);
  authUserRef.current = authUser;

  const hydrateSession = useCallback(async (meHint?: AuthUserSummary) => {
    const [me, companyData, prefs] = await Promise.all([
      authApi.me(),
      companiesApi.getMe(),
      usersApi.getMyPreferences().catch(() => null),
    ]);
    const resolved = buildSessionUserFromMe(me, meHint, prefs);
    setAuthUser(resolved);
    setCompanyState(companyData);
  }, []);

  const clearAuthSession = useCallback(() => {
    activeBootRestore = null;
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
      activeBootRestore = null;
      setAccessToken(params.accessToken, params.expiresIn);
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
      } finally {
        setIsAuthLoading(false);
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
    if (tz) setDemoTimezoneState(tz);
    const utz = localStorage.getItem("swerp.userTz");
    if (utz) setDemoUserTimezoneState(utz);
    const fmt = localStorage.getItem("swerp.timeFmt");
    if (fmt === "12h" || fmt === "24h") setDemoTimeFormatState(fmt);
    if (localStorage.getItem("swerp.theme") === "dark") setThemeState("dark");
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    setSessionInvalidatedHandler((reason) => {
      clearAuthSession();
      void navigateRef.current({
        to: "/auth/$screen",
        params: { screen: reason === "device_revoked" ? "device-revoked" : "session-expired" },
      });
    });
    return () => setSessionInvalidatedHandler(null);
  }, [clearAuthSession]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (authUserRef.current) {
      setIsAuthLoading(false);
      return;
    }

    const hadLiveSession = localStorage.getItem(LIVE_SESSION_KEY) === "1";
    const hasCsrfCookie = Boolean(getCookie("sw_erp_csrf_token"));
    if (!hadLiveSession && !hasCsrfCookie && !getAccessToken()) {
      setIsAuthLoading(false);
      return;
    }

    let cancelled = false;

    if (!activeBootRestore) {
      activeBootRestore = (async (): Promise<BootRestoreResult> => {
        try {
          const refreshed = getAccessToken() ? null : await authApi.refresh();
          localStorage.setItem(LIVE_SESSION_KEY, "1");
          const [me, companyData, prefs] = await Promise.all([
            authApi.me(),
            companiesApi.getMe(),
            usersApi.getMyPreferences().catch(() => null),
          ]);
          return {
            ok: true,
            authUser: buildSessionUserFromMe(me, refreshed?.user, prefs),
            company: companyData,
          };
        } catch (err) {
          return { ok: false, error: err };
        }
      })();
    }

    void activeBootRestore.then((result) => {
      if (cancelled) return;
      if (result.ok) {
        setAuthUser(result.authUser);
        setCompanyState(result.company);
        setIsAuthLoading(false);
        return;
      }

      activeBootRestore = null;
      const msg = result.error instanceof ApiError ? result.error.message.toLowerCase() : "";
      clearAuthSession();
      setIsAuthLoading(false);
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
          void navigateRef.current({
            to: "/auth/$screen",
            params: { screen: isRevoked ? "device-revoked" : "session-expired" },
          });
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [clearAuthSession]);

  useEffect(() => {
    if (typeof window === "undefined" || !authUser) return;

    const refreshIfStale = () => {
      if (document.visibilityState === "hidden") return;
      if (!getAccessToken() || !isAccessTokenExpiringSoon()) return;
      void authApi.refresh().catch((err) => {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          const msg = err.message.toLowerCase();
          const isRevoked = msg.includes("revoked") && msg.includes("device");
          clearAuthSession();
          void navigateRef.current({
            to: "/auth/$screen",
            params: { screen: isRevoked ? "device-revoked" : "session-expired" },
          });
        }
      });
    };

    window.addEventListener("focus", refreshIfStale);
    document.addEventListener("visibilitychange", refreshIfStale);
    return () => {
      window.removeEventListener("focus", refreshIfStale);
      document.removeEventListener("visibilitychange", refreshIfStale);
    };
  }, [authUser, clearAuthSession]);

  const setRole = useCallback((r: Role) => {
    setDemoRoleState(r);
    localStorage.setItem("swerp.role", r);
  }, []);

  const setTimezone = useCallback((t: string) => {
    setDemoTimezoneState(t);
    localStorage.setItem("swerp.tz", t);
    setCompanyState((prev) => (prev ? { ...prev, timezone: t } : prev));
  }, []);

  const setUserTimezone = useCallback((t: string | null) => {
    setDemoUserTimezoneState(t);
    if (t) {
      localStorage.setItem("swerp.userTz", t);
    } else {
      localStorage.removeItem("swerp.userTz");
    }
    setAuthUser((prev) => (prev ? { ...prev, timezone: t } : prev));
  }, []);

  const setTimeFormat = useCallback((fmt: TimeFormatPreference) => {
    setDemoTimeFormatState(fmt);
    localStorage.setItem("swerp.timeFmt", fmt);
    setAuthUser((prev) => (prev ? { ...prev, timeFormat: fmt } : prev));
  }, []);

  const setTheme = useCallback((t: "light" | "dark") => {
    setThemeState(t);
    localStorage.setItem("swerp.theme", t);
  }, []);

  const role: Role = authUser ? roleIdToRole(authUser.roleId) : demoRole;
  const isAuthenticated = authUser !== null;
  const companyTimezone = isAuthenticated
    ? (company?.timezone ?? DEFAULT_COMPANY_TIMEZONE)
    : demoTimezone;
  const userTimezone = isAuthenticated ? (authUser?.timezone ?? null) : demoUserTimezone;
  const timezone = resolveEffectiveTimeZone(userTimezone, companyTimezone);
  const timeFormat: TimeFormatPreference = isAuthenticated
    ? (authUser?.timeFormat ?? "24h")
    : demoTimeFormat;

  const todayKey = todayInZone(timezone).getTime();
  const today = useMemo(() => new Date(todayKey), [todayKey]);
  const activities = useMemo(() => buildActivities(today), [today]);

  const value = useMemo(
    () => ({
      role,
      setRole,
      timezone,
      companyTimezone,
      userTimezone,
      timeFormat,
      setTimezone,
      setUserTimezone,
      setTimeFormat,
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
      companyTimezone,
      userTimezone,
      timeFormat,
      setTimezone,
      setUserTimezone,
      setTimeFormat,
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
