import type { Metadata } from "next";
import Link from "next/link";
import { CalendarRange, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { FilterBar } from "@/components/admin/filter-bar";
import { StatusBadge } from "@/components/status-badge";
import { buttonClasses } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/session";
import { listCatalog } from "@/lib/data/admin";
import { listVisibleTests } from "@/lib/data/tests";
import { formatShortDate, formatTime } from "@/lib/datetime";
import { STATUS_LABELS, type TestStatus } from "@/lib/status";
import { deleteTest } from "../actions/tests";
import { StatusSelect } from "./status-select";

export const metadata: Metadata = { title: "Tests" };

const PAGE_SIZE = 25;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES = Object.keys(STATUS_LABELS) as TestStatus[];

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export default async function AdminTestsPage({ searchParams }: PageProps<"/admin/tests">) {
  await requireAdmin();
  const params = await searchParams;
  const filters = {
    class: one(params.class),
    phase: one(params.phase),
    subject: one(params.subject),
    status: one(params.status),
    q: one(params.q).toLowerCase().slice(0, 100),
  };

  const [catalog, allTests] = await Promise.all([
    listCatalog(),
    listVisibleTests({
      batchId: filters.class === "all-classes" || UUID.test(filters.class) ? filters.class : null,
      phaseId: UUID.test(filters.phase) ? filters.phase : null,
      subjectId: UUID.test(filters.subject) ? filters.subject : null,
    }),
  ]);

  const filtered = allTests.filter(
    (t) =>
      (!filters.status || t.status === filters.status) &&
      (!filters.q ||
        t.title.toLowerCase().includes(filters.q) ||
        t.subject.name.toLowerCase().includes(filters.q) ||
        t.topics.some((topic) => topic.toLowerCase().includes(filters.q))),
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(pageCount, Math.max(1, Number.parseInt(one(params.page), 10) || 1));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const pageHref = (p: number) => {
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => v && qs.set(k, v));
    if (p > 1) qs.set("page", String(p));
    return `/admin/tests${qs.size ? `?${qs}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Tests"
        description={`${filtered.length} ${filtered.length === 1 ? "test" : "tests"}${filtered.length !== allTests.length ? ` (filtered from ${allTests.length})` : ""}`}
        actions={
          <Link href="/admin/tests/new" className={buttonClasses("primary")}>
            <Plus className="h-4 w-4" aria-hidden />
            New test
          </Link>
        }
      />

      <FilterBar
        search={{ name: "q", placeholder: "Subject, title or syllabus…" }}
        filters={[
          {
            name: "class",
            label: "Class",
            allLabel: "All classes",
            options: [
              ...catalog.batches.map((b) => ({ value: b.id, label: b.name })),
              { value: "all-classes", label: "Set for every class" },
            ],
          },
          { name: "phase", label: "Phase", allLabel: "All phases", options: catalog.phases.map((p) => ({ value: p.id, label: p.name })) },
          { name: "subject", label: "Subject", allLabel: "All subjects", options: catalog.subjects.map((s) => ({ value: s.id, label: s.name })) },
          { name: "status", label: "Status", allLabel: "Any status", options: STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] })) },
        ]}
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={<CalendarRange className="h-10 w-10" />}
          title={allTests.length === 0 ? "No tests yet" : "No tests match these filters"}
          description={allTests.length === 0 ? "Schedule your first test to get started." : "Try clearing a filter."}
          action={
            allTests.length === 0 ? (
              <Link href="/admin/tests/new" className={buttonClasses("primary")}>
                New test
              </Link>
            ) : undefined
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[0.7rem] uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Date</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Test</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Class</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Phase</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Override</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((test) => (
                  <tr key={test.id} className="align-top transition-colors hover:bg-brand-50/40">
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="font-medium text-slate-900">{formatShortDate(test.date)}</p>
                      <p className="text-xs text-slate-500">{formatTime(test.startTime) ?? "No time"}</p>
                    </td>
                    <td className="max-w-xs px-4 py-3">
                      <p className="flex items-center gap-2 font-medium text-slate-900">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: test.subject.color }} aria-hidden />
                        {test.title}
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-500" dir="auto">
                        {test.topics.length ? test.topics.join(" · ") : "Syllabus to be announced"}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{test.batchName ?? "All classes"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{test.phase.name}</td>
                    <td className="px-4 py-3"><StatusBadge status={test.status} /></td>
                    <td className="px-4 py-3">
                      <StatusSelect id={test.id} value={test.manualStatus} label={`${test.title} on ${formatShortDate(test.date)}`} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-right">
                      <Link
                        href={`/admin/tests/${test.id}/edit`}
                        className={buttonClasses("ghost", "sm")}
                        aria-label={`Edit ${test.title} on ${formatShortDate(test.date)}`}
                      >
                        <Pencil className="h-4 w-4" aria-hidden />
                        Edit
                      </Link>
                      <ConfirmAction
                        action={deleteTest}
                        fields={{ id: test.id }}
                        title="Delete this test?"
                        description={`${test.title} on ${formatShortDate(test.date)} (${test.batchName ?? "all classes"}) and its syllabus will be removed for students. This cannot be undone.`}
                        confirmLabel="Delete test"
                        buttonProps={{ "aria-label": `Delete ${test.title} on ${formatShortDate(test.date)}`, className: "text-red-600 hover:bg-red-50 hover:text-red-700" }}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </ConfirmAction>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pageCount > 1 && (
            <nav aria-label="Pagination" className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
              <span className="text-slate-500">
                Page {page} of {pageCount}
              </span>
              <div className="flex gap-2">
                {page > 1 ? (
                  <Link href={pageHref(page - 1)} className={buttonClasses("outline", "sm")}>
                    <ChevronLeft className="h-4 w-4" aria-hidden /> Previous
                  </Link>
                ) : null}
                {page < pageCount ? (
                  <Link href={pageHref(page + 1)} className={buttonClasses("outline", "sm")}>
                    Next <ChevronRight className="h-4 w-4" aria-hidden />
                  </Link>
                ) : null}
              </div>
            </nav>
          )}
        </Card>
      )}
    </>
  );
}
