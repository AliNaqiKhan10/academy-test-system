import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarCheck2, CalendarClock, CalendarDays, CheckCircle2, Clock, PartyPopper, Trophy } from "lucide-react";
import { ProgressRing } from "@/components/progress-ring";
import { TestCard } from "@/components/test-card";
import { Alert, EmptyState, ProgressBar } from "@/components/ui/misc";
import { requireStudent } from "@/lib/auth/session";
import { buildDashboard, parseTab, STUDENT_TABS, type PhaseSummary } from "@/lib/dashboard";
import type { TestView } from "@/lib/data/tests";
import { listVisibleTests } from "@/lib/data/tests";
import { formatLongDate, formatShortDate, formatTime, greetingFor, zonedNow } from "@/lib/datetime";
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
  const params = await searchParams;
  // Role check and data load run together; RLS limits the data either way.
  const [user, tests] = await Promise.all([requireStudent(), listVisibleTests()]);
  const tab = parseTab(params.tab);
  const rawPhase = Array.isArray(params.phase) ? params.phase[0] : params.phase;

  const phaseId = rawPhase && tests.some((t) => t.phase.id === rawPhase) ? rawPhase : null;
  const { counts, phases, groups, nextTest } = buildDashboard(tests, { tab, phaseId });
  const now = zonedNow();
  const firstName = user.fullName.split(" ")[0];
  const welcome = Array.isArray(params.welcome) ? params.welcome[0] : params.welcome;
  const done = phases.reduce((sum, p) => sum + p.done, 0);
  const total = phases.reduce((sum, p) => sum + p.total, 0);
  const percent = total ? Math.round((done / total) * 100) : 0;

  return (
    <div className="space-y-10">
      <section className="brand-gradient relative animate-rise overflow-hidden rounded-3xl p-6 text-white shadow-[var(--shadow-lift)] sm:p-8">
        <div aria-hidden className="dot-grid absolute inset-0 [mask-image:linear-gradient(to_left,black,transparent_70%)]" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium text-white/70">{formatLongDate(now.date)}</p>
            <h1 className="mt-1 text-3xl font-semibold sm:text-4xl">
              {greetingFor(now.minutes)}, {firstName}
            </h1>
            <p className="mt-2 max-w-md text-white/80">
              {counts.today > 0
                ? `You have ${counts.today} ${counts.today === 1 ? "test" : "tests"} today. You've got this!`
                : counts.upcoming > 0
                  ? `No tests today. ${counts.upcoming} coming up, so keep revising.`
                  : "You're all caught up."}
            </p>
            {nextTest && <NextTestPill test={nextTest} />}
          </div>
          {total > 0 && (
            <div className="flex items-center gap-4 rounded-2xl bg-white/10 p-4 ring-1 ring-inset ring-white/15 backdrop-blur md:flex-col md:gap-2 md:px-6">
              <ProgressRing value={percent} size={92} tone="light" label="Session progress">
                <span className="text-xl font-bold">{percent}%</span>
              </ProgressRing>
              <div className="md:text-center">
                <p className="text-sm font-semibold">Session progress</p>
                <p className="text-xs text-white/70">
                  {done} of {total} tests done
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {(welcome === "password-updated" || !user.batchId) && (
        <div className="space-y-3">
          {welcome === "password-updated" && <Alert tone="success">Your password has been updated.</Alert>}
          {!user.batchId && (
            <Alert tone="info">
              You are not assigned to a class yet, so only tests for all classes are shown. Please contact the academy
              office.
            </Alert>
          )}
        </div>
      )}

      {phases.length > 0 && <PhaseProgressSection phases={phases} activePhase={phaseId} tab={tab} />}

      <section aria-labelledby="tests-heading">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="tests-heading" className="text-2xl font-semibold text-slate-900">
            My tests
          </h2>
          <nav aria-label="Test status" className="grid grid-cols-3 gap-1 rounded-2xl border border-slate-200/70 bg-white/80 p-1 shadow-[var(--shadow-soft)] backdrop-blur">
            {STUDENT_TABS.map(({ id, label }) => {
              const Icon = tabIcons[id];
              const active = id === tab;
              return (
                <Link
                  key={id}
                  href={hrefFor(id, phaseId)}
                scroll={false}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                    active
                      ? "bg-gradient-to-b from-brand-600 to-brand-700 text-white shadow-[var(--shadow-glow)]"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                  )}
                >
                  <Icon className="hidden h-4 w-4 sm:block" aria-hidden />
                  {label}
                  <span
                    className={cn(
                      "min-w-5 rounded-full px-1.5 text-center text-xs",
                      active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600",
                    )}
                  >
                    {counts[id]}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        {phaseId && (
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-sm text-brand-800 ring-1 ring-inset ring-brand-100">
            Showing {phases.find((p) => p.id === phaseId)?.name}
            <Link scroll={false} href={hrefFor(tab, null)} className="font-semibold underline-offset-2 hover:underline">
              Show all
            </Link>
          </p>
        )}

        <div className="space-y-9">
          {groups.length === 0 ? (
            <EmptyState
              icon={tab === "today" ? <PartyPopper /> : <CalendarCheck2 />}
              title={emptyCopy[tab].title}
              description={emptyCopy[tab].description}
            />
          ) : (
            groups.map((group) => (
              <section key={group.phase.id} aria-labelledby={`phase-${group.phase.id}`}>
                <h3 id={`phase-${group.phase.id}`} className="mb-3 flex items-center gap-2.5 text-sm font-semibold text-slate-800">
                  <span className="h-px w-4 bg-brand-300" aria-hidden />
                  {group.phase.name}
                  {group.phase.code && (
                    <span className="rounded-md bg-white px-1.5 py-0.5 text-[0.7rem] font-bold text-slate-500 ring-1 ring-inset ring-slate-200">
                      {group.phase.code}
                    </span>
                  )}
                  <span className="font-normal text-slate-400">
                    {group.tests.length} {group.tests.length === 1 ? "test" : "tests"}
                  </span>
                  <span className="h-px flex-1 bg-gradient-to-r from-slate-200 to-transparent" aria-hidden />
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

function NextTestPill({ test }: { test: TestView }) {
  const time = formatTime(test.startTime);
  return (
    <Link
      href={`/tests/${test.id}`}
      className="group mt-5 inline-flex max-w-full items-center gap-3 rounded-2xl bg-white p-2 pr-4 text-slate-900 shadow-lg shadow-black/20 transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand"
    >
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"
        style={{ backgroundColor: test.subject.color }}
        aria-hidden
      >
        <Clock className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-[0.7rem] font-bold uppercase tracking-wider text-slate-400">
          {test.status === "today" ? "Today's test" : "Next test"}
        </span>
        <span className="block truncate font-semibold">
          {test.subject.name}
          <span className="font-normal text-slate-500">
            {" · "}
            {test.status === "today" ? "" : `${formatShortDate(test.date)}, `}
            {time ?? test.phase.name}
          </span>
        </span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden />
    </Link>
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
  return (
    <section aria-labelledby="progress-heading">
      <div className="mb-4 flex items-baseline justify-between">
        <h2 id="progress-heading" className="text-2xl font-semibold text-slate-900">
          Phases
        </h2>
        <p className="text-sm text-slate-500">Tap a phase to filter</p>
      </div>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {phases.map((phase) => {
          const active = phase.id === activePhase;
          const complete = phase.total > 0 && phase.done === phase.total;
          return (
            <li key={phase.id} className="w-44 shrink-0 snap-start sm:w-auto">
              <Link
                href={hrefFor(tab, active ? null : phase.id)}
                scroll={false}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "block rounded-2xl border bg-white p-4 shadow-[var(--shadow-soft)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                  active ? "border-transparent ring-2 ring-brand" : "border-slate-200/70",
                  complete && !active && "bg-gradient-to-br from-white to-emerald-50/70",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-bold text-slate-900">{phase.name}</span>
                  {complete ? (
                    <Trophy className="h-4 w-4 shrink-0 text-amber-500" aria-label="Completed" />
                  ) : (
                    <span className="text-xs font-semibold text-slate-400">{phase.percent}%</span>
                  )}
                </div>
                <ProgressBar value={phase.percent} label={`${phase.name} progress`} className="mt-3" />
                <p className="mt-2 text-xs text-slate-500">
                  {complete ? "All done" : `${phase.done} of ${phase.total} done`}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
