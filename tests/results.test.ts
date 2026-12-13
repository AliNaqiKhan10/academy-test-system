import { describe, expect, it } from "vitest";
import {
  computePhaseResult,
  formatMarks,
  formatPercent,
  gradeFor,
  markInputText,
  parseMarkInput,
  rankByPercent,
  type MarkValue,
  type ResultTest,
} from "@/lib/results";

const test = (id: string, sortOrder: number, totalMarks: number | null = 30): ResultTest => ({
  testId: id,
  subjectName: id.toUpperCase(),
  subjectCode: id,
  subjectColor: "#000000",
  totalMarks,
  sortOrder,
});

const marks = (entries: Record<string, MarkValue>) => new Map(Object.entries(entries));

describe("computePhaseResult", () => {
  it("adds marked subjects, counts absent as zero, and skips subjects with no entry", () => {
    const result = computePhaseResult(
      [test("eng", 2), test("math", 1, 25), test("bio", 3), test("tq", 4)],
      marks({
        math: { obtained: 20, absent: false },
        eng: { obtained: 22.5, absent: false },
        bio: { obtained: null, absent: true },
      }),
    );
    expect(result.subjects.map((s) => [s.subjectCode, s.state])).toEqual([
      ["math", "marked"],
      ["eng", "marked"],
      ["bio", "absent"],
      ["tq", "none"],
    ]);
    expect(result.obtained).toBe(42.5);
    expect(result.total).toBe(85);
    expect(result.percent).toBe(50);
    expect(result.grade).toBe("C");
    expect(result.counted).toBe(3);
    expect(result.absentCount).toBe(1);
    expect(result.failedCount).toBe(1);
    expect(result.passed).toBe(true);
  });

  it("gives no grade when nothing is entered", () => {
    const result = computePhaseResult([test("eng", 1)], new Map());
    expect(result).toMatchObject({ obtained: 0, total: 0, percent: null, grade: null, passed: null, counted: 0 });
  });

  it("ignores a subject whose test has no total", () => {
    const result = computePhaseResult([test("eng", 1, null)], marks({ eng: { obtained: 10, absent: false } }));
    expect(result.subjects[0].state).toBe("none");
    expect(result.total).toBe(0);
  });

  it("avoids floating-point noise in totals", () => {
    const result = computePhaseResult(
      [test("a", 1), test("b", 2), test("c", 3)],
      marks({
        a: { obtained: 0.1, absent: false },
        b: { obtained: 0.2, absent: false },
        c: { obtained: 14.5, absent: false },
      }),
    );
    expect(result.obtained).toBe(14.8);
  });
});

describe("grades", () => {
  it("uses the board scale with a 33% pass mark", () => {
    expect([80, 79.99, 70, 60, 50, 40, 33, 32.99, 0].map((p) => gradeFor(p).grade)).toEqual([
      "A+", "A", "A", "B", "C", "D", "E", "F", "F",
    ]);
  });
});

describe("rankByPercent", () => {
  it("shares positions on ties and skips students with no result", () => {
    const rows = [{ percent: 70 }, { percent: 90 }, { percent: null }, { percent: 70 }, { percent: 50 }];
    const ranks = rankByPercent(rows);
    expect(rows.map((r) => ranks.get(r) ?? null)).toEqual([2, 1, null, 2, 4]);
  });
});

describe("marks input", () => {
  it("parses numbers, absent and blanks", () => {
    expect(parseMarkInput(" 12.5 ", 30)).toEqual({ ok: true, value: { obtained: 12.5, absent: false } });
    expect(parseMarkInput("Ab", 30)).toEqual({ ok: true, value: { obtained: null, absent: true } });
    expect(parseMarkInput("a", 30)).toEqual({ ok: true, value: { obtained: null, absent: true } });
    expect(parseMarkInput("", 30)).toEqual({ ok: true, value: null });
    expect(parseMarkInput("0", 30)).toEqual({ ok: true, value: { obtained: 0, absent: false } });
  });

  it("rejects text, negatives, too many decimals and marks above the total", () => {
    expect(parseMarkInput("abc", 30).ok).toBe(false);
    expect(parseMarkInput("-3", 30).ok).toBe(false);
    expect(parseMarkInput("12.345", 30).ok).toBe(false);
    expect(parseMarkInput("31", 30)).toEqual({ ok: false, error: "Cannot be more than 30" });
  });

  it("shows stored values the way they are typed", () => {
    expect(markInputText(undefined)).toBe("");
    expect(markInputText({ obtained: null, absent: true })).toBe("A");
    expect(markInputText({ obtained: 14.5, absent: false })).toBe("14.5");
  });

  it("formats marks and percentages", () => {
    expect(formatMarks(12)).toBe("12");
    expect(formatMarks(null)).toBe("—");
    expect(formatPercent(66.666)).toBe("66.7%");
    expect(formatPercent(50)).toBe("50%");
  });
});
