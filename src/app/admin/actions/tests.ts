"use server";

import { z } from "zod";
import { adminAction, friendlyDbError, revalidateSchedule } from "@/lib/admin-action";
import { createClient } from "@/lib/supabase/server";
import { idSchema, testSchema, testStatusSchema } from "@/lib/validation/admin";

const saveSchema = testSchema.extend({
  id: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable())
    .optional(),
});

export const saveTest = adminAction(saveSchema, async (input, admin) => {
  const { id, topics, ...fields } = input;
  const supabase = await createClient();

  let testId = id ?? null;
  if (testId) {
    const { error } = await supabase.from("tests").update(fields).eq("id", testId);
    if (error) return { ok: false, message: friendlyDbError(error, "Could not save the test.") };
  } else {
    const { data, error } = await supabase
      .from("tests")
      .insert({ ...fields, created_by: admin.id })
      .select("id")
      .single();
    if (error || !data) return { ok: false, message: friendlyDbError(error, "Could not create the test.") };
    testId = data.id;
  }

  const { error: topicsError } = await supabase.rpc("replace_syllabus_topics", {
    p_test_id: testId,
    p_topics: topics,
  });
  if (topicsError) {
    return { ok: false, message: friendlyDbError(topicsError, "The test was saved but the syllabus could not be.") };
  }

  revalidateSchedule();
  return { ok: true, message: id ? "Test updated." : "Test created.", values: { id: testId } };
});

export const setTestStatus = adminAction(testStatusSchema, async ({ id, manual_status }) => {
  const supabase = await createClient();
  const { error } = await supabase
    .from("tests")
    .update({ manual_status: manual_status === "auto" ? null : manual_status })
    .eq("id", id);
  if (error) return { ok: false, message: friendlyDbError(error, "Could not change the status.") };
  revalidateSchedule();
  return { ok: true, message: "Status updated." };
});

export const deleteTest = adminAction(idSchema, async ({ id }) => {
  const supabase = await createClient();
  const { error, count } = await supabase.from("tests").delete({ count: "exact" }).eq("id", id);
  if (error) return { ok: false, message: friendlyDbError(error, "Could not delete the test.") };
  if (!count) return { ok: false, message: "That test no longer exists." };
  revalidateSchedule();
  return { ok: true, message: "Test deleted." };
});
