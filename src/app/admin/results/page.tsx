import type { Metadata } from "next";
import Link from "next/link";
import { Award, ClipboardList, Percent, TrendingUp, Users } from "lucide-react";
import { FilterBar } from "@/components/admin/filter-bar";
import { buttonClasses } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth/session";
import { listCatalog } from "@/lib/data/admin";
import { isUuid, loadPhaseGrid } from "@/lib/data/results";
import { formatPercent, round2 } from "@/lib/results";
import { MarksGrid, type GridRowView } from "./marks-grid";

export const metadata: Metadata = { title: "Results" };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export default async function ResultsPage({ searchParams }: PageProps<"/admin/results">) {
  const params = await searchParams;
  const wanted = { class: one(params.class), phase: one(params.phase) };
  // With both ids in the URL, everything loads in one round trip.
  const [, catalog, preloaded] = await Promise.all([
    requireAdmin(),
    listCatalog(),
    isUuid(wanted.class) && isUuid(wanted.phase) ? loadPhaseGrid(wanted.class, wanted.phase) : null,
  ]);
  const classes = catalog.batches.filter((b) => b.is_active);

  // Default to the first class and first phase so the page is never empty.
  const batch = classes.find((b) => b.id === one(params.class)) ?? classes[0];
  const phase = catalog.phases.find((p) => p.id === one(params.phase)) ?? catalog.phases[0];

  const header = (
    <PageHeader
      title="Results"
      description="Marks for every student, one class and phase at a time."
      actions={
        <Link href={`/admin/results/class-list${batch ? `?class=${batch.id}` : ""}`} className={buttonClasses("outline")}>
          <ClipboardList className="h-4 w-4" aria-hidden />
          Class lists
        </Link>
      }
    />
  );

  if (!batch || !phase) {
    return (
      <>
        {header}
        <EmptyState title="Nothing to show yet" description="Add at least one class and one phase first." />
      </>
    );
  }

  const grid =
    preloaded && batch.id === wanted.class && phase.id === wanted.phase ? preloaded : await loadPhaseGrid(batch.id, phase.id);
  const rows: GridRowView[] = grid.rows.map((row) => ({
    student: row.student,
    marks: Object.fromEntries(row.marks),
    result: row.result,
    position: row.position,
  }));

  const withResult = grid.rows.filter((r) => r.result.percent !== null);
  const average = withResult.length
    ? round2(withResult.reduce((sum, r) => sum + (r.result.percent as number), 0) / withResult.length)
    : null;
  const passed = withResult.filter((r) => r.result.passed).length;
  const top = withResult.filter((r) => r.position === 1);

  return (
    <>
      {header}
      <FilterBar
        current={{ class: batch.id, phase: phase.id }}
        filters={[
          {
            name: "class",
            label: "Class",
            allLabel: classes[0] ? `${classes[0].name} (default)` : "Select",
            options: classes.map((b) => ({ value: b.id, label: b.name })),
          },
          {
            name: "phase",
            label: "Phase",
            allLabel: catalog.phases[0] ? `${catalog.phases[0].name} (default)` : "Select",
            options: catalog.phases.map((p) => ({ value: p.id, label: p.code ? `${p.code} · ${p.name}` : p.name })),
          },
        ]}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={<Users className="h-5 w-5" />} label="Students with results" value={`${withResult.length} / ${rows.length}`} tone="brand" />
        <Stat icon={<Percent className="h-5 w-5" />} label="Class average" value={formatPercent(average)} tone="violet" />
        <Stat
          icon={<TrendingUp className="h-5 w-5" />}
          label="Passed (33%+)"
          value={withResult.length ? `${passed} / ${withResult.length}` : "—"}
          tone="emerald"
        />
        <Stat
          icon={<Award className="h-5 w-5" />}
          label="Top of the class"
          value={top.length ? top.map((r) => r.student.fullName).join(", ") : "—"}
          sub={top[0] ? formatPercent(top[0].result.percent) : undefined}
          tone="amber"
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-10 w-10" />}
          title={`No students in ${batch.name}'s class list`}
          description="Add students to the class list, then enter their marks here."
          action={
            <Link href={`/admin/results/class-list?class=${batch.id}`} className={buttonClasses()}>
              Open class list
            </Link>
          }
        />
      ) : grid.tests.length === 0 ? (
        <EmptyState
          title={`No ${phase.name} tests for ${batch.name}`}
          description="Results are entered per test. Add this phase's tests on the Tests page first."
        />
      ) : (
        <MarksGrid tests={grid.tests} rows={rows} phaseId={phase.id} />
      )}
      <p className="mt-3 text-xs text-slate-500">
        Absent counts as 0 out of the test&apos;s total. An empty cell means the student did not take that subject, so it is
        left out of their total. Pass mark is 33%.
      </p>
    </>
  );
}

const TONES = {
  brand: "from-brand-50 to-white text-brand-700 [&_.icon]:bg-brand-100",
  violet: "from-violet-50 to-white text-violet-700 [&_.icon]:bg-violet-100",
  emerald: "from-emerald-50 to-white text-emerald-700 [&_.icon]:bg-emerald-100",
  amber: "from-amber-50 to-white text-amber-700 [&_.icon]:bg-amber-100",
};

function Stat({
  icon,
  label,
  value,
  sub,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  tone: keyof typeof TONES;
}) {
  return (
    <Card className={`bg-gradient-to-br p-4 ${TONES[tone]}`}>
      <div className="flex items-start gap-3">
        <span aria-hidden className="icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-500">{label}</p>
          <p className="truncate text-lg font-bold text-slate-900" title={value}>
            {value}
          </p>
          {sub && <p className="text-xs font-semibold">{sub}</p>}
        </div>
      </div>
    </Card>
  );
}
