import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { routeAccess, type SessionInfo } from "@/lib/auth/guards";
import type { Database } from "@/types/database";

/**
 * Runs before every page request:
 * 1. Refreshes the Supabase session cookie.
 * 2. Reads the role from the verified token (server-set app_metadata, never
 *    user input), and confirms it in the database before any redirect.
 * 3. Redirects by role. Server code and RLS repeat these checks.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    // Misconfigured deployment: fail closed with a clear message.
    return new NextResponse("Service is not configured. Set the Supabase environment variables.", {
      status: 503,
    });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([header, value]) => response.headers.set(header, value));
      },
    },
  });

  // getClaims() verifies the JWT signature; do not trust getSession() on the server.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  const { pathname, search } = request.nextUrl;
  const appMetadata = (claims?.app_metadata ?? {}) as Record<string, unknown>;
  const mustChangePassword = appMetadata.must_change_password === true;

  // Fast path: decide from the verified token alone (role comes from
  // app_metadata, which only the server can set). No database round trip.
  let decision = routeAccess(
    pathname,
    claims?.sub ? { role: appMetadata.role === "admin" ? "admin" : "student", isActive: true, mustChangePassword } : null,
    search,
  );

  // Before redirecting a signed-in user, confirm role and active flag in the
  // database: the token can be up to an hour stale after an admin changes
  // them. Pages (requireAdmin/requireStudent) and RLS re-check every request.
  if (decision.action === "redirect" && claims?.sub) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", claims.sub)
      .maybeSingle();
    const session: SessionInfo = {
      role: profile?.role ?? "student",
      isActive: profile?.is_active ?? false,
      mustChangePassword,
    };
    decision = routeAccess(pathname, session, search);
  }

  if (decision.action === "redirect") {
    const target = new URL(decision.to, request.url);
    const redirect = NextResponse.redirect(target);
    // Keep any refreshed auth cookies on the redirect response.
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    redirect.headers.set("Cache-Control", "private, no-store");
    return redirect;
  }

  // Authenticated HTML must never be cached by a CDN.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    // Everything except static assets, image optimisation and metadata files.
    "/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|robots.txt|logo.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
