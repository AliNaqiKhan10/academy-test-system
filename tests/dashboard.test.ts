import { describe, expect, it } from "vitest";
import { buildDashboard, parseTab } from "@/lib/dashboard";
import type { TestView } from "@/lib/data/tests";
import type { TestStatus } from "@/lib/status";

const now = new Date("2026-12-12T10:00:00+05:00");
const p1 = { id: "p1", name: "Phase 1", code: "T1", sortOrder: 1 };
const p2 = { id: "p2", name: "Phase 2", code: "T2", sortOrder: 2 };

let seq = 0;
function makeTest(date: string, status: TestStatus, phase = p1): TestView {
  seq++;
  return {
    id: `t${seq}`,
    title: `Test ${seq}`,
    date,
    startTime: "08:00:00",
    durationMinutes: 60,
    totalMarks: 50,
    instructions: null,
    manualStatus: null,
    statusNote: null,
    status,
    batchId: null,
    batchName: null,
    phase,
    subject: { id: "s", name: "Maths", code: "MATH", color: "#000000" },
    topics: [],
  };
}

const tests = [
  makeTest("2026-12-01", "done", p1),
  makeTest("2026-12-05", "done", p1),
  makeTest("2026-12-12", "today", p2),
  makeTest("2026-12-20", "upcoming", p2),
  makeTest("2026-12-15", "upcoming", p2),
  makeTest("2026-12-18", "cancelled", p2),
];

describe("buildDashboard", () => {
  it("counts tests per tab", () => {
    expect(buildDashboard(tests, { tab: "today", phaseId: null }, now).counts).toEqual({
      today: 1,
      upcoming: 2,
      completed: 3,
    });
  });

  it("computes progress per phase in phase order", () => {
    const { phases } = buildDashboard(tests, { tab: "today", phaseId: null }, now);
    expect(phases.map((p) => [p.name, p.done, p.total])).toEqual([
      ["Phase 1", 2, 2],
      ["Phase 2", 1, 4],
    ]);
  });

  it("sorts upcoming soonest-first and completed newest-first", () => {
    const upcoming = buildDashboard(tests, { tab: "upcoming", phaseId: null }, now);
    expect(upcoming.groups.flatMap((g) => g.tests.map((t) => t.date))).toEqual(["2026-12-15", "2026-12-20"]);
    const completed = buildDashboard(tests, { tab: "completed", phaseId: null }, now);
    expect(completed.groups.flatMap((g) => g.tests.map((t) => t.date))).toEqual([
      "2026-12-18",
      "2026-12-05",
      "2026-12-01",
    ]);
  });

  it("filters by phase", () => {
    const d = buildDashboard(tests, { tab: "completed", phaseId: "p1" }, now);
    expect(d.counts).toEqual({ today: 0, upcoming: 0, completed: 2 });
    expect(d.groups).toHaveLength(1);
    expect(d.groups[0].phase.id).toBe("p1");
  });

  it("picks the next test, skipping cancelled ones", () => {
    expect(buildDashboard(tests, { tab: "today", phaseId: null }, now).nextTest?.date).toBe("2026-12-12");
  });
});

describe("parseTab", () => {
  it("defaults to today for unknown values", () => {
    expect(parseTab(undefined)).toBe("today");
    expect(parseTab("bogus")).toBe("today");
    expect(parseTab(["completed"])).toBe("completed");
  });
});
