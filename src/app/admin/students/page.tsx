import type { Metadata } from "next";
import { FilterBar } from "@/components/admin/filter-bar";
import { Alert, PageHeader } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/session";
import { hasServiceRole } from "@/lib/env.server";
import { fetchAll, listCatalog } from "@/lib/data/admin";
import { createClient } from "@/lib/supabase/server";
import { StudentsManager, type StudentRowView } from "./students-manager";

export const metadata: Metadata = { title: "Students" };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export default async function StudentsPage({ searchParams }: PageProps<"/admin/students">) {
  const me = await requireAdmin();
  const params = await searchParams;
  const filters = {
    class: one(params.class),
    role: one(params.role),
    status: one(params.status),
    q: one(params.q).toLowerCase().slice(0, 100),
  };

  const supabase = await createClient();
  const [catalog, profiles] = await Promise.all([
    listCatalog(),
    fetchAll((from, to) =>
      supabase
        .from("profiles")
        .select("id, full_name, email, role, batch_id, roll_number, phone, is_active, created_at, batches(name)")
        .order("full_name")
        .order("id")
        .range(from, to),
    ),
  ]);

  const rows: StudentRowView[] = profiles
    .map((p) => ({
      id: p.id,
      full_name: p.full_name,
      email: p.email ?? "",
      role: p.role,
      batch_id: p.batch_id,
      batch_name: p.batches?.name ?? null,
      roll_number: p.roll_number,
      phone: p.phone,
      is_active: p.is_active,
      created_at: p.created_at,
      is_me: p.id === me.id,
    }))
    .filter(
      (p) =>
        (!filters.class || (filters.class === "none" ? !p.batch_id : p.batch_id === filters.class)) &&
        (!filters.role || p.role === filters.role) &&
        (!filters.status || (filters.status === "active" ? p.is_active : !p.is_active)) &&
        (!filters.q ||
          p.full_name.toLowerCase().includes(filters.q) ||
          p.email.toLowerCase().includes(filters.q) ||
          (p.roll_number ?? "").toLowerCase().includes(filters.q)),
    );

  const studentCount = profiles.filter((p) => p.role === "student" && p.is_active).length;

  return (
    <>
      <PageHeader
        title="Students"
        description={`${studentCount} active students. Accounts are created here; there is no public sign-up.`}
      />
      {!hasServiceRole() && (
        <Alert tone="error" className="mb-4">
          SUPABASE_SERVICE_ROLE_KEY is not set on the server, so accounts cannot be created or changed. Add it to the
          environment variables and redeploy.
        </Alert>
      )}
      <FilterBar
        search={{ name: "q", placeholder: "Name, email or roll number…" }}
        filters={[
          {
            name: "class",
            label: "Class",
            allLabel: "All classes",
            options: [...catalog.batches.map((b) => ({ value: b.id, label: b.name })), { value: "none", label: "No class" }],
          },
          {
            name: "role",
            label: "Role",
            allLabel: "All roles",
            options: [
              { value: "student", label: "Students" },
              { value: "admin", label: "Admins" },
            ],
          },
          {
            name: "status",
            label: "Status",
            allLabel: "Any status",
            options: [
              { value: "active", label: "Active" },
              { value: "inactive", label: "Deactivated" },
            ],
          },
        ]}
      />
      <StudentsManager rows={rows} batches={catalog.batches} total={profiles.length} />
    </>
  );
}
