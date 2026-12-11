import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { routeAccess, type SessionInfo } from "@/lib/auth/guards";
import type { Database } from "@/types/database";

/**
 * Runs before every page request:
 * 1. Refreshes the Supabase session cookie.
 * 2. Loads the user's role/active flag from the database (never from the client).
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

  let session: SessionInfo = null;
  if (claims?.sub) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", claims.sub)
      .maybeSingle();
    const appMetadata = (claims.app_metadata ?? {}) as Record<string, unknown>;
    session = {
      role: profile?.role ?? "student",
      isActive: profile?.is_active ?? false,
      mustChangePassword: appMetadata.must_change_password === true,
    };
  }

  const decision = routeAccess(request.nextUrl.pathname, session, request.nextUrl.search);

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
