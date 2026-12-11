import "server-only";
import { createClient } from "@/lib/supabase/server";

const PAGE = 1000;

/**
 * Fetch every row of a query in pages of 1000, since PostgREST caps a single
 * response at the project's "max rows" setting (1000 by default).
 */
export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error("Could not load data.");
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

/** Number of tests per phase/subject/batch, for "in use" hints and delete guards. */
export async function countTestsBy(column: "phase_id" | "subject_id" | "batch_id"): Promise<Map<string, number>> {
  const supabase = await createClient();
  const data = await fetchAll((from, to) => supabase.from("tests").select(column).order("id").range(from, to));
  const counts = new Map<string, number>();
  for (const row of data as unknown as Record<string, string | null>[]) {
    const key = row[column];
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export async function listCatalog() {
  const supabase = await createClient();
  const [phases, subjects, batches] = await Promise.all([
    supabase.from("phases").select("id, name, code").order("sort_order").order("name"),
    supabase.from("subjects").select("id, name, code, color").order("sort_order").order("name"),
    supabase.from("batches").select("id, name, is_active").order("sort_order").order("name"),
  ]);
  if (phases.error || subjects.error || batches.error) throw new Error("Could not load phases, subjects or classes.");
  return { phases: phases.data, subjects: subjects.data, batches: batches.data };
}

export type Catalog = Awaited<ReturnType<typeof listCatalog>>;
