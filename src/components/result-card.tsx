import Image from "next/image";
import { CheckCircle2, XCircle } from "lucide-react";
import { GradeBadge } from "@/components/grade-badge";
import { brand } from "@/config/brand";
import type { ResultCardData } from "@/lib/data/results";
import { GRADES, PASS_PERCENT, formatMarks, formatPercent, type SubjectResult } from "@/lib/results";
import { cn } from "@/lib/utils";

export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

function SubjectStatus({ subject }: { subject: SubjectResult }) {
  if (subject.state === "none") return <span className="text-slate-400">Not taken</span>;
  if (subject.state === "absent") return <span className="font-semibold text-red-700">Absent</span>;
  return subject.passed ? (
    <span className="font-semibold text-emerald-700">Pass</span>
  ) : (
    <span className="font-semibold text-red-700">Fail</span>
  );
}

/**
 * The printable result card. Plain markup with print styles, so "Print" and
 * "Save as PDF" in the browser give the same layout as the screen.
 */
export function ResultCard({ data, issuedOn }: { data: ResultCardData; issuedOn: string }) {
  const { student, phase, result, position } = data;
  const passed = result.passed === true;

  return (
    <article
      id="result-card"
      className="result-card overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[var(--shadow-lift)] print:rounded-none print:border-0 print:shadow-none"
    >
      <header className="brand-gradient relative overflow-hidden px-6 py-6 text-white sm:px-8">
        <div aria-hidden className="dot-grid absolute inset-0 opacity-20" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Image
              src={brand.logoUrl}
              alt=""
              width={52}
              height={52}
              className="rounded-full bg-white/95 p-0.5"
              unoptimized={brand.logoUrl.endsWith(".svg")}
            />
            <div>
              <p className="font-display text-xl font-semibold leading-tight sm:text-2xl">{brand.academyName}</p>
              <p className="text-sm text-white/80">Result card</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-widest text-white/70">Phase</p>
            <p className="font-display text-2xl font-semibold">{phase.code ?? phase.name}</p>
            {phase.code && <p className="text-sm text-white/80">{phase.name}</p>}
          </div>
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-b border-slate-100 px-6 py-5 text-sm sm:grid-cols-4 sm:px-8">
        <div className="col-span-2">
          <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">Student</dt>
          <dd className="font-display text-xl font-semibold text-slate-900">{student.fullName}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">Class</dt>
          <dd className="font-semibold text-slate-800">{student.batchName ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-slate-400">Roll no.</dt>
          <dd className="font-semibold text-slate-800">{student.rollNumber ?? "—"}</dd>
        </div>
      </dl>

      <div className="px-4 py-4 sm:px-6">
        <table className="w-full text-sm">
          <thead className="text-[0.7rem] uppercase tracking-wider text-slate-500">
            <tr className="border-b border-slate-200">
              <th scope="col" className="px-2 py-2.5 text-left font-semibold">
                Subject
              </th>
              <th scope="col" className="px-2 py-2.5 text-right font-semibold">
                Total
              </th>
              <th scope="col" className="px-2 py-2.5 text-right font-semibold">
                Obtained
              </th>
              <th scope="col" className="hidden px-2 py-2.5 text-right font-semibold sm:table-cell print:table-cell">
                %
              </th>
              <th scope="col" className="px-2 py-2.5 text-center font-semibold">
                Grade
              </th>
              <th scope="col" className="px-2 py-2.5 text-right font-semibold">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {result.subjects.map((subject) => (
              <tr key={subject.testId} className={cn(subject.state === "none" && "text-slate-400")}>
                <th scope="row" className="px-2 py-2.5 text-left font-medium text-slate-800">
                  <span className="flex items-center gap-2">
                    <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: subject.subjectColor }} />
                    {subject.subjectName}
                  </span>
                </th>
                <td className="px-2 py-2.5 text-right tabular-nums">{subject.totalMarks ?? "—"}</td>
                <td className="px-2 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                  {subject.state === "absent" ? "A" : formatMarks(subject.obtained)}
                </td>
                <td className="hidden px-2 py-2.5 text-right tabular-nums sm:table-cell print:table-cell">
                  {formatPercent(subject.percent)}
                </td>
                <td className="px-2 py-2.5 text-center">
                  <GradeBadge grade={subject.grade} />
                </td>
                <td className="px-2 py-2.5 text-right text-xs">
                  <SubjectStatus subject={subject} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-200 font-semibold text-slate-900">
              <th scope="row" className="px-2 py-3 text-left">
                Total
              </th>
              <td className="px-2 py-3 text-right tabular-nums">{result.total || "—"}</td>
              <td className="px-2 py-3 text-right tabular-nums">{result.counted ? formatMarks(result.obtained) : "—"}</td>
              <td className="hidden px-2 py-3 text-right tabular-nums sm:table-cell print:table-cell">{formatPercent(result.percent)}</td>
              <td className="px-2 py-3 text-center">
                <GradeBadge grade={result.grade} />
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="grid grid-cols-2 gap-3 border-t border-slate-100 bg-slate-50/60 px-6 py-5 sm:grid-cols-4 sm:px-8 print:bg-white">
        <Summary label="Percentage" value={formatPercent(result.percent)} />
        <Summary label="Grade" value={result.grade ? `${result.grade}` : "—"} sub={result.remark ?? undefined} />
        <Summary
          label="Class position"
          value={position ? ordinal(position.rank) : "—"}
          sub={position ? `out of ${position.of}` : undefined}
        />
        <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Result</p>
          {result.passed === null ? (
            <p className="mt-1 text-lg font-bold text-slate-400">—</p>
          ) : (
            <p className={cn("mt-1 flex items-center gap-1.5 text-lg font-bold", passed ? "text-emerald-700" : "text-red-700")}>
              {passed ? <CheckCircle2 className="h-5 w-5" aria-hidden /> : <XCircle className="h-5 w-5" aria-hidden />}
              {passed ? "Pass" : "Fail"}
            </p>
          )}
        </div>
      </div>

      <footer className="space-y-4 px-6 py-5 text-xs text-slate-500 sm:px-8">
        <p>
          <span className="font-semibold text-slate-600">Grading:</span>{" "}
          {GRADES.filter((g) => g.grade !== "F")
            .map((g) => `${g.grade} ${g.min}%+`)
            .join(" · ")}{" "}
          · F below {PASS_PERCENT}%. Absent counts as 0; subjects not taken are not counted.
        </p>
        <div className="flex flex-wrap items-end justify-between gap-6 pt-6">
          <p>Issued on {issuedOn}</p>
          <div className="flex gap-10">
            <SignatureLine label="Class teacher" />
            <SignatureLine label="Principal" />
          </div>
        </div>
      </footer>
    </article>
  );
}

function Summary({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-1 text-lg font-bold text-slate-900">{value}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

function SignatureLine({ label }: { label: string }) {
  return (
    <div className="w-32 border-t border-slate-300 pt-1.5 text-center">
      <p>{label}</p>
    </div>
  );
}
