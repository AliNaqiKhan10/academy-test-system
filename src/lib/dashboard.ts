import type { TestView } from "@/lib/data/tests";
import { phaseProgress, tabForStatus, type PhaseProgress, type StudentTab } from "@/lib/status";

export const STUDENT_TABS: { id: StudentTab; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "completed", label: "Completed" },
];

export function parseTab(value: string | string[] | undefined): StudentTab {
  const v = Array.isArray(value) ? value[0] : value;
  return v === "upcoming" || v === "completed" ? v : "today";
}

type PhaseInfo = TestView["phase"];

export type PhaseSummary = PhaseInfo & PhaseProgress;
export type PhaseGroup = { phase: PhaseInfo; tests: TestView[] };

export type Dashboard = {
  counts: Record<StudentTab, number>;
  phases: PhaseSummary[];
  groups: PhaseGroup[];
  nextTest: TestView | null;
};

/**
 * Split a student's tests into tabs, phase progress and phase-wise groups.
 * Completed tests are newest-first; everything else is soonest-first.
 */
export function buildDashboard(
  tests: TestView[],
  { tab, phaseId }: { tab: StudentTab; phaseId: string | null },
  now: Date = new Date(),
): Dashboard {
  const byPhase = new Map<string, { phase: PhaseInfo; tests: TestView[] }>();
  for (const test of tests) {
    const entry = byPhase.get(test.phase.id) ?? { phase: test.phase, tests: [] };
    entry.tests.push(test);
    byPhase.set(test.phase.id, entry);
  }

  const phases: PhaseSummary[] = [...byPhase.values()]
    .sort((a, b) => a.phase.sortOrder - b.phase.sortOrder || a.phase.name.localeCompare(b.phase.name))
    .map(({ phase, tests: list }) => ({ ...phase, ...phaseProgress(list.map((t) => t.status)) }));

  const inPhase = phaseId ? tests.filter((t) => t.phase.id === phaseId) : tests;
  const withTab = inPhase.map((test) => ({ test, tab: tabForStatus(test.status, test.date, now) }));

  const counts: Record<StudentTab, number> = { today: 0, upcoming: 0, completed: 0 };
  withTab.forEach(({ tab: t }) => counts[t]++);

  const selected = withTab.filter((entry) => entry.tab === tab).map((entry) => entry.test);
  const chrono = (a: TestView, b: TestView) =>
    a.date.localeCompare(b.date) || (a.startTime ?? "99").localeCompare(b.startTime ?? "99");
  selected.sort(tab === "completed" ? (a, b) => chrono(b, a) : chrono);

  const groups: PhaseGroup[] = [];
  for (const test of selected) {
    let group = groups.find((g) => g.phase.id === test.phase.id);
    if (!group) {
      group = { phase: test.phase, tests: [] };
      groups.push(group);
    }
    group.tests.push(test);
  }

  const nextTest =
    withTab
      .filter((e) => e.tab === "today" || e.tab === "upcoming")
      .map((e) => e.test)
      .filter((t) => t.status !== "cancelled")
      .sort(chrono)[0] ?? null;

  return { counts, phases, groups, nextTest };
}
