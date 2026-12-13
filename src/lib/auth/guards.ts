import type { UserRole } from "@/types/database";

/** What the proxy knows about the requester, loaded fresh from the database. */
export type SessionInfo = {
  role: UserRole;
  isActive: boolean;
  mustChangePassword: boolean;
} | null;

export type RouteDecision = { action: "next" } | { action: "redirect"; to: string };

/** Pages anyone can open. Signed-in users are sent to their home instead. */
const GUEST_ONLY = ["/login", "/forgot-password"];
/** Auth flow endpoints (email links). Always allowed. */
const ALWAYS_ALLOWED = ["/auth"];
const ADMIN_AREA = "/admin";
const STUDENT_AREAS = ["/dashboard", "/tests", "/results"];
const RESET_PASSWORD = "/reset-password";

const matches = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

export function homeForRole(role: UserRole): string {
  return role === "admin" ? "/admin" : "/dashboard";
}

/**
 * Only allow same-site relative redirect targets, never "//evil.com" or
 * "https://evil.com", to prevent open redirects via ?next=.
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  if (/[\r\n]/.test(next)) return null;
  return next;
}

/** Where a role may go after login when a ?next= target was requested. */
export function postLoginPath(role: UserRole, next: string | null | undefined): string {
  const safe = safeNextPath(next);
  if (!safe) return homeForRole(role);
  const allowed =
    role === "admin" ? matches(safe, ADMIN_AREA) : STUDENT_AREAS.some((base) => matches(safe, base));
  return allowed ? safe : homeForRole(role);
}

/**
 * Decide whether a request may continue. This is the first line of defence;
 * server code (requireAdmin/requireStudent) and RLS enforce the same rules again.
 */
export function routeAccess(pathname: string, session: SessionInfo, search = ""): RouteDecision {
  if (ALWAYS_ALLOWED.some((base) => matches(pathname, base))) return { action: "next" };

  const signedIn = session !== null && session.isActive;

  if (GUEST_ONLY.some((base) => matches(pathname, base))) {
    if (!signedIn) return { action: "next" };
    return {
      action: "redirect",
      to: session.mustChangePassword ? RESET_PASSWORD : homeForRole(session.role),
    };
  }

  if (matches(pathname, RESET_PASSWORD)) {
    return signedIn ? { action: "next" } : { action: "redirect", to: "/forgot-password" };
  }

  if (session !== null && !session.isActive) {
    return { action: "redirect", to: "/login?error=inactive" };
  }

  if (!signedIn) {
    if (pathname === "/") return { action: "redirect", to: "/login" };
    const next = encodeURIComponent(`${pathname}${search}`);
    return { action: "redirect", to: `/login?next=${next}` };
  }

  if (session.mustChangePassword) return { action: "redirect", to: RESET_PASSWORD };

  if (pathname === "/") return { action: "redirect", to: homeForRole(session.role) };

  if (matches(pathname, ADMIN_AREA) && session.role !== "admin") {
    return { action: "redirect", to: "/dashboard" };
  }

  if (STUDENT_AREAS.some((base) => matches(pathname, base)) && session.role !== "student") {
    return { action: "redirect", to: "/admin" };
  }

  return { action: "next" };
}
