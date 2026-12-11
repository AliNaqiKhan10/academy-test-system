import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/session";
import { countTestsBy } from "@/lib/data/admin";
import { createClient } from "@/lib/supabase/server";
import { SubjectsManager } from "./subjects-manager";

export const metadata: Metadata = { title: "Subjects" };

export default async function SubjectsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const [{ data, error }, counts] = await Promise.all([
    supabase.from("subjects").select("id, name, code, color, sort_order").order("sort_order").order("name"),
    countTestsBy("subject_id"),
  ]);
  if (error) throw new Error("Could not load subjects.");

  return (
    <>
      <PageHeader title="Subjects" description="Subjects available when scheduling tests." />
      <SubjectsManager rows={(data ?? []).map((s) => ({ ...s, testCount: counts.get(s.id) ?? 0 }))} />
    </>
  );
}
