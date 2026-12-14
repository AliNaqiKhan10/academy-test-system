import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Award, ClipboardList } from "lucide-react";
import { GradeBadge } from "@/components/grade-badge";
import { ProgressRing } from "@/components/progress-ring";
import { Card, EmptyState, PageHeader } from "@/components/ui/misc";
import { getSessionUserId, requireStudent } from "@/lib/auth/session";
import { getStudentRecordForProfile, loadStudentPhases } from "@/lib/data/results";
import { formatMarks, formatPercent } from "@/lib/results";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "My results" };

export default async function ResultsPage() {
  const userId = await getSessionUserId();
  const [, record] = await Promise.all([requireStudent(), userId ? getStudentRecordForProfile(userId) : null]);

  if (!record) {
    return (
      <>
        <PageHeader title="My results" />
        <EmptyState
          icon={<ClipboardList className="h-10 w-10" />}
          title="Your results aren't linked yet"
          description="Ask the academy office to link your login to your name on the class list. Your results will appear here straight away."
        />
      </>
    );
  }

  const phases = await loadStudentPhases(record);
  const best = phases.reduce<(typeof phases)[number] | null>(
    (top, p) => ((p.result.percent ?? -1) > (top?.result.percent ?? -1) ? p : top),
    null,
  );

  return (
    <>
      <PageHeader
        title="My results"
        description={`${record.fullName} · ${record.batchName ?? "No class"}${record.rollNumber ? ` · Roll no. ${record.rollNumber}` : ""}`}
      />
      {phases.length === 0 ? (
        <EmptyState
          icon={<Award className="h-10 w-10" />}
          title="No results yet"
          description="Your marks will show here as soon as they are entered for a phase."
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {phases.map(({ phase, result }, index) => (
            <li key={phase.id} className="animate-rise" style={{ animationDelay: `${index * 40}ms` }}>
              <Link
                href={`/results/${phase.id}`}
                className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200"
              >
                <Card className="p-5 transition group-hover:-translate-y-0.5 group-hover:shadow-[var(--shadow-lift)]">
                  <div className="flex items-center gap-4">
                    <ProgressRing value={result.percent ?? 0} size={72} stroke={7} label={`${phase.name}: ${formatPercent(result.percent)}`}>
                      <span className="text-sm font-bold tabular-nums text-slate-900">{Math.round(result.percent ?? 0)}%</span>
                    </ProgressRing>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{phase.code ?? "Phase"}</p>
                      <p className="truncate font-display text-xl font-semibold text-slate-900">{phase.name}</p>
                      <p className="mt-0.5 text-sm text-slate-500">
                        {formatMarks(result.obtained)} / {result.total} marks · {result.counted} subject{result.counted === 1 ? "" : "s"}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <GradeBadge grade={result.grade} />
                      {best?.phase.id === phase.id && phases.length > 1 && (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide text-amber-700">
                          Best
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
                    <span className={cn("font-semibold", result.passed ? "text-emerald-700" : "text-red-700")}>
                      {result.passed ? "Pass" : "Fail"}
                      {result.absentCount > 0 && <span className="font-normal text-slate-500"> · {result.absentCount} absent</span>}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-brand-700">
                      Result card
                      <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden />
                    </span>
                  </div>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
