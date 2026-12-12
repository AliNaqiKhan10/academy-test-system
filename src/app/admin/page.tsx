import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, CalendarDays, CheckCircle2, Plus, Users } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { ProgressRing } from "@/components/progress-ring";
import { Card, EmptyState } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/session";
import { listVisibleTests, type TestView } from "@/lib/data/tests";
import { dateParts, formatLongDate, formatTime, greetingFor, zonedNow } from "@/lib/datetime";
import { isFinished } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { tint } from "@/components/test-card";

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

  const now = zonedNow();
  const today = now.date;
  const weekEnd = addDays(today, 7);
  const todays = tests.filter((t) => t.date === today);
  const thisWeek = tests.filter((t) => t.date > today && t.date <= weekEnd && t.status !== "cancelled");
  const finished = tests.filter((t) => isFinished(t.status)).length;
  const percent = tests.length ? Math.round((finished / tests.length) * 100) : 0;

  const stats = [
    { label: "Tests today", value: todays.length, icon: CalendarDays, href: "/admin/tests?status=today", tone: "bg-amber-50 text-amber-600 ring-amber-100" },
    { label: "Next 7 days", value: thisWeek.length, icon: CalendarClock, href: "/admin/tests?status=upcoming", tone: "bg-sky-50 text-sky-600 ring-sky-100" },
    { label: "Completed", value: `${finished}/${tests.length}`, icon: CheckCircle2, href: "/admin/tests?status=done", tone: "bg-emerald-50 text-emerald-600 ring-emerald-100" },
    { label: "Active students", value: students.count ?? 0, icon: Users, href: "/admin/students?role=student&status=active", tone: "bg-violet-50 text-violet-600 ring-violet-100" },
  ];

  return (
    <div className="space-y-8">
      <section className="brand-gradient relative animate-rise overflow-hidden rounded-3xl p-6 text-white shadow-[var(--shadow-lift)] sm:p-8">
        <div aria-hidden className="dot-grid absolute inset-0 [mask-image:linear-gradient(to_left,black,transparent_70%)]" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-medium text-white/70">{formatLongDate(today)}</p>
            <h1 className="mt-1 text-3xl font-semibold sm:text-4xl">
              {greetingFor(now.minutes)}, {user.fullName.split(" ")[0]}
            </h1>
            <p className="mt-2 text-white/80">
              {todays.length > 0
                ? `${todays.length} ${todays.length === 1 ? "test is" : "tests are"} scheduled today.`
                : "No tests scheduled today."}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                href="/admin/tests/new"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-brand-800 shadow-lg shadow-black/15 transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand"
              >
                <Plus className="h-4 w-4" aria-hidden />
                New test
              </Link>
              <Link
                href="/admin/students"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-white/10 px-4 text-sm font-semibold text-white ring-1 ring-inset ring-white/20 transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Users className="h-4 w-4" aria-hidden />
                Manage students
              </Link>
            </div>
          </div>
          <div className="flex items-center gap-4 rounded-2xl bg-white/10 p-4 ring-1 ring-inset ring-white/15 backdrop-blur md:flex-col md:gap-2 md:px-6">
            <ProgressRing value={percent} size={92} tone="light" label="Session progress">
              <span className="text-xl font-bold">{percent}%</span>
            </ProgressRing>
            <div className="md:text-center">
              <p className="text-sm font-semibold">Session progress</p>
              <p className="text-xs text-white/70">
                {finished} of {tests.length} done
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, href, tone }) => (
          <Link
            key={label}
            href={href}
            className="group rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[var(--shadow-soft)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:p-5"
          >
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ring-inset ${tone}`}>
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
            <p className="mt-0.5 text-sm font-medium text-slate-500">{label}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ScheduleList title="Today" tests={todays} empty="No tests scheduled today." />
        <ScheduleList title="Next 7 days" tests={thisWeek} empty="Nothing scheduled in the next week." />
      </div>
    </div>
  );
}

function ScheduleList({ title, tests, empty }: { title: string; tests: TestView[]; empty: string }) {
  return (
    <section aria-labelledby={`schedule-${title}`}>
      <h2 id={`schedule-${title}`} className="mb-3 text-xl font-semibold text-slate-900">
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
              className="flex items-center gap-3 px-4 py-3 transition first:rounded-t-2xl last:rounded-b-2xl hover:bg-brand-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
            >
              <span
                className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl"
                style={{ backgroundColor: tint(test.subject.color, 12), color: test.subject.color }}
                aria-hidden
              >
                <span className="text-[0.6rem] font-bold uppercase">{dateParts(test.date).month}</span>
                <span className="text-base font-bold leading-none text-slate-900">{dateParts(test.date).day}</span>
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900">
                  {test.title} <span className="font-normal text-slate-500">· {test.batchName ?? "All classes"}</span>
                </p>
                <p className="text-xs text-slate-500">
                  {dateParts(test.date).weekday}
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
