import "server-only";
import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/data/admin";
import { computePhaseResult, rankByPercent, type MarkValue, type PhaseResult, type ResultTest } from "@/lib/results";

/**
 * Everything here runs with the signed-in user's own Supabase session, so RLS
 * decides what comes back: admins see every student, a student sees only
 * their own class-list record and their own marks.
 */

export type ResultStudent = { id: string; fullName: string; rollNumber: string | null; batchId: string };
export type ResultPhase = { id: string; name: string; code: string | null; sortOrder: number };

type RawTest = {
  id: string;
  total_marks: number | null;
  batch_id: string | null;
  phase_id: string;
  subjects: { name: string; code: string | null; color: string; sort_order: number } | null;
};

const TEST_COLUMNS = "id, total_marks, batch_id, phase_id, subjects ( name, code, color, sort_order )";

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

/** Tests that belong to a class: its own tests plus tests set for all classes. */
async function testsForClass(batchId: string, phaseId?: string): Promise<RawTest[]> {
  const supabase = await createClient();
  return fetchAll<RawTest>((from, to) => {
    let query = supabase.from("tests").select(TEST_COLUMNS).or(`batch_id.eq.${batchId},batch_id.is.null`);
    if (phaseId) query = query.eq("phase_id", phaseId);
    return query.order("id").range(from, to) as unknown as PromiseLike<{ data: RawTest[] | null; error: unknown }>;
  });
}

async function marksFor(studentIds: string[], testIds: string[]) {
  if (studentIds.length === 0 || testIds.length === 0) return [];
  const supabase = await createClient();
  return fetchAll((from, to) =>
    supabase
      .from("marks")
      .select("student_id, test_id, obtained, is_absent")
      .in("student_id", studentIds)
      .in("test_id", testIds)
      .order("id")
      .range(from, to),
  );
}

function marksByStudent(rows: Awaited<ReturnType<typeof marksFor>>) {
  const map = new Map<string, Map<string, MarkValue>>();
  for (const row of rows) {
    const forStudent = map.get(row.student_id) ?? new Map<string, MarkValue>();
    forStudent.set(row.test_id, { obtained: row.obtained === null ? null : Number(row.obtained), absent: row.is_absent });
    map.set(row.student_id, forStudent);
  }
  return map;
}

export async function getPhase(phaseId: string): Promise<ResultPhase | null> {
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

export async function loadPhaseGrid(batchId: string, phaseId: string) {
  const supabase = await createClient();
  const [tests, students] = await Promise.all([
    testsForClass(batchId, phaseId),
    supabase
      .from("students")
      .select("id, full_name, roll_number, batch_id")
      .eq("batch_id", batchId)
      .eq("is_active", true)
      .order("full_name"),
  ]);
  if (students.error) throw new Error("Could not load the class list.");

  const resultTests = tests.map(toResultTest).sort((a, b) => a.sortOrder - b.sortOrder || a.subjectName.localeCompare(b.subjectName));
  const byStudent = marksByStudent(await marksFor(students.data.map((s) => s.id), resultTests.map((t) => t.testId)));

  const rows: Omit<GridRow, "position">[] = students.data.map((s) => {
    const marks = byStudent.get(s.id) ?? new Map<string, MarkValue>();
    return {
      student: { id: s.id, fullName: s.full_name, rollNumber: s.roll_number, batchId: s.batch_id },
      marks,
      result: computePhaseResult(resultTests, marks),
    };
  });
  const wrapped = rows.map((row) => ({ row, percent: row.result.percent }));
  const positions = rankByPercent(wrapped);
  const grid: GridRow[] = wrapped.map((w) => ({ ...w.row, position: positions.get(w) ?? null }));
  return { tests: resultTests, rows: grid };
}

// ---------- One student ------------------------------------------------------

export async function getStudentRecord(studentId: string): Promise<(ResultStudent & { batchName: string | null }) | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("students")
    .select("id, full_name, roll_number, batch_id, batches ( name )")
    .eq("id", studentId)
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    fullName: data.full_name,
    rollNumber: data.roll_number,
    batchId: data.batch_id,
    batchName: data.batches?.name ?? null,
  };
}

/** The class-list record linked to a login, if the admin has linked one. */
export async function getStudentRecordForProfile(profileId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("students").select("id").eq("profile_id", profileId).eq("is_active", true).maybeSingle();
  return data ? getStudentRecord(data.id) : null;
}

export type PhaseSummary = { phase: ResultPhase; result: PhaseResult };

/** Every phase where the student has at least one mark, in phase order. */
export async function loadStudentPhases(student: ResultStudent): Promise<PhaseSummary[]> {
  const supabase = await createClient();
  const [tests, phases] = await Promise.all([
    testsForClass(student.batchId),
    supabase.from("phases").select("id, name, code, sort_order").order("sort_order").order("name"),
  ]);
  if (phases.error) throw new Error("Could not load phases.");
  const marks = marksByStudent(await marksFor([student.id], tests.map((t) => t.id))).get(student.id) ?? new Map();

  return phases.data
    .map((phase) => {
      const phaseTests = tests.filter((t) => t.phase_id === phase.id).map(toResultTest);
      return {
        phase: { id: phase.id, name: phase.name, code: phase.code, sortOrder: phase.sort_order },
        result: computePhaseResult(phaseTests, marks),
      };
    })
    .filter((summary) => summary.result.counted > 0);
}

export type ResultCardData = {
  student: ResultStudent & { batchName: string | null };
  phase: ResultPhase;
  result: PhaseResult;
  /** Class position, from a database function that reveals no other student's marks. */
  position: { rank: number; of: number } | null;
};

export async function loadResultCard(studentId: string, phaseId: string): Promise<ResultCardData | null> {
  const [student, phase] = await Promise.all([getStudentRecord(studentId), getPhase(phaseId)]);
  if (!student || !phase) return null;

  const supabase = await createClient();
  const { data: positionRows } = await supabase.rpc("phase_position", { p_student_id: studentId, p_phase_id: phaseId });
  const positionRow = positionRows?.[0];
  const position = positionRow ? { rank: positionRow.class_position, of: positionRow.ranked } : null;

  const tests = (await testsForClass(student.batchId, phaseId)).map(toResultTest);
  const marks = marksByStudent(await marksFor([student.id], tests.map((t) => t.testId))).get(student.id) ?? new Map();
  return { student, phase, result: computePhaseResult(tests, marks), position };
}
