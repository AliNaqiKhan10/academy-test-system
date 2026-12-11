import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck2, CalendarClock, CalendarDays, CheckCircle2, Sparkles } from "lucide-react";
import { Alert, EmptyState, ProgressBar } from "@/components/ui/misc";
import { TestCard } from "@/components/test-card";
import { requireStudent } from "@/lib/auth/session";
import { buildDashboard, parseTab, STUDENT_TABS, type PhaseSummary } from "@/lib/dashboard";
import { listVisibleTests } from "@/lib/data/tests";
import { formatLongDate, formatTimeRange, zonedNow } from "@/lib/datetime";
import type { StudentTab } from "@/lib/status";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "My tests" };

const emptyCopy: Record<StudentTab, { title: string; description: string }> = {
  today: { title: "No tests today", description: "Enjoy the break, or get ahead on your next syllabus." },
  upcoming: { title: "Nothing scheduled yet", description: "New tests will appear here as soon as they are added." },
  completed: { title: "No completed tests yet", description: "Tests move here once they are done." },
};

const tabIcons = { today: CalendarDays, upcoming: CalendarClock, completed: CheckCircle2 };

function hrefFor(tab: StudentTab, phase: string | null) {
  const params = new URLSearchParams();
  if (tab !== "today") params.set("tab", tab);
  if (phase) params.set("phase", phase);
  const query = params.toString();
  return query ? `/dashboard?${query}` : "/dashboard";
}

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const user = await requireStudent();
  const params = await searchParams;
  const tab = parseTab(params.tab);
  const rawPhase = Array.isArray(params.phase) ? params.phase[0] : params.phase;

  const tests = await listVisibleTests();
  const phaseId = rawPhase && tests.some((t) => t.phase.id === rawPhase) ? rawPhase : null;
  const { counts, phases, groups, nextTest } = buildDashboard(tests, { tab, phaseId });
  const today = zonedNow().date;
  const firstName = user.fullName.split(" ")[0];
  const welcome = Array.isArray(params.welcome) ? params.welcome[0] : params.welcome;

  return (
    <div className="space-y-8">
      <section>
        <p className="text-sm text-slate-500">{formatLongDate(today)}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          Hello, {firstName}
        </h1>
        {welcome === "password-updated" && (
          <Alert tone="success" className="mt-4">
            Your password has been updated.
          </Alert>
        )}
        {!user.batchId && (
          <Alert tone="info" className="mt-4">
            You are not assigned to a class yet, so only tests for all classes are shown. Please contact the academy
            office.
          </Alert>
        )}
        {nextTest && (
          <Link
            href={`/tests/${nextTest.id}`}
            className="mt-5 flex items-center gap-4 rounded-xl bg-brand p-4 text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <Sparkles className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-medium uppercase tracking-wide text-white/80">
                {nextTest.status === "today" ? "Today's test" : "Next test"}
              </span>
              <span className="block truncate font-semibold">
                {nextTest.subject.name} · {nextTest.phase.name}
              </span>
              <span className="block text-sm text-white/85">
                {formatLongDate(nextTest.date)}
                {formatTimeRange(nextTest.startTime, nextTest.durationMinutes) &&
                  ` · ${formatTimeRange(nextTest.startTime, nextTest.durationMinutes)}`}
              </span>
            </span>
          </Link>
        )}
      </section>

      {phases.length > 0 && <PhaseProgressSection phases={phases} activePhase={phaseId} tab={tab} />}

      <section aria-labelledby="tests-heading">
        <h2 id="tests-heading" className="sr-only">
          Tests
        </h2>
        <nav aria-label="Test status" className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1">
          {STUDENT_TABS.map(({ id, label }) => {
            const Icon = tabIcons[id];
            const active = id === tab;
            return (
              <Link
                key={id}
                href={hrefFor(id, phaseId)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                  active ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900",
                )}
              >
                <Icon className="hidden h-4 w-4 sm:block" aria-hidden />
                {label}
                <span
                  className={cn(
                    "rounded-full px-1.5 text-xs",
                    active ? "bg-brand-100 text-brand-800" : "bg-slate-300/60 text-slate-700",
                  )}
                >
                  {counts[id]}
                </span>
              </Link>
            );
          })}
        </nav>

        {phaseId && (
          <p className="mt-3 text-sm text-slate-600">
            Showing {phases.find((p) => p.id === phaseId)?.name}.{" "}
            <Link href={hrefFor(tab, null)} className="font-medium text-brand hover:underline">
              Show all phases
            </Link>
          </p>
        )}

        <div className="mt-6 space-y-8">
          {groups.length === 0 ? (
            <EmptyState
              icon={<CalendarCheck2 className="h-10 w-10" />}
              title={emptyCopy[tab].title}
              description={emptyCopy[tab].description}
            />
          ) : (
            groups.map((group) => (
              <section key={group.phase.id} aria-labelledby={`phase-${group.phase.id}`}>
                <h3 id={`phase-${group.phase.id}`} className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
                  {group.phase.name}
                  {group.phase.code && (
                    <span className="rounded bg-slate-200 px-1.5 py-0.5 text-xs font-medium text-slate-600">
                      {group.phase.code}
                    </span>
                  )}
                  <span className="text-slate-400">·</span>
                  <span className="font-normal text-slate-500">
                    {group.tests.length} {group.tests.length === 1 ? "test" : "tests"}
                  </span>
                </h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {group.tests.map((test) => (
                    <TestCard
                      key={test.id}
                      test={test}
                      href={`/tests/${test.id}`}
                      compact={tab === "completed"}
                      highlight={test.id === nextTest?.id}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

function PhaseProgressSection({
  phases,
  activePhase,
  tab,
}: {
  phases: PhaseSummary[];
  activePhase: string | null;
  tab: StudentTab;
}) {
  const totalDone = phases.reduce((sum, p) => sum + p.done, 0);
  const total = phases.reduce((sum, p) => sum + p.total, 0);
  return (
    <section aria-labelledby="progress-heading">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 id="progress-heading" className="text-base font-semibold text-slate-900">
          Phase progress
        </h2>
        <p className="text-sm text-slate-500">
          {totalDone} of {total} tests done
        </p>
      </div>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {phases.map((phase) => {
          const active = phase.id === activePhase;
          const complete = phase.total > 0 && phase.done === phase.total;
          return (
            <li key={phase.id} className="w-44 shrink-0 snap-start sm:w-auto">
              <Link
                href={hrefFor(tab, active ? null : phase.id)}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "block rounded-xl border bg-white p-3 shadow-sm transition hover:border-brand-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                  active ? "border-brand ring-2 ring-brand-100" : "border-slate-200",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-slate-900">{phase.name}</span>
                  {complete && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Completed" />}
                </div>
                <ProgressBar value={phase.percent} label={`${phase.name} progress`} className="mt-2" />
                <p className="mt-1.5 text-xs text-slate-500">
                  {phase.done}/{phase.total} done
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
