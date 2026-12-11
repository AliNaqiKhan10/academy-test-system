/**
 * Database types matching supabase/migrations.
 * Regenerate with: npx supabase gen types typescript --project-id <ref> > src/types/database.ts
 */
export type UserRole = "student" | "admin";
export type ManualStatusDb = "done" | "cancelled" | "postponed";

type Timestamps = { created_at: string; updated_at: string };

export type BatchRow = Timestamps & {
  id: string;
  name: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
};

export type ProfileRow = Timestamps & {
  id: string;
  full_name: string;
  email: string | null;
  role: UserRole;
  batch_id: string | null;
  roll_number: string | null;
  phone: string | null;
  is_active: boolean;
};

export type PhaseRow = Timestamps & {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  sort_order: number;
};

export type SubjectRow = Timestamps & {
  id: string;
  name: string;
  code: string | null;
  color: string;
  sort_order: number;
};

export type TestRow = Timestamps & {
  id: string;
  phase_id: string;
  subject_id: string;
  batch_id: string | null;
  title: string | null;
  test_date: string;
  start_time: string | null;
  duration_minutes: number | null;
  total_marks: number | null;
  instructions: string | null;
  manual_status: ManualStatusDb | null;
  status_note: string | null;
  created_by: string | null;
};

export type SyllabusTopicRow = {
  id: string;
  test_id: string;
  title: string;
  sort_order: number;
  created_at: string;
};

type Rel<Name extends string, Column extends string, Target extends string> = {
  foreignKeyName: Name;
  columns: [Column];
  isOneToOne: false;
  referencedRelation: Target;
  referencedColumns: ["id"];
};

type Table<Row, Required extends keyof Row, Relationships extends unknown[] = []> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Required>;
  Update: Partial<Row>;
  Relationships: Relationships;
};

export type Database = {
  public: {
    Tables: {
      batches: Table<BatchRow, "name">;
      profiles: Table<ProfileRow, "id", [Rel<"profiles_batch_id_fkey", "batch_id", "batches">]>;
      phases: Table<PhaseRow, "name">;
      subjects: Table<SubjectRow, "name">;
      tests: Table<
        TestRow,
        "phase_id" | "subject_id" | "test_date",
        [
          Rel<"tests_phase_id_fkey", "phase_id", "phases">,
          Rel<"tests_subject_id_fkey", "subject_id", "subjects">,
          Rel<"tests_batch_id_fkey", "batch_id", "batches">,
        ]
      >;
      syllabus_topics: Table<
        SyllabusTopicRow,
        "test_id" | "title",
        [Rel<"syllabus_topics_test_id_fkey", "test_id", "tests">]
      >;
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean };
      check_login_rate_limit: {
        Args: { p_key: string; p_max_attempts: number; p_window_seconds: number };
        Returns: boolean;
      };
      clear_login_attempts: { Args: { p_key: string }; Returns: undefined };
      replace_syllabus_topics: { Args: { p_test_id: string; p_topics: string[] }; Returns: undefined };
    };
    Enums: { user_role: UserRole; test_manual_status: ManualStatusDb };
    CompositeTypes: Record<string, never>;
  };
};
