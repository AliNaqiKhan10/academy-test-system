import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, CalendarDays, CheckCircle2, Plus, Users } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { buttonClasses } from "@/components/ui/button";
import { Card, EmptyState, PageHeader, ProgressBar } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/session";
import { listVisibleTests, type TestView } from "@/lib/data/tests";
import { formatLongDate, formatShortDate, formatTime, zonedNow } from "@/lib/datetime";
import { isFinished } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin overview" };

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default async function AdminOverviewPage() {
  const user = await requireAdmin();
  const supabase = await createClient();
  const [tests, students] = await Promise.all([
    listVisibleTests(),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student").eq("is_active", true),
  ]);

  const today = zonedNow().date;
  const weekEnd = addDays(today, 7);
  const todays = tests.filter((t) => t.date === today);
  const thisWeek = tests.filter((t) => t.date > today && t.date <= weekEnd && t.status !== "cancelled");
  const finished = tests.filter((t) => isFinished(t.status)).length;
  const percent = tests.length ? Math.round((finished / tests.length) * 100) : 0;

  const stats = [
    { label: "Tests today", value: todays.length, icon: CalendarDays, href: "/admin/tests?status=today" },
    { label: "Next 7 days", value: thisWeek.length, icon: CalendarClock, href: "/admin/tests?status=upcoming" },
    { label: "Completed", value: `${finished}/${tests.length}`, icon: CheckCircle2, href: "/admin/tests?status=done" },
    { label: "Active students", value: students.count ?? 0, icon: Users, href: "/admin/students?role=student&status=active" },
  ];

  return (
    <>
      <PageHeader
        title={`Welcome, ${user.fullName.split(" ")[0]}`}
        description={formatLongDate(today)}
        actions={
          <Link href="/admin/tests/new" className={buttonClasses("primary")}>
            <Plus className="h-4 w-4" aria-hidden />
            New test
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, href }) => (
          <Link
            key={label}
            href={href}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-brand-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">{label}</p>
              <Icon className="h-4 w-4 text-brand" aria-hidden />
            </div>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p>
          </Link>
        ))}
      </div>

      <Card className="mt-4 p-4">
        <div className="mb-2 flex justify-between text-sm">
          <span className="font-medium text-slate-700">Session progress</span>
          <span className="text-slate-500">{percent}%</span>
        </div>
        <ProgressBar value={percent} label="Session progress" />
      </Card>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <ScheduleList title="Today" tests={todays} empty="No tests scheduled today." />
        <ScheduleList title="Next 7 days" tests={thisWeek} empty="Nothing scheduled in the next week." />
      </div>
    </>
  );
}

function ScheduleList({ title, tests, empty }: { title: string; tests: TestView[]; empty: string }) {
  return (
    <section aria-labelledby={`schedule-${title}`}>
      <h2 id={`schedule-${title}`} className="mb-3 text-base font-semibold text-slate-900">
        {title}
      </h2>
      {tests.length === 0 ? (
        <EmptyState title={empty} className="py-8" />
      ) : (
        <Card className="divide-y divide-slate-100">
          {tests.slice(0, 12).map((test) => (
            <Link
              key={test.id}
              href={`/admin/tests/${test.id}/edit`}
              className="flex items-center gap-3 px-4 py-3 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
            >
              <span className="h-9 w-1 shrink-0 rounded-full" style={{ backgroundColor: test.subject.color }} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900">
                  {test.title} <span className="font-normal text-slate-500">· {test.batchName ?? "All classes"}</span>
                </p>
                <p className="text-xs text-slate-500">
                  {formatShortDate(test.date)}
                  {formatTime(test.startTime) && ` · ${formatTime(test.startTime)}`} · {test.phase.name}
                </p>
              </div>
              <StatusBadge status={test.status} />
            </Link>
          ))}
        </Card>
      )}
    </section>
  );
}
