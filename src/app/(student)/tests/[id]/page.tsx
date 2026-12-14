import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { ArrowLeft, CalendarDays, Clock, FileText, Hourglass, Info, Layers } from "lucide-react";
import { Card } from "@/components/ui/misc";
import { StatusBadge } from "@/components/status-badge";
import { SyllabusList } from "@/components/syllabus-list";
import { requireStudent } from "@/lib/auth/session";
import { getVisibleTest } from "@/lib/data/tests";
import { tint } from "@/components/test-card";
import { formatDuration, formatLongDate, formatTimeRange } from "@/lib/datetime";

export async function generateMetadata({ params }: PageProps<"/tests/[id]">): Promise<Metadata> {
  const { id } = await params;
  const test = await getVisibleTest(id).catch(() => null);
  return { title: test ? `${test.subject.name} · ${test.phase.name}` : "Test" };
}

export default async function TestDetailPage({ params }: PageProps<"/tests/[id]">) {
  const { id } = await params;
  // RLS returns nothing for tests outside the student's class, so they 404.
  const [, test] = await Promise.all([requireStudent(), getVisibleTest(id)]);
  if (!test) notFound();

  const facts = [
    { icon: CalendarDays, label: "Date", value: formatLongDate(test.date) },
    { icon: Clock, label: "Time", value: formatTimeRange(test.startTime, test.durationMinutes) ?? "To be announced" },
    { icon: Hourglass, label: "Duration", value: formatDuration(test.durationMinutes) ?? "To be announced" },
    { icon: FileText, label: "Total marks", value: test.totalMarks ? String(test.totalMarks) : "To be announced" },
    { icon: Layers, label: "Phase", value: test.phase.code ? `${test.phase.name} (${test.phase.code})` : test.phase.name },
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <BackLink
        href="/dashboard"
        className="mb-5 inline-flex items-center gap-1.5 rounded text-sm font-medium text-slate-600 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Back to my tests
      </BackLink>

      <Card className="animate-rise overflow-hidden">
        <div
          className="relative overflow-hidden px-5 pb-6 pt-7 sm:px-8 sm:pt-9"
          style={{ background: `linear-gradient(135deg, ${tint(test.subject.color, 16)}, ${tint(test.subject.color, 4)} 70%)` }}
        >
          <div
            aria-hidden
            className="absolute -right-12 -top-16 h-48 w-48 rounded-full opacity-20 blur-2xl"
            style={{ backgroundColor: test.subject.color }}
          />
          <div className="relative flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-wider" style={{ color: test.subject.color }}>
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: test.subject.color }} aria-hidden />
                {test.subject.name}
              </p>
              <h1 className="mt-2 text-3xl font-semibold text-slate-900 sm:text-4xl">{test.title}</h1>
              <p className="mt-1 text-slate-600">
                {test.phase.name}
                {test.batchName ? ` · ${test.batchName}` : ""}
              </p>
            </div>
            <StatusBadge status={test.status} className="text-sm" />
          </div>
        </div>
        <div className="p-5 sm:p-8">

          {test.statusNote && (
            <p className="mb-5 rounded-xl bg-violet-50 px-3.5 py-2.5 text-sm text-violet-800 ring-1 ring-inset ring-violet-100">{test.statusNote}</p>
          )}

          <dl className="grid gap-3 sm:grid-cols-2">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand shadow-sm ring-1 ring-slate-200/70">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
                  <dd className="text-sm font-semibold text-slate-900">{value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>

        <div className="border-t border-slate-100 p-5 sm:p-8">
          <h2 className="text-xl font-semibold text-slate-900">Syllabus</h2>
          <SyllabusList topics={test.topics} numbered className="mt-3" />
        </div>

        {test.instructions && (
          <div className="border-t border-amber-100 bg-amber-50/50 p-5 sm:p-8">
            <h2 className="flex items-center gap-2 text-xl font-semibold text-slate-900">
              <Info className="h-5 w-5 text-amber-600" aria-hidden />
              Instructions
            </h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{test.instructions}</p>
          </div>
        )}
      </Card>
    </div>
  );
}
