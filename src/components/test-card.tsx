import Link from "next/link";
import { ArrowUpRight, Clock, FileText } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { SyllabusList } from "@/components/syllabus-list";
import { dateParts, formatTimeRange } from "@/lib/datetime";
import type { TestView } from "@/lib/data/tests";
import { cn } from "@/lib/utils";

/** Soft tint of a subject colour, for backgrounds and rings. */
export const tint = (color: string, percent: number) => `color-mix(in oklab, ${color} ${percent}%, white)`;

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
  const { weekday, day, month } = dateParts(test.date);
  const color = test.subject.color;
  const eyebrow =
    test.title === test.subject.name
      ? [test.phase.name, test.batchName].filter(Boolean).join(" · ")
      : test.subject.name;

  return (
    <article
      className={cn(
        "group relative flex gap-4 rounded-2xl border bg-white p-4 shadow-[var(--shadow-soft)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)] sm:p-5",
        highlight ? "border-transparent ring-2 ring-brand-300" : "border-slate-200/70",
        test.status === "cancelled" && "opacity-70",
        test.status === "done" && "bg-white/80",
      )}
    >
      <div
        className="flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-xl ring-1 ring-inset"
        style={{ backgroundColor: tint(color, 10), color, ["--tw-ring-color" as string]: tint(color, 30) }}
        aria-hidden
      >
        <span className="text-[0.65rem] font-bold uppercase tracking-wider opacity-80">{weekday}</span>
        <span className="text-2xl font-bold leading-none text-slate-900">{day}</span>
        <span className="text-[0.65rem] font-semibold uppercase tracking-wider opacity-80">{month}</span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[0.7rem] font-semibold uppercase tracking-wider text-slate-400">{eyebrow}</p>
            <h3 className="mt-0.5 truncate text-[1.05rem] font-bold text-slate-900">
              <Link href={href} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand">
                {test.title}
              </Link>
            </h3>
          </div>
          <StatusBadge status={test.status} className="shrink-0" />
        </div>

        <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
          <dt className="sr-only">Date</dt>
          <dd className="sr-only">{`${weekday} ${day} ${month}`}</dd>
          {time && (
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Time</dt>
              <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden />
              <dd>{time}</dd>
            </div>
          )}
          {test.totalMarks && (
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Total marks</dt>
              <FileText className="h-3.5 w-3.5 text-slate-400" aria-hidden />
              <dd>{test.totalMarks} marks</dd>
            </div>
          )}
        </dl>

        {test.statusNote && (test.status === "postponed" || test.status === "cancelled") && (
          <p className="mt-2 rounded-lg bg-violet-50 px-2.5 py-1.5 text-sm text-violet-800">{test.statusNote}</p>
        )}

        {!compact && <SyllabusList topics={test.topics} className="mt-3" />}
      </div>

      <ArrowUpRight
        className="absolute bottom-4 right-4 h-4 w-4 text-slate-300 opacity-0 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand group-hover:opacity-100"
        aria-hidden
      />
    </article>
  );
}
