import "server-only";
import { pairByName } from "@/lib/name-match";
import { createClient } from "@/lib/supabase/server";

/**
 * Link a class's unlinked student logins to their unlinked names on the class
 * list, where the names match without doubt. Runs as the signed-in admin, so
 * RLS still applies. Returns how many links were made.
 */
export async function linkMatchingLogins(batchId: string): Promise<number> {
  const supabase = await createClient();
  const [listed, logins] = await Promise.all([
    supabase.from("students").select("id, full_name, profile_id").eq("batch_id", batchId),
    supabase.from("profiles").select("id, full_name").eq("role", "student").eq("batch_id", batchId),
  ]);
  if (listed.error || logins.error) return 0;

  const taken = new Set(listed.data.map((s) => s.profile_id).filter(Boolean));
  const pairs = pairByName(
    logins.data.filter((p) => !taken.has(p.id)).map((p) => ({ id: p.id, name: p.full_name })),
    listed.data.filter((s) => !s.profile_id).map((s) => ({ id: s.id, name: s.full_name })),
  );

  const results = await Promise.all(
    pairs.map(({ loginId, studentId }) =>
      supabase.from("students").update({ profile_id: loginId }).eq("id", studentId).is("profile_id", null),
    ),
  );
  return results.filter((r) => !r.error).length;
}
