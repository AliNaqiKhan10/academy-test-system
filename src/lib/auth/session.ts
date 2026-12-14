import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";

export type CurrentUser = {
  id: string;
  email: string | null;
  fullName: string;
  role: UserRole;
  batchId: string | null;
  batchName: string | null;
  isActive: boolean;
};

/**
 * The signed-in user's id from the verified session token. No database round
 * trip, so pages can start loading their data while the role check runs.
 */
export const getSessionUserId = cache(async (): Promise<string | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims?.sub ?? null;
});

/**
 * The signed-in user with their role loaded from the database.
 * Cached per request, so layouts and pages can call it freely.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const userId = await getSessionUserId();
  if (!userId) return null;
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, batch_id, is_active, batches(name)")
    .eq("id", userId)
    .maybeSingle();
  if (!profile) return null;

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name || profile.email || "User",
    role: profile.role,
    batchId: profile.batch_id,
    batchName: profile.batches?.name ?? null,
    isActive: profile.is_active,
  };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.isActive) redirect("/login?error=inactive");
  return user;
}

export async function requireStudent(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "student") redirect("/admin");
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}

export class AuthorizationError extends Error {
  constructor(message = "You are not allowed to do this.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

/**
 * For Server Actions: verify the caller is an active admin.
 * Throws instead of redirecting so the action can return a friendly error.
 */
export async function assertAdmin(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || !user.isActive || user.role !== "admin") throw new AuthorizationError();
  return user;
}
