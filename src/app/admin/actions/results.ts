"use server";

import { revalidatePath } from "next/cache";
import { adminAction, friendlyDbError, type ActionResult } from "@/lib/admin-action";
import { linkMatchingLogins } from "@/lib/data/link-logins";
import { createClient } from "@/lib/supabase/server";
import { classListStudentSchema, idSchema, saveMarksSchema } from "@/lib/validation/admin";

function revalidateResults() {
  revalidatePath("/admin/results", "layout");
  revalidatePath("/results", "layout");
}

export const saveMarks = adminAction(saveMarksSchema, async ({ entries }): Promise<ActionResult> => {
  const supabase = await createClient();
  // One database call, one transaction: either every cell saves or none do.
  const { data, error } = await supabase.rpc("save_marks", { p_entries: entries });
  if (error) return { ok: false, message: friendlyDbError(error, "Could not save the marks.") };
  revalidateResults();
  return { ok: true, message: `Saved ${data} mark${data === 1 ? "" : "s"}.` };
});

export const saveClassListStudent = adminAction(classListStudentSchema, async ({ id, ...fields }): Promise<ActionResult> => {
  const supabase = await createClient();

  if (fields.profile_id) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, batch_id")
      .eq("id", fields.profile_id)
      .maybeSingle();
    if (!profile || profile.role !== "student") return { ok: false, message: "That login is not a student account." };
    if (profile.batch_id !== fields.batch_id) {
      return { ok: false, message: "That login belongs to a different class. Change its class on the Students page first." };
    }
  }

  if (id) {
    const { data: existing } = await supabase.from("students").select("batch_id").eq("id", id).maybeSingle();
    if (!existing) return { ok: false, message: "That student no longer exists." };
    if (existing.batch_id !== fields.batch_id) {
      const { count } = await supabase.from("marks").select("id", { count: "exact", head: true }).eq("student_id", id);
      if (count) {
        return { ok: false, message: "This student already has marks in their current class, so their class can't be changed." };
      }
    }
  }

  const { error } = id
    ? await supabase.from("students").update(fields).eq("id", id)
    : await supabase.from("students").insert(fields);
  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        message: /profile/.test(error.message)
          ? "That login is already linked to another student."
          : "A student with this name is already in this class.",
      };
    }
    return { ok: false, message: friendlyDbError(error, "Could not save the student.") };
  }
  // A new name on the list picks up its login automatically when the names match.
  const linked = fields.profile_id ? 0 : await linkMatchingLogins(fields.batch_id);
  revalidateResults();
  const saved = id ? "Student updated." : "Student added to the class list.";
  return { ok: true, message: linked ? `${saved} Linked to their login.` : saved };
});

/** Link every login in a class to its matching name on the class list. */
export const linkClassLogins = adminAction(idSchema, async ({ id }): Promise<ActionResult> => {
  const linked = await linkMatchingLogins(id);
  revalidateResults();
  return linked
    ? { ok: true, message: `Linked ${linked} login${linked === 1 ? "" : "s"} to the class list.` }
    : { ok: false, message: "No logins matched a name on this class list. Link them one by one with Edit." };
});

export const deleteClassListStudent = adminAction(idSchema, async ({ id }): Promise<ActionResult> => {
  const supabase = await createClient();
  const { error, count } = await supabase.from("students").delete({ count: "exact" }).eq("id", id);
  if (error) return { ok: false, message: friendlyDbError(error, "Could not delete the student.") };
  if (!count) return { ok: false, message: "That student no longer exists." };
  revalidateResults();
  return { ok: true, message: "Student and their marks deleted." };
});
