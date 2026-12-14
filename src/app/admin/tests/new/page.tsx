import type { Metadata } from "next";
import { Alert, PageHeader } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/session";
import { listCatalog } from "@/lib/data/admin";
import { zonedNow } from "@/lib/datetime";
import { TestForm } from "../test-form";

export const metadata: Metadata = { title: "New test" };

export default async function NewTestPage() {
  const [, catalog] = await Promise.all([requireAdmin(), listCatalog()]);
  const ready = catalog.phases.length > 0 && catalog.subjects.length > 0;

  return (
    <>
      <PageHeader title="New test" description="Students see the test as soon as you save it." />
      {ready ? (
        <TestForm
          catalog={catalog}
          initial={{
            phase_id: "",
            subject_id: "",
            batch_id: null,
            title: null,
            test_date: zonedNow().date,
            start_time: "16:00",
            duration_minutes: 60,
            total_marks: 30,
            instructions: null,
            manual_status: null,
            status_note: null,
            topics: [],
          }}
        />
      ) : (
        <Alert tone="info">Add at least one phase and one subject before scheduling tests.</Alert>
      )}
    </>
  );
}
