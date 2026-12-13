/**
 * Result calculation for one student in one phase. Pure functions, shared by
 * the admin grid, the student pages and the PDF result card.
 *
 * Rules:
 * - A subject with a number counts at that number out of the test's total.
 * - A subject marked absent counts as 0 out of the test's total.
 * - A subject with no entry (not taken, or not entered yet) is shown as "—"
 *   and is left out of the totals.
 * - Pass mark per subject and overall is 33%, as on Pakistani board results.
 */

export const PASS_PERCENT = 33;

export const GRADES = [
  { grade: "A+", min: 80, remark: "Outstanding" },
  { grade: "A", min: 70, remark: "Excellent" },
  { grade: "B", min: 60, remark: "Very good" },
  { grade: "C", min: 50, remark: "Good" },
  { grade: "D", min: 40, remark: "Fair" },
  { grade: "E", min: PASS_PERCENT, remark: "Needs improvement" },
  { grade: "F", min: 0, remark: "Fail" },
] as const;

export type Grade = (typeof GRADES)[number]["grade"];

export type MarkValue = { obtained: number | null; absent: boolean };

export type ResultTest = {
  testId: string;
  subjectName: string;
  subjectCode: string | null;
  subjectColor: string;
  totalMarks: number | null;
  sortOrder: number;
};

export type SubjectResult = ResultTest & {
  state: "marked" | "absent" | "none";
  obtained: number | null;
  percent: number | null;
  grade: Grade | null;
  passed: boolean | null;
};

export type PhaseResult = {
  subjects: SubjectResult[];
  obtained: number;
  total: number;
  percent: number | null;
  grade: Grade | null;
  remark: string | null;
  passed: boolean | null;
  /** Subjects that count towards the total (marked or absent). */
  counted: number;
  absentCount: number;
  failedCount: number;
};

/** Round to at most 2 decimals without floating-point noise (12.3000001 → 12.3). */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function gradeFor(percent: number): (typeof GRADES)[number] {
  return GRADES.find((g) => percent >= g.min) ?? GRADES[GRADES.length - 1];
}

/** 12.5 → "12.5", 12 → "12", 12.25 → "12.25". */
export function formatMarks(value: number | null): string {
  if (value === null) return "—";
  return String(round2(value));
}

export function formatPercent(value: number | null): string {
  if (value === null) return "—";
  return `${round2(value).toFixed(1).replace(/\.0$/, "")}%`;
}

export function computePhaseResult(tests: ResultTest[], marks: ReadonlyMap<string, MarkValue>): PhaseResult {
  const subjects: SubjectResult[] = [...tests]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.subjectName.localeCompare(b.subjectName))
    .map((test) => {
      const mark = marks.get(test.testId);
      const total = test.totalMarks && test.totalMarks > 0 ? test.totalMarks : null;
      if (!mark || (!mark.absent && mark.obtained === null) || total === null) {
        return { ...test, state: "none", obtained: null, percent: null, grade: null, passed: null };
      }
      const obtained = mark.absent ? 0 : (mark.obtained as number);
      const percent = round2((obtained / total) * 100);
      return {
        ...test,
        state: mark.absent ? "absent" : "marked",
        obtained: mark.absent ? null : obtained,
        percent,
        grade: gradeFor(percent).grade,
        passed: percent >= PASS_PERCENT,
      };
    });

  const counted = subjects.filter((s) => s.state !== "none");
  const obtained = round2(counted.reduce((sum, s) => sum + (s.obtained ?? 0), 0));
  const total = counted.reduce((sum, s) => sum + (s.totalMarks ?? 0), 0);
  const percent = total > 0 ? round2((obtained / total) * 100) : null;
  const grade = percent === null ? null : gradeFor(percent);

  return {
    subjects,
    obtained,
    total,
    percent,
    grade: grade?.grade ?? null,
    remark: grade?.remark ?? null,
    passed: percent === null ? null : percent >= PASS_PERCENT,
    counted: counted.length,
    absentCount: counted.filter((s) => s.state === "absent").length,
    failedCount: counted.filter((s) => s.passed === false).length,
  };
}

/**
 * Class positions by percentage (ties share a position: 1, 2, 2, 4).
 * Students with nothing counted get no position.
 */
export function rankByPercent<T extends { percent: number | null }>(rows: T[]): Map<T, number> {
  const ranked = rows.filter((r) => r.percent !== null).sort((a, b) => (b.percent as number) - (a.percent as number));
  const positions = new Map<T, number>();
  ranked.forEach((row, index) => {
    const previous = ranked[index - 1];
    positions.set(row, previous && previous.percent === row.percent ? (positions.get(previous) as number) : index + 1);
  });
  return positions;
}

/**
 * Parse what an admin types into a marks cell.
 * "" → clear, "a"/"ab"/"absent" → absent, a number → that number.
 */
export function parseMarkInput(
  raw: string,
  total: number | null,
): { ok: true; value: MarkValue | null } | { ok: false; error: string } {
  const text = raw.trim().toLowerCase();
  if (text === "" || text === "-" || text === "—") return { ok: true, value: null };
  if (text === "a" || text === "ab" || text === "abs" || text === "absent") {
    return { ok: true, value: { obtained: null, absent: true } };
  }
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(text)) return { ok: false, error: "Enter a number, A for absent, or leave blank" };
  const value = Number(text);
  if (total !== null && value > total) return { ok: false, error: `Cannot be more than ${total}` };
  return { ok: true, value: { obtained: value, absent: false } };
}

/** The text a marks cell shows for a stored value. */
export function markInputText(value: MarkValue | undefined): string {
  if (!value) return "";
  if (value.absent) return "A";
  return value.obtained === null ? "" : formatMarks(value.obtained);
}
