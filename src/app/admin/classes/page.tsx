import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/session";
import { countTestsBy } from "@/lib/data/admin";
import { createClient } from "@/lib/supabase/server";
import { ClassesManager } from "./classes-manager";

export const metadata: Metadata = { title: "Classes" };

export default async function ClassesPage() {
  await requireAdmin();
  const supabase = await createClient();
  const [{ data, error }, testCounts, students] = await Promise.all([
    supabase.from("batches").select("id, name, description, sort_order, is_active").order("sort_order").order("name"),
    countTestsBy("batch_id"),
    supabase.from("profiles").select("batch_id").eq("role", "student"),
  ]);
  if (error || students.error) throw new Error("Could not load classes.");

  const studentCounts = new Map<string, number>();
  for (const s of students.data) if (s.batch_id) studentCounts.set(s.batch_id, (studentCounts.get(s.batch_id) ?? 0) + 1);

  return (
    <>
      <PageHeader
        title="Classes"
        description="Students belong to one class and see that class's tests plus tests set for all classes."
      />
      <ClassesManager
        rows={(data ?? []).map((b) => ({
          ...b,
          testCount: testCounts.get(b.id) ?? 0,
          studentCount: studentCounts.get(b.id) ?? 0,
        }))}
      />
    </>
  );
}
