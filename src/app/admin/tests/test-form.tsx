"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { useActionFeedback } from "@/components/admin/use-action-feedback";
import { ActionForm } from "@/components/ui/action-form";
import { SyllabusList } from "@/components/syllabus-list";
import { Button, buttonClasses } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Alert, Card } from "@/components/ui/misc";
import type { Catalog } from "@/lib/data/admin";
import { MAX_TOPICS, parseTopics } from "@/lib/validation/admin";
import type { ManualStatusDb } from "@/types/database";
import { saveTest } from "../actions/tests";

export type TestFormValues = {
  id?: string;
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
  topics: string[];
};

const str = (value: string | number | null | undefined) => (value === null || value === undefined ? "" : String(value));

export function TestForm({ catalog, initial }: { catalog: Catalog; initial: TestFormValues }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(saveTest, null);
  const [topicsText, setTopicsText] = useState(initial.topics.join("\n"));
  const [manualStatus, setManualStatus] = useState(initial.manual_status ?? "auto");
  const errors = state?.fieldErrors ?? {};
  const isEdit = Boolean(initial.id);

  useActionFeedback(state, () => {
    router.push("/admin/tests");
    router.refresh();
  });

  const topics = parseTopics(topicsText);

  return (
    <ActionForm action={action} className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <input type="hidden" name="id" value={initial.id ?? ""} />

      <div className="space-y-6">
        {state && !state.ok && state.fieldErrors && <Alert tone="error">{state.message}</Alert>}

        <Card className="space-y-4 p-5">
          <h2 className="text-base font-semibold text-slate-900">Test details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Subject" required error={errors.subject_id}>
              {(p) => (
                <Select {...p} name="subject_id" defaultValue={initial.subject_id} required>
                  <option value="" disabled>
                    Select a subject
                  </option>
                  {catalog.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Phase" required error={errors.phase_id}>
              {(p) => (
                <Select {...p} name="phase_id" defaultValue={initial.phase_id} required>
                  <option value="" disabled>
                    Select a phase
                  </option>
                  {catalog.phases.map((ph) => (
                    <option key={ph.id} value={ph.id}>
                      {ph.name}
                      {ph.code ? ` (${ph.code})` : ""}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Class" error={errors.batch_id} hint="Choose “All classes” to show it to every student.">
              {(p) => (
                <Select {...p} name="batch_id" defaultValue={initial.batch_id ?? ""}>
                  <option value="">All classes</option>
                  {catalog.batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                      {b.is_active ? "" : " (inactive)"}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Title" error={errors.title} hint="Optional. Defaults to the subject name.">
              {(p) => <Input {...p} name="title" defaultValue={str(initial.title)} maxLength={150} />}
            </Field>
          </div>
        </Card>

        <Card className="space-y-4 p-5">
          <h2 className="text-base font-semibold text-slate-900">Schedule</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date" required error={errors.test_date}>
              {(p) => <Input {...p} type="date" name="test_date" defaultValue={initial.test_date} required />}
            </Field>
            <Field label="Start time" error={errors.start_time} hint="Pakistan time (PKT).">
              {(p) => <Input {...p} type="time" name="start_time" defaultValue={str(initial.start_time).slice(0, 5)} />}
            </Field>
            <Field label="Duration (minutes)" error={errors.duration_minutes}>
              {(p) => (
                <Input {...p} type="number" inputMode="numeric" min={1} max={600} name="duration_minutes" defaultValue={str(initial.duration_minutes)} />
              )}
            </Field>
            <Field label="Total marks" error={errors.total_marks}>
              {(p) => (
                <Input {...p} type="number" inputMode="numeric" min={1} max={1000} name="total_marks" defaultValue={str(initial.total_marks)} />
              )}
            </Field>
          </div>
        </Card>

        <Card className="space-y-3 p-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Syllabus</h2>
            <p className="text-sm text-slate-500">
              One topic per line. Urdu is supported. Leave empty to show “Syllabus to be announced”.
            </p>
          </div>
          <Field label="Topics" error={errors.topics}>
            {(p) => (
              <Textarea
                {...p}
                name="topics"
                dir="auto"
                rows={8}
                value={topicsText}
                onChange={(event) => setTopicsText(event.target.value)}
                placeholder={"Chapter 1\nExercise 1.1 to 1.3\nحمد"}
                className="font-mono text-sm"
              />
            )}
          </Field>
          <p className={topics.length > MAX_TOPICS ? "text-xs font-medium text-red-600" : "text-xs text-slate-500"}>
            {topics.length} / {MAX_TOPICS} topics
          </p>
          {topics.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Preview</p>
              <SyllabusList topics={topics} />
            </div>
          )}
        </Card>

        <Card className="space-y-4 p-5">
          <h2 className="text-base font-semibold text-slate-900">Instructions</h2>
          <Field label="Instructions for students" error={errors.instructions}>
            {(p) => <Textarea {...p} name="instructions" rows={4} maxLength={2000} defaultValue={str(initial.instructions)} />}
          </Field>
        </Card>
      </div>

      <div className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <Card className="space-y-4 p-5">
          <h2 className="text-base font-semibold text-slate-900">Status</h2>
          <Field
            label="Status"
            error={errors.manual_status}
            hint="Automatic uses the date and time (Asia/Karachi)."
          >
            {(p) => (
              <Select {...p} name="manual_status" value={manualStatus} onChange={(e) => setManualStatus(e.target.value as typeof manualStatus)}>
                <option value="auto">Automatic</option>
                <option value="done">Done</option>
                <option value="cancelled">Cancelled</option>
                <option value="postponed">Postponed</option>
              </Select>
            )}
          </Field>
          {manualStatus !== "auto" && manualStatus !== "done" && (
            <Field label="Note for students" error={errors.status_note} hint="e.g. Moved to next Monday.">
              {(p) => <Input {...p} name="status_note" maxLength={300} defaultValue={str(initial.status_note)} />}
            </Field>
          )}
        </Card>
        <div className="flex gap-2">
          <Link href="/admin/tests" className={buttonClasses("outline", "md", "flex-1")}>
            Cancel
          </Link>
          <Button type="submit" className="flex-1" loading={pending}>
            {isEdit ? "Save changes" : "Create test"}
          </Button>
        </div>
      </div>
    </ActionForm>
  );
}
