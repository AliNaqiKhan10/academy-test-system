import "server-only";
import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/data/admin";
import { computePhaseResult, rankByPercent, type MarkValue, type PhaseResult, type ResultTest } from "@/lib/results";

/**
 * Everything here runs with the signed-in user's own Supabase session, so RLS
 * decides what comes back: admins see every student, a student sees only
 * their own class-list record and their own marks.
 *
 * Speed: the database is ~300 ms away, so each loader sends all its queries
 * at once (one round trip) instead of one after another.
 */

export type ResultStudent = { id: string; fullName: string; rollNumber: string | null; batchId: string };
export type ResultStudentWithClass = ResultStudent & { batchName: string | null };
export type ResultPhase = { id: string; name: string; code: string | null; sortOrder: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string | null | undefined): value is string => Boolean(value && UUID.test(value));

type RawTest = {
  id: string;
  total_marks: number | null;
  batch_id: string | null;
  phase_id: string;
  subjects: { name: string; code: string | null; color: string; sort_order: number } | null;
};

type RawMark = { student_id: string; test_id: string; obtained: number | null; is_absent: boolean };

const TEST_COLUMNS = "id, total_marks, batch_id, phase_id, subjects ( name, code, color, sort_order )";
const STUDENT_COLUMNS = "id, full_name, roll_number, batch_id, batches ( name )";

type RawStudent = { id: string; full_name: string; roll_number: string | null; batch_id: string; batches: { name: string } | null };

function toStudent(raw: RawStudent): ResultStudentWithClass {
  return {
    id: raw.id,
    fullName: raw.full_name,
    rollNumber: raw.roll_number,
    batchId: raw.batch_id,
    batchName: raw.batches?.name ?? null,
  };
}

function toResultTest(raw: RawTest): ResultTest {
  return {
    testId: raw.id,
    subjectName: raw.subjects?.name ?? "Subject",
    subjectCode: raw.subjects?.code ?? null,
    subjectColor: raw.subjects?.color ?? "#64748b",
    totalMarks: raw.total_marks,
    sortOrder: raw.subjects?.sort_order ?? 9999,
  };
}

const sortTests = (tests: ResultTest[]) =>
  tests.sort((a, b) => a.sortOrder - b.sortOrder || a.subjectName.localeCompare(b.subjectName));

const belongsToClass = (test: RawTest, batchId: string) => test.batch_id === batchId || test.batch_id === null;

/** Tests that belong to a class: its own tests plus tests set for all classes. */
async function testsForClass(batchId: string, phaseId?: string): Promise<RawTest[]> {
  if (!isUuid(batchId)) return [];
  const supabase = await createClient();
  return fetchAll<RawTest>((from, to) => {
    let query = supabase.from("tests").select(TEST_COLUMNS).or(`batch_id.eq.${batchId},batch_id.is.null`);
    if (phaseId) query = query.eq("phase_id", phaseId);
    return query.order("id").range(from, to) as unknown as PromiseLike<{ data: RawTest[] | null; error: unknown }>;
  });
}

/** Marks filtered through joins, so they can load in parallel with the tests and students. */
async function marksWhere(filter: { batchId?: string; studentId?: string; phaseId?: string }): Promise<RawMark[]> {
  const supabase = await createClient();
  const select = `student_id, test_id, obtained, is_absent${filter.phaseId ? ", tests!inner ( phase_id )" : ""}${
    filter.batchId ? ", students!inner ( batch_id )" : ""
  }`;
  const rows = await fetchAll<RawMark>((from, to) => {
    let query = supabase.from("marks").select(select);
    if (filter.studentId) query = query.eq("student_id", filter.studentId);
    if (filter.phaseId) query = query.eq("tests.phase_id", filter.phaseId);
    if (filter.batchId) query = query.eq("students.batch_id", filter.batchId);
    return query.order("id").range(from, to) as unknown as PromiseLike<{ data: RawMark[] | null; error: unknown }>;
  });
  return rows;
}

function marksByStudent(rows: RawMark[]) {
  const map = new Map<string, Map<string, MarkValue>>();
  for (const row of rows) {
    const forStudent = map.get(row.student_id) ?? new Map<string, MarkValue>();
    forStudent.set(row.test_id, { obtained: row.obtained === null ? null : Number(row.obtained), absent: row.is_absent });
    map.set(row.student_id, forStudent);
  }
  return map;
}

async function getPhase(phaseId: string): Promise<ResultPhase | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("phases").select("id, name, code, sort_order").eq("id", phaseId).maybeSingle();
  return data ? { id: data.id, name: data.name, code: data.code, sortOrder: data.sort_order } : null;
}

// ---------- Admin: one class, one phase --------------------------------------

export type GridRow = {
  student: ResultStudent;
  marks: Map<string, MarkValue>;
  result: PhaseResult;
  position: number | null;
};

/** Tests, class list and marks for one class and phase, in a single round trip. */
export async function loadPhaseGrid(batchId: string, phaseId: string) {
  if (!isUuid(batchId) || !isUuid(phaseId)) return { tests: [], rows: [] as GridRow[] };
  const supabase = await createClient();
  const [tests, students, marks] = await Promise.all([
    testsForClass(batchId, phaseId),
    supabase
      .from("students")
      .select("id, full_name, roll_number, batch_id")
      .eq("batch_id", batchId)
      .eq("is_active", true)
      .order("full_name"),
    marksWhere({ batchId, phaseId }),
  ]);
  if (students.error) throw new Error("Could not load the class list.");

  const resultTests = sortTests(tests.map(toResultTest));
  const byStudent = marksByStudent(marks);

  const rows = students.data.map((s) => {
    const studentMarks = byStudent.get(s.id) ?? new Map<string, MarkValue>();
    return {
      student: { id: s.id, fullName: s.full_name, rollNumber: s.roll_number, batchId: s.batch_id },
      marks: studentMarks,
      result: computePhaseResult(resultTests, studentMarks),
    };
  });
  const wrapped = rows.map((row) => ({ row, percent: row.result.percent }));
  const positions = rankByPercent(wrapped);
  const grid: GridRow[] = wrapped.map((w) => ({ ...w.row, position: positions.get(w) ?? null }));
  return { tests: resultTests, rows: grid };
}

// ---------- One student ------------------------------------------------------

/** The class-list record linked to a login, if the admin has linked one. One round trip. */
export async function getStudentRecordForProfile(profileId: string): Promise<ResultStudentWithClass | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("students")
    .select(STUDENT_COLUMNS)
    .eq("profile_id", profileId)
    .eq("is_active", true)
    .maybeSingle();
  return data ? toStudent(data as RawStudent) : null;
}

export type PhaseSummary = { phase: ResultPhase; result: PhaseResult };

/** Every phase where the student has at least one mark, in phase order. One round trip. */
export async function loadStudentPhases(student: ResultStudent): Promise<PhaseSummary[]> {
  const supabase = await createClient();
  const [tests, phases, marks] = await Promise.all([
    testsForClass(student.batchId),
    supabase.from("phases").select("id, name, code, sort_order").order("sort_order").order("name"),
    marksWhere({ studentId: student.id }),
  ]);
  if (phases.error) throw new Error("Could not load phases.");
  const studentMarks = marksByStudent(marks).get(student.id) ?? new Map<string, MarkValue>();

  return phases.data
    .map((phase) => ({
      phase: { id: phase.id, name: phase.name, code: phase.code, sortOrder: phase.sort_order },
      result: computePhaseResult(
        tests.filter((t) => t.phase_id === phase.id).map(toResultTest),
        studentMarks,
      ),
    }))
    .filter((summary) => summary.result.counted > 0);
}

export type ResultCardData = {
  student: ResultStudentWithClass;
  phase: ResultPhase;
  result: PhaseResult;
  /** Class position, from a database function that reveals no other student's marks. */
  position: { rank: number; of: number } | null;
};

/**
 * One student's result card for one phase, in a single round trip. Pass the
 * student's record if you already have it, or just their id (admins).
 */
export async function loadResultCard(
  student: ResultStudentWithClass | string,
  phaseId: string,
): Promise<ResultCardData | null> {
  const studentId = typeof student === "string" ? student : student.id;
  if (!isUuid(studentId) || !isUuid(phaseId)) return null;
  const supabase = await createClient();

  const [record, phase, position, phaseTests, marks] = await Promise.all([
    typeof student === "string"
      ? supabase
          .from("students")
          .select(STUDENT_COLUMNS)
          .eq("id", studentId)
          .maybeSingle()
          .then(({ data }) => (data ? toStudent(data as RawStudent) : null))
      : Promise.resolve(student),
    getPhase(phaseId),
    supabase.rpc("phase_position", { p_student_id: studentId, p_phase_id: phaseId }),
    // Every class's tests for this phase (a few dozen rows), filtered to the student's class below.
    fetchAll<RawTest>(
      (from, to) =>
        supabase.from("tests").select(TEST_COLUMNS).eq("phase_id", phaseId).order("id").range(from, to) as unknown as PromiseLike<{
          data: RawTest[] | null;
          error: unknown;
        }>,
    ),
    marksWhere({ studentId, phaseId }),
  ]);
  if (!record || !phase) return null;

  const tests = sortTests(phaseTests.filter((t) => belongsToClass(t, record.batchId)).map(toResultTest));
  const studentMarks = marksByStudent(marks).get(studentId) ?? new Map<string, MarkValue>();
  const positionRow = position.data?.[0];

  return {
    student: record,
    phase,
    result: computePhaseResult(tests, studentMarks),
    position: positionRow ? { rank: positionRow.class_position, of: positionRow.ranked } : null,
  };
}
