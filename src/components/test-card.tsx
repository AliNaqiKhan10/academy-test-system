import Link from "next/link";
import { CalendarDays, ChevronRight, Clock, FileText } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { SyllabusList } from "@/components/syllabus-list";
import { formatShortDate, formatTimeRange } from "@/lib/datetime";
import type { TestView } from "@/lib/data/tests";
import { cn } from "@/lib/utils";

export function TestCard({
  test,
  href,
  compact = false,
  highlight = false,
}: {
  test: TestView;
  href: string;
  compact?: boolean;
  highlight?: boolean;
}) {
  const time = formatTimeRange(test.startTime, test.durationMinutes);
  return (
    <article
      className={cn(
        "group relative overflow-hidden rounded-xl border bg-white shadow-sm transition hover:shadow-md",
        highlight ? "border-brand-200 ring-2 ring-brand-100" : "border-slate-200",
        test.status === "cancelled" && "opacity-75",
      )}
    >
      <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: test.subject.color }} />
      <div className="p-4 pl-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {test.title === test.subject.name ? (
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {test.phase.name}
                {test.batchName ? ` · ${test.batchName}` : ""}
              </p>
            ) : (
              <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: test.subject.color }}>
                {test.subject.name}
              </p>
            )}
            <h3 className="mt-0.5 truncate text-base font-semibold text-slate-900">
              <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none">
                {test.title}
              </Link>
            </h3>
          </div>
          <StatusBadge status={test.status} className="shrink-0" />
        </div>

        <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-slate-600">
          <div className="flex items-center gap-1.5">
            <dt className="sr-only">Date</dt>
            <CalendarDays className="h-4 w-4 text-slate-400" aria-hidden />
            <dd>{formatShortDate(test.date)}</dd>
          </div>
          {time && (
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Time</dt>
              <Clock className="h-4 w-4 text-slate-400" aria-hidden />
              <dd>{time}</dd>
            </div>
          )}
          {test.totalMarks && (
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Total marks</dt>
              <FileText className="h-4 w-4 text-slate-400" aria-hidden />
              <dd>{test.totalMarks} marks</dd>
            </div>
          )}
        </dl>

        {test.statusNote && (test.status === "postponed" || test.status === "cancelled") && (
          <p className="mt-2 text-sm text-violet-700">{test.statusNote}</p>
        )}

        {!compact && <SyllabusList topics={test.topics} className="mt-3" />}

        <ChevronRight
          className="absolute bottom-4 right-3 h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500"
          aria-hidden
        />
      </div>
    </article>
  );
}
