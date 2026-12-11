import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/session";
import { countTestsBy } from "@/lib/data/admin";
import { createClient } from "@/lib/supabase/server";
import { PhasesManager } from "./phases-manager";

export const metadata: Metadata = { title: "Phases" };

export default async function PhasesPage() {
  await requireAdmin();
  const supabase = await createClient();
  const [{ data, error }, counts] = await Promise.all([
    supabase.from("phases").select("id, name, code, description, sort_order").order("sort_order").order("name"),
    countTestsBy("phase_id"),
  ]);
  if (error) throw new Error("Could not load phases.");

  return (
    <>
      <PageHeader title="Phases" description="Group tests into phases. Students see progress for each phase." />
      <PhasesManager rows={(data ?? []).map((p) => ({ ...p, testCount: counts.get(p.id) ?? 0 }))} />
    </>
  );
}
