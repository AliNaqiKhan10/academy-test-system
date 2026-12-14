import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FilterBar } from "@/components/admin/filter-bar";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/session";
import { fetchAll, listCatalog } from "@/lib/data/admin";
import { isUuid } from "@/lib/data/results";
import { createClient } from "@/lib/supabase/server";
import { ClassListManager, type ClassListRow, type LoginOption } from "./class-list-manager";

export const metadata: Metadata = { title: "Class lists" };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export default async function ClassListPage({ searchParams }: PageProps<"/admin/results/class-list">) {
  const params = await searchParams;
  const wanted = one(params.class);
  // With the class id in the URL, everything loads in one round trip.
  const [, catalog, preloaded] = await Promise.all([requireAdmin(), listCatalog(), isUuid(wanted) ? loadClassList(wanted) : null]);
  const classes = catalog.batches.filter((b) => b.is_active);
  const batch = classes.find((b) => b.id === wanted) ?? classes[0];

  const header = (
    <PageHeader
      title="Class lists"
      description="The students who get results. A student can be listed before they have a login; link the login later so they can see their own results."
      actions={
        <Link href={`/admin/results${batch ? `?class=${batch.id}` : ""}`} className={buttonClasses("outline")}>
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to results
        </Link>
      }
    />
  );
  if (!batch) {
    return (
      <>
        {header}
        <EmptyState title="No classes yet" description="Add a class on the Classes page first." />
      </>
    );
  }

  const { students, logins, markCounts } = preloaded && batch.id === wanted ? preloaded : await loadClassList(batch.id);

  const counts = new Map<string, number>();
  for (const m of markCounts) counts.set(m.student_id, (counts.get(m.student_id) ?? 0) + 1);

  const rows: ClassListRow[] = students.map((s) => ({
    id: s.id,
    name: s.full_name,
    full_name: s.full_name,
    roll_number: s.roll_number,
    batch_id: s.batch_id,
    profile_id: s.profile_id,
    login_email: s.profiles?.email ?? null,
    markCount: counts.get(s.id) ?? 0,
  }));
  const linked = new Map(students.filter((s) => s.profile_id).map((s) => [s.profile_id as string, s.id]));
  const loginOptions: LoginOption[] = logins.map((p) => ({
    id: p.id,
    label: `${p.full_name}${p.email ? ` (${p.email})` : ""}`,
    linkedTo: linked.get(p.id) ?? null,
  }));

  return (
    <>
      {header}
      <FilterBar
        current={{ class: batch.id }}
        filters={[
          {
            name: "class",
            label: "Class",
            allLabel: `${classes[0].name} (default)`,
            options: classes.map((b) => ({ value: b.id, label: b.name })),
          },
        ]}
      />
      <ClassListManager
        rows={rows}
        batch={{ id: batch.id, name: batch.name }}
        classes={classes.map((b) => ({ id: b.id, name: b.name }))}
        logins={loginOptions}
      />
    </>
  );
}

/** Class list, the class's student logins and mark counts, queried together. */
async function loadClassList(batchId: string) {
  const supabase = await createClient();
  const [students, logins, markCounts] = await Promise.all([
    supabase
      .from("students")
      .select("id, full_name, roll_number, batch_id, profile_id, profiles ( email )")
      .eq("batch_id", batchId)
      .order("full_name"),
    supabase
      .from("profiles")
      .select("id, full_name, email, batch_id")
      .eq("role", "student")
      .eq("batch_id", batchId)
      .order("full_name"),
    fetchAll<{ student_id: string }>(
      (from, to) =>
        supabase
          .from("marks")
          .select("student_id, students!inner ( batch_id )")
          .eq("students.batch_id", batchId)
          .order("id")
          .range(from, to) as unknown as PromiseLike<{ data: { student_id: string }[] | null; error: unknown }>,
    ),
  ]);
  if (students.error || logins.error) throw new Error("Could not load the class list.");
  return { students: students.data, logins: logins.data, markCounts };
}
