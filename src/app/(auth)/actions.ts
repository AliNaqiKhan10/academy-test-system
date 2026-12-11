"use server";

import { redirect } from "next/navigation";
import { brand } from "@/config/brand";
import { homeForRole, postLoginPath } from "@/lib/auth/guards";
import { checkRateLimit, clearRateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { hasServiceRole } from "@/lib/env.server";
import {
  fieldErrorsOf,
  forgotPasswordSchema,
  formToObject,
  loginSchema,
  resetPasswordSchema,
  type ActionState,
} from "@/lib/validation/auth";

const INVALID_LOGIN = "Incorrect email or password.";
const TOO_MANY = "Too many attempts. Please wait 15 minutes and try again.";

export async function signIn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = formToObject(formData);
  const values = { email: (raw.email ?? "").slice(0, 254) };
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values };
  const { email, password, next } = parsed.data;

  const limit = await checkRateLimit("login", email);
  if (!limit.allowed) return { ok: false, message: TOO_MANY, values };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    // Never reveal whether the email exists.
    return { ok: false, message: INVALID_LOGIN, values };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    return { ok: false, message: "Your account is deactivated. Please contact the academy office." };
  }

  await clearRateLimit(limit.accountKey);

  if (data.user.app_metadata?.must_change_password === true) redirect("/reset-password");
  redirect(postLoginPath(profile.role, next));
}

export async function requestPasswordReset(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = forgotPasswordSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsOf(parsed.error) };

  const limit = await checkRateLimit("reset", parsed.data.email);
  if (!limit.allowed) return { ok: false, message: TOO_MANY };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${brand.siteUrl}/auth/callback?next=/reset-password`,
  });
  if (error) console.error("[auth] reset email failed:", error.status ?? "", error.code ?? "");

  // Same response whether or not the account exists.
  return {
    ok: true,
    message: "If an account exists for that email, a password reset link is on its way. Check your inbox and spam folder.",
  };
}

export async function updatePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = resetPasswordSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsOf(parsed.error) };

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return { ok: false, message: "Your reset link has expired. Please request a new one." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    const message =
      error.code === "same_password"
        ? "Choose a password different from your current one."
        : error.code === "weak_password"
          ? "That password is too weak. Try a longer one."
          : "Could not update your password. Please try again.";
    return { ok: false, message };
  }

  if (user.app_metadata?.must_change_password === true && hasServiceRole()) {
    await createAdminClient().auth.admin.updateUserById(user.id, {
      app_metadata: { ...user.app_metadata, must_change_password: false },
    });
    // Pick up the cleared flag in a fresh token.
    await supabase.auth.refreshSession();
  }

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  redirect(`${homeForRole(profile?.role ?? "student")}?welcome=password-updated`);
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login?signed_out=1");
}
