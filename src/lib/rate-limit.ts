import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { hasServiceRole } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Login rate limiting backed by Postgres, so it works across all Vercel
 * instances. Only SHA-256 hashes of identifiers are stored.
 */
const WINDOW_SECONDS = 15 * 60;
const MAX_PER_ACCOUNT_AND_IP = 5;
const MAX_PER_IP = 30;

export async function clientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || h.get("x-real-ip") || "unknown";
}

function hashKey(...parts: string[]): string {
  return createHash("sha256").update(parts.join("|")).digest("hex");
}

export type RateLimitResult = { allowed: true; accountKey: string } | { allowed: false };

export async function checkRateLimit(scope: string, identifier: string): Promise<RateLimitResult> {
  const ip = await clientIp();
  const accountKey = hashKey(scope, identifier.toLowerCase(), ip);
  const ipKey = hashKey(scope, "ip", ip);

  if (!hasServiceRole()) {
    console.error("[rate-limit] SUPABASE_SERVICE_ROLE_KEY missing; login rate limiting is disabled.");
    return { allowed: true, accountKey };
  }

  try {
    const admin = createAdminClient();
    const [account, perIp] = await Promise.all([
      admin.rpc("check_login_rate_limit", {
        p_key: accountKey,
        p_max_attempts: MAX_PER_ACCOUNT_AND_IP,
        p_window_seconds: WINDOW_SECONDS,
      }),
      admin.rpc("check_login_rate_limit", {
        p_key: ipKey,
        p_max_attempts: MAX_PER_IP,
        p_window_seconds: WINDOW_SECONDS,
      }),
    ]);
    if (account.error || perIp.error) throw account.error ?? perIp.error;
    return account.data && perIp.data ? { allowed: true, accountKey } : { allowed: false };
  } catch (error) {
    // Fail open so a database hiccup never locks everyone out; Supabase Auth
    // still applies its own per-IP limits.
    console.error("[rate-limit] check failed:", error instanceof Error ? error.message : "unknown error");
    return { allowed: true, accountKey };
  }
}

export async function clearRateLimit(accountKey: string): Promise<void> {
  if (!hasServiceRole()) return;
  try {
    await createAdminClient().rpc("clear_login_attempts", { p_key: accountKey });
  } catch {
    // Non-critical.
  }
}
