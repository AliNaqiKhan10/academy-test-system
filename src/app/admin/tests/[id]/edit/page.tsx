import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/misc";
import { StatusBadge } from "@/components/status-badge";
import { requireAdmin } from "@/lib/auth/session";
import { listCatalog } from "@/lib/data/admin";
import { getVisibleTest } from "@/lib/data/tests";
import { formatLongDate } from "@/lib/datetime";
import { TestForm } from "../../test-form";

export const metadata: Metadata = { title: "Edit test" };

export default async function EditTestPage({ params }: PageProps<"/admin/tests/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  const [catalog, test] = await Promise.all([listCatalog(), getVisibleTest(id)]);
  if (!test) notFound();

  return (
    <>
      <PageHeader
        title={`Edit: ${test.title}`}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            {formatLongDate(test.date)} · {test.batchName ?? "All classes"} <StatusBadge status={test.status} />
          </span>
        }
      />
      <TestForm
        catalog={catalog}
        initial={{
          id: test.id,
          phase_id: test.phase.id,
          subject_id: test.subject.id,
          batch_id: test.batchId,
          title: test.title === test.subject.name ? null : test.title,
          test_date: test.date,
          start_time: test.startTime,
          duration_minutes: test.durationMinutes,
          total_marks: test.totalMarks,
          instructions: test.instructions,
          manual_status: test.manualStatus,
          status_note: test.statusNote,
          topics: test.topics,
        }}
      />
    </>
  );
}
