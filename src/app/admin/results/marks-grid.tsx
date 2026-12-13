"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { FileText, Pencil, Save, X } from "lucide-react";
import { saveMarks } from "@/app/admin/actions/results";
import { GradeBadge } from "@/components/grade-badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/misc";
import {
  formatMarks,
  formatPercent,
  markInputText,
  parseMarkInput,
  type MarkValue,
  type PhaseResult,
  type ResultTest,
} from "@/lib/results";
import { cn } from "@/lib/utils";

export type GridRowView = {
  student: { id: string; fullName: string; rollNumber: string | null };
  marks: Record<string, MarkValue>;
  result: PhaseResult;
  position: number | null;
};

type Sort = "name" | "position";

const cellKey = (studentId: string, testId: string) => `${studentId}:${testId}`;

export function MarksGrid({ tests, rows, phaseId }: { tests: ResultTest[]; rows: GridRowView[]; phaseId: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<Sort>("name");
  const [saving, startSaving] = useTransition();

  const sorted = useMemo(() => {
    const copy = [...rows];
    if (sort === "position") {
      copy.sort((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity) || a.student.fullName.localeCompare(b.student.fullName));
    }
    return copy;
  }, [rows, sort]);

  const originals = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of rows) for (const [testId, mark] of Object.entries(row.marks)) map.set(cellKey(row.student.id, testId), markInputText(mark));
    return map;
  }, [rows]);
  const original = (studentId: string, testId: string) => originals.get(cellKey(studentId, testId)) ?? "";
  const valueOf = (studentId: string, testId: string) => draft[cellKey(studentId, testId)] ?? original(studentId, testId);

  const errors = useMemo(() => {
    const found: Record<string, string> = {};
    for (const [key, text] of Object.entries(draft)) {
      const test = tests.find((t) => t.testId === key.split(":")[1]);
      const parsed = parseMarkInput(text, test?.totalMarks ?? null);
      if (!parsed.ok) found[key] = parsed.error;
    }
    return found;
  }, [draft, tests]);

  const changes = useMemo(
    () => Object.entries(draft).filter(([key, text]) => text.trim().toLowerCase() !== (originals.get(key) ?? "").toLowerCase()),
    [draft, originals],
  );

  const cancel = () => {
    if (changes.length > 0 && !window.confirm("Discard your unsaved changes?")) return;
    setDraft({});
    setEditing(false);
  };

  const save = () => {
    if (Object.keys(errors).length > 0) {
      toast.error("Fix the cells marked in red first.");
      return;
    }
    const entries = changes.map(([key, text]) => {
      const [student_id, test_id] = key.split(":");
      const test = tests.find((t) => t.testId === test_id);
      const parsed = parseMarkInput(text, test?.totalMarks ?? null);
      const value = parsed.ok ? parsed.value : null;
      return { student_id, test_id, obtained: value?.obtained ?? null, absent: value?.absent ?? false };
    });
    if (entries.length === 0) {
      setEditing(false);
      return;
    }
    startSaving(async () => {
      const formData = new FormData();
      formData.set("entries", JSON.stringify(entries));
      const result = await saveMarks(null, formData);
      if (result.ok) {
        toast.success(result.message ?? "Saved.");
        setDraft({});
        setEditing(false);
        router.refresh();
      } else {
        toast.error(result.message ?? "Could not save.");
      }
    });
  };

  /** Enter moves down a column, like a spreadsheet. */
  const moveFocus = (rowIndex: number, colIndex: number) => {
    const next = document.querySelector<HTMLInputElement>(`[data-cell="${rowIndex}-${colIndex}"]`);
    next?.focus();
    next?.select();
  };

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2 text-sm">
          <span className="font-semibold text-slate-500">Sort</span>
          {(["name", "position"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setSort(option)}
              aria-pressed={sort === option}
              className={cn(
                "rounded-lg px-2.5 py-1 font-semibold capitalize transition",
                sort === option ? "bg-brand-50 text-brand-700" : "text-slate-500 hover:bg-slate-100",
              )}
            >
              {option}
            </button>
          ))}
        </div>
        {editing ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500" aria-live="polite">
              {changes.length} unsaved change{changes.length === 1 ? "" : "s"}
            </span>
            <Button variant="outline" size="sm" onClick={cancel} disabled={saving}>
              <X className="h-4 w-4" aria-hidden />
              Cancel
            </Button>
            <Button size="sm" onClick={save} loading={saving}>
              <Save className="h-4 w-4" aria-hidden />
              Save marks
            </Button>
          </div>
        ) : (
          <Button size="sm" onClick={() => setEditing(true)} disabled={rows.length === 0 || tests.length === 0}>
            <Pencil className="h-4 w-4" aria-hidden />
            Enter marks
          </Button>
        )}
      </div>
      {editing && (
        <p className="border-b border-amber-100 bg-amber-50/70 px-4 py-2 text-xs text-amber-900">
          Type a number, <strong>A</strong> for absent, or leave a cell empty if the student did not take that subject. Press
          Enter to move down.
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-100 bg-slate-50/70 text-[0.7rem] uppercase tracking-wider text-slate-500">
            <tr>
              <th scope="col" className="w-10 px-3 py-3 text-center font-semibold">
                Pos
              </th>
              <th scope="col" className="sticky left-0 z-10 min-w-44 bg-slate-50 px-3 py-3 text-left font-semibold">
                Student
              </th>
              {tests.map((test) => (
                <th key={test.testId} scope="col" className="px-2 py-3 text-center font-semibold">
                  <span className="flex flex-col items-center gap-0.5">
                    <span className="flex items-center gap-1.5">
                      <span aria-hidden className="h-2 w-2 rounded-full" style={{ backgroundColor: test.subjectColor }} />
                      {test.subjectCode ?? test.subjectName}
                    </span>
                    <span className="font-normal normal-case tracking-normal text-slate-400">/{test.totalMarks ?? "—"}</span>
                  </span>
                </th>
              ))}
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Total
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                %
              </th>
              <th scope="col" className="px-3 py-3 text-center font-semibold">
                Grade
              </th>
              <th scope="col" className="px-3 py-3">
                <span className="sr-only">Result card</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sorted.map((row, rowIndex) => (
              <tr key={row.student.id} className="transition-colors hover:bg-brand-50/30">
                <td className="px-3 py-2 text-center font-semibold tabular-nums text-slate-500">{row.position ?? "—"}</td>
                <th scope="row" className="sticky left-0 z-10 bg-white px-3 py-2 text-left font-medium text-slate-900">
                  {row.student.fullName}
                  {row.student.rollNumber && <span className="ml-1.5 text-xs font-normal text-slate-400">#{row.student.rollNumber}</span>}
                </th>
                {tests.map((test, colIndex) => {
                  const key = cellKey(row.student.id, test.testId);
                  const mark = row.marks[test.testId];
                  if (editing) {
                    const error = errors[key];
                    return (
                      <td key={test.testId} className="px-1 py-1 text-center">
                        <input
                          data-cell={`${rowIndex}-${colIndex}`}
                          value={valueOf(row.student.id, test.testId)}
                          onChange={(event) => setDraft((d) => ({ ...d, [key]: event.target.value }))}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              moveFocus(rowIndex + (event.shiftKey ? -1 : 1), colIndex);
                            }
                          }}
                          onFocus={(event) => event.currentTarget.select()}
                          inputMode="decimal"
                          aria-label={`${row.student.fullName}, ${test.subjectName}`}
                          aria-invalid={error ? true : undefined}
                          title={error}
                          className={cn(
                            "h-9 w-16 rounded-lg border text-center tabular-nums transition focus:outline-none focus:ring-4",
                            error
                              ? "border-red-400 bg-red-50 text-red-800 focus:ring-red-100"
                              : draft[key] !== undefined && draft[key] !== original(row.student.id, test.testId)
                                ? "border-amber-300 bg-amber-50 focus:border-brand-400 focus:ring-brand-100"
                                : "border-slate-200 bg-white focus:border-brand-400 focus:ring-brand-100",
                          )}
                        />
                      </td>
                    );
                  }
                  return (
                    <td key={test.testId} className="px-2 py-2 text-center tabular-nums">
                      {!mark ? (
                        <span className="text-slate-300">—</span>
                      ) : mark.absent ? (
                        <span className="rounded bg-red-50 px-1.5 py-0.5 text-xs font-semibold text-red-700">Abs</span>
                      ) : (
                        <span className={cn(test.totalMarks && (mark.obtained ?? 0) / test.totalMarks < 0.33 && "font-semibold text-red-600")}>
                          {formatMarks(mark.obtained)}
                        </span>
                      )}
                    </td>
                  );
                })}
                <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-slate-700">
                  {row.result.counted > 0 ? `${formatMarks(row.result.obtained)}/${row.result.total}` : "—"}
                </td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-900">{formatPercent(row.result.percent)}</td>
                <td className="px-3 py-2 text-center">
                  <GradeBadge grade={row.result.grade} />
                </td>
                <td className="px-3 py-2 text-right">
                  {row.result.counted > 0 && (
                    <Link
                      href={`/admin/results/card?student=${row.student.id}&phase=${phaseId}`}
                      className={buttonClasses("ghost", "sm")}
                      aria-label={`Result card for ${row.student.fullName}`}
                    >
                      <FileText className="h-4 w-4" aria-hidden />
                      <span className="hidden lg:inline">Card</span>
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
