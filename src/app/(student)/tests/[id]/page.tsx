import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock, FileText, Hourglass, Info, Layers } from "lucide-react";
import { Card } from "@/components/ui/misc";
import { StatusBadge } from "@/components/status-badge";
import { SyllabusList } from "@/components/syllabus-list";
import { requireStudent } from "@/lib/auth/session";
import { getVisibleTest } from "@/lib/data/tests";
import { formatDuration, formatLongDate, formatTimeRange } from "@/lib/datetime";

export async function generateMetadata({ params }: PageProps<"/tests/[id]">): Promise<Metadata> {
  const { id } = await params;
  const test = await getVisibleTest(id).catch(() => null);
  return { title: test ? `${test.subject.name} · ${test.phase.name}` : "Test" };
}

export default async function TestDetailPage({ params }: PageProps<"/tests/[id]">) {
  await requireStudent();
  const { id } = await params;
  // RLS returns nothing for tests outside the student's class, so they 404.
  const test = await getVisibleTest(id);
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
      <Link
        href="/dashboard"
        className="mb-5 inline-flex items-center gap-1.5 rounded text-sm font-medium text-slate-600 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Back to my tests
      </Link>

      <Card className="overflow-hidden">
        <div className="h-1.5" style={{ backgroundColor: test.subject.color }} aria-hidden />
        <div className="p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide" style={{ color: test.subject.color }}>
                {test.subject.name}
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{test.title}</h1>
            </div>
            <StatusBadge status={test.status} className="text-sm" />
          </div>

          {test.statusNote && (
            <p className="mt-4 rounded-lg bg-violet-50 px-3 py-2 text-sm text-violet-800">{test.statusNote}</p>
          )}

          <dl className="mt-6 grid gap-4 sm:grid-cols-2">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
                  <dd className="text-sm font-medium text-slate-900">{value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>

        <div className="border-t border-slate-100 p-5 sm:p-7">
          <h2 className="text-base font-semibold text-slate-900">Syllabus</h2>
          <SyllabusList topics={test.topics} numbered className="mt-3" />
        </div>

        {test.instructions && (
          <div className="border-t border-slate-100 bg-slate-50 p-5 sm:p-7">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Info className="h-4 w-4 text-brand" aria-hidden />
              Instructions
            </h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{test.instructions}</p>
          </div>
        )}
      </Card>
    </div>
  );
}
