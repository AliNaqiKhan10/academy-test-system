"use server";

import { brand } from "@/config/brand";
import { adminAction, friendlyDbError, type ActionResult } from "@/lib/admin-action";
import { hasServiceRole } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";
import { linkMatchingLogins } from "@/lib/data/link-logins";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import {
  createStudentSchema,
  resetStudentPasswordSchema,
  setActiveSchema,
  updateStudentSchema,
} from "@/lib/validation/admin";

/** ~100 years: Supabase's way of disabling sign-in for a user. */
const BAN_FOREVER = "876000h";

const NO_SERVICE_ROLE: ActionResult = {
  ok: false,
  message: "Account management needs SUPABASE_SERVICE_ROLE_KEY to be set on the server.",
};

function authErrorMessage(error: { code?: string; message?: string }, fallback: string): string {
  if (error.code === "email_exists" || /already (been )?registered/i.test(error.message ?? "")) {
    return "An account with this email already exists.";
  }
  if (error.code === "weak_password") return "That password is too weak. Use a longer one.";
  if (error.code === "over_email_send_rate_limit") return "Too many emails sent. Please wait a few minutes.";
  return fallback;
}

function done(message: string): ActionResult {
  revalidatePath("/admin", "layout");
  return { ok: true, message };
}

export const createStudent = adminAction(createStudentSchema, async (input) => {
  if (!hasServiceRole()) return NO_SERVICE_ROLE;
  const admin = createAdminClient();
  const appMetadata = {
    role: input.role,
    batch_id: input.role === "admin" ? null : input.batch_id,
    must_change_password: input.mode === "password",
  };

  let userId: string;
  if (input.mode === "password") {
    const { data, error } = await admin.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      user_metadata: { full_name: input.full_name },
      app_metadata: appMetadata,
    });
    if (error || !data.user) return { ok: false, message: authErrorMessage(error ?? {}, "Could not create the account.") };
    userId = data.user.id;
  } else {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(input.email, {
      data: { full_name: input.full_name },
      redirectTo: `${brand.siteUrl}/auth/callback?next=/reset-password`,
    });
    if (error || !data.user) return { ok: false, message: authErrorMessage(error ?? {}, "Could not send the invite.") };
    userId = data.user.id;
    await admin.auth.admin.updateUserById(userId, { app_metadata: { ...appMetadata, must_change_password: false } });
  }

  // The database trigger created the profile; fill in the remaining fields.
  const { error } = await admin
    .from("profiles")
    .update({
      full_name: input.full_name,
      role: input.role,
      batch_id: input.role === "admin" ? null : input.batch_id,
      roll_number: input.roll_number,
      phone: input.phone,
      is_active: true,
    })
    .eq("id", userId);
  if (error) return { ok: false, message: friendlyDbError(error, "Account created, but the profile could not be saved.") };
  // Connect the login to the student's name on the class list so results show at once.
  if (input.role === "student" && input.batch_id) await linkMatchingLogins(input.batch_id);

  return done(
    input.mode === "password"
      ? `Account created. Share the temporary password with ${input.full_name}; they will be asked to change it.`
      : `Invite sent to ${input.email}.`,
  );
});

export const updateStudent = adminAction(updateStudentSchema, async (input, currentAdmin) => {
  if (input.id === currentAdmin.id && input.role !== "admin") {
    return { ok: false, message: "You cannot remove your own admin role." };
  }
  const supabase = await createClient();
  const { data: existing } = await supabase.from("profiles").select("email").eq("id", input.id).maybeSingle();
  if (!existing) return { ok: false, message: "That account no longer exists." };

  if (existing.email?.toLowerCase() !== input.email) {
    if (!hasServiceRole()) return NO_SERVICE_ROLE;
    const { error } = await createAdminClient().auth.admin.updateUserById(input.id, {
      email: input.email,
      email_confirm: true,
    });
    if (error) return { ok: false, message: authErrorMessage(error, "Could not change the email.") };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: input.full_name,
      role: input.role,
      batch_id: input.role === "admin" ? null : input.batch_id,
      roll_number: input.roll_number,
      phone: input.phone,
    })
    .eq("id", input.id);
  if (error) return { ok: false, message: friendlyDbError(error, "Could not save changes.") };
  if (input.role === "student" && input.batch_id) await linkMatchingLogins(input.batch_id);

  if (hasServiceRole()) {
    // Keep app_metadata in step so new sessions carry the right role.
    const admin = createAdminClient();
    const { data } = await admin.auth.admin.getUserById(input.id);
    if (data.user) {
      await admin.auth.admin.updateUserById(input.id, {
        app_metadata: { ...data.user.app_metadata, role: input.role, batch_id: input.batch_id },
      });
    }
  }
  return done("Changes saved.");
});

export const setStudentActive = adminAction(setActiveSchema, async ({ id, active }, currentAdmin) => {
  if (id === currentAdmin.id && !active) return { ok: false, message: "You cannot deactivate your own account." };
  if (!hasServiceRole()) return NO_SERVICE_ROLE;

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ is_active: active }).eq("id", id);
  if (error) return { ok: false, message: friendlyDbError(error, "Could not update the account.") };

  // Ban/unban in Auth so existing sessions cannot be refreshed.
  const { error: banError } = await createAdminClient().auth.admin.updateUserById(id, {
    ban_duration: active ? "none" : BAN_FOREVER,
  });
  if (banError) {
    return { ok: false, message: "Profile updated, but sign-in could not be blocked. Please try again." };
  }
  return done(active ? "Account reactivated." : "Account deactivated. They can no longer sign in.");
});

export const resetStudentPassword = adminAction(resetStudentPasswordSchema, async (input) => {
  if (!hasServiceRole()) return NO_SERVICE_ROLE;
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.getUserById(input.id);
  if (error || !data.user) return { ok: false, message: "That account no longer exists." };

  if (input.mode === "temporary") {
    const { error: updateError } = await admin.auth.admin.updateUserById(input.id, {
      password: input.password,
      app_metadata: { ...data.user.app_metadata, must_change_password: true },
    });
    if (updateError) return { ok: false, message: authErrorMessage(updateError, "Could not set the password.") };
    return done("Temporary password set. They will be asked to change it at next sign-in.");
  }

  if (!data.user.email) return { ok: false, message: "This account has no email address." };
  const { error: mailError } = await admin.auth.resetPasswordForEmail(data.user.email, {
    redirectTo: `${brand.siteUrl}/auth/callback?next=/reset-password`,
  });
  if (mailError) return { ok: false, message: authErrorMessage(mailError, "Could not send the reset email.") };
  return done(`Password reset email sent to ${data.user.email}.`);
});
