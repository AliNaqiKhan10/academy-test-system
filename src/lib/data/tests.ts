import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { computeTestStatus, type TestStatus } from "@/lib/status";
import type { ManualStatusDb } from "@/types/database";

export type TestView = {
  id: string;
  title: string;
  date: string;
  startTime: string | null;
  durationMinutes: number | null;
  totalMarks: number | null;
  instructions: string | null;
  manualStatus: ManualStatusDb | null;
  statusNote: string | null;
  status: TestStatus;
  batchId: string | null;
  batchName: string | null;
  phase: { id: string; name: string; code: string | null; sortOrder: number };
  subject: { id: string; name: string; code: string | null; color: string };
  topics: string[];
};

export const TEST_SELECT = `
  id, title, test_date, start_time, duration_minutes, total_marks, instructions,
  manual_status, status_note, batch_id,
  phases ( id, name, code, sort_order ),
  subjects ( id, name, code, color ),
  batches ( name ),
  syllabus_topics ( title, sort_order )
` as const;

type RawTest = {
  id: string;
  title: string | null;
  test_date: string;
  start_time: string | null;
  duration_minutes: number | null;
  total_marks: number | null;
  instructions: string | null;
  manual_status: ManualStatusDb | null;
  status_note: string | null;
  batch_id: string | null;
  phases: { id: string; name: string; code: string | null; sort_order: number } | null;
  subjects: { id: string; name: string; code: string | null; color: string } | null;
  batches: { name: string } | null;
  syllabus_topics: { title: string; sort_order: number }[] | null;
};

export function toTestView(raw: RawTest, now: Date = new Date()): TestView {
  const subject = raw.subjects ?? { id: "", name: "Unknown subject", code: null, color: "#64748b" };
  const phase = raw.phases ?? { id: "", name: "No phase", code: null, sort_order: 9999 };
  return {
    id: raw.id,
    title: raw.title?.trim() || subject.name,
    date: raw.test_date,
    startTime: raw.start_time,
    durationMinutes: raw.duration_minutes,
    totalMarks: raw.total_marks,
    instructions: raw.instructions,
    manualStatus: raw.manual_status,
    statusNote: raw.status_note,
    status: computeTestStatus(
      {
        testDate: raw.test_date,
        startTime: raw.start_time,
        durationMinutes: raw.duration_minutes,
        manualStatus: raw.manual_status,
      },
      now,
    ),
    batchId: raw.batch_id,
    batchName: raw.batches?.name ?? null,
    phase: { id: phase.id, name: phase.name, code: phase.code, sortOrder: phase.sort_order },
    subject,
    topics: [...(raw.syllabus_topics ?? [])].sort((a, b) => a.sort_order - b.sort_order).map((t) => t.title),
  };
}

export type TestFilters = { batchId?: string | null; phaseId?: string | null; subjectId?: string | null };

/**
 * All tests visible to the signed-in user (RLS limits students to their batch).
 * batchId "all-classes" selects tests assigned to every class.
 */
export async function listVisibleTests(filters: TestFilters = {}): Promise<TestView[]> {
  const supabase = await createClient();
  const rows: RawTest[] = [];
  const PAGE = 1000;
  for (let from = 0; ; from += PAGE) {
    let query = supabase
      .from("tests")
      .select(TEST_SELECT)
      .order("test_date", { ascending: true })
      .order("start_time", { ascending: true, nullsFirst: false })
      .order("id")
      .range(from, from + PAGE - 1);
    if (filters.batchId === "all-classes") query = query.is("batch_id", null);
    else if (filters.batchId) query = query.eq("batch_id", filters.batchId);
    if (filters.phaseId) query = query.eq("phase_id", filters.phaseId);
    if (filters.subjectId) query = query.eq("subject_id", filters.subjectId);
    const { data, error } = await query;
    if (error) throw new Error("Could not load tests. Please try again.");
    rows.push(...(data as unknown as RawTest[]));
    if (data.length < PAGE) break;
  }
  const now = new Date();
  return rows.map((row) => toTestView(row, now));
}

/** Cached per request: the page and its metadata share one query. */
export const getVisibleTest = cache(async (id: string): Promise<TestView | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("tests").select(TEST_SELECT).eq("id", id).maybeSingle();
  if (error) throw new Error("Could not load this test. Please try again.");
  return data ? toTestView(data as unknown as RawTest) : null;
});

export async function listPhases() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("phases")
    .select("id, name, code, description, sort_order")
    .order("sort_order")
    .order("name");
  if (error) throw new Error("Could not load phases.");
  return data;
}
