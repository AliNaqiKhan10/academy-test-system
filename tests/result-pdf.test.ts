import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { ResultCardData } from "@/lib/data/results";
import { computePhaseResult } from "@/lib/results";
import { buildResultCardPdf, resultCardFileName } from "@/lib/result-pdf";

const tests = [
  { testId: "m", subjectName: "Mathematics", subjectCode: "MATH", subjectColor: "#2563eb", totalMarks: 25, sortOrder: 1 },
  { testId: "u", subjectName: "Urdu", subjectCode: "URD", subjectColor: "#16a34a", totalMarks: 30, sortOrder: 2 },
  { testId: "b", subjectName: "Computer / Biology", subjectCode: "COMP-BIO", subjectColor: "#9333ea", totalMarks: 30, sortOrder: 3 },
];

const card = (fullName: string): ResultCardData => ({
  student: { id: "s", fullName, rollNumber: "12", batchId: "c", batchName: "Class 10" },
  phase: { id: "p", name: "Phase 1", code: "T1", sortOrder: 1 },
  result: computePhaseResult(
    tests,
    new Map([
      ["m", { obtained: 17.5, absent: false }],
      ["u", { obtained: null, absent: true }],
    ]),
  ),
  position: { rank: 3, of: 15 },
});

describe("result card PDF", () => {
  it("produces a one-page A4 PDF", async () => {
    const bytes = await buildResultCardPdf(card("Zainab"), { name: "Test Academy", primaryColor: "#1d4ed8" }, "13 December 2026");
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(Math.round(doc.getPage(0).getWidth())).toBe(595);
    expect(doc.getTitle()).toBe("Result card - Zainab - T1");
  });

  it("does not crash on names the standard fonts cannot draw", async () => {
    const bytes = await buildResultCardPdf(card("زینب"), { name: "اکیڈمی Academy", primaryColor: "not-a-colour" }, "today");
    expect(bytes.length).toBeGreaterThan(1000);
  });

  it("draws the academy logo, and still works if the logo is broken", async () => {
    const logo = { bytes: new Uint8Array(readFileSync(join(process.cwd(), "public", "brainup-logo.png"))), type: "png" as const };
    const plain = await buildResultCardPdf(card("Zainab"), { name: "Test Academy", primaryColor: "#1d4ed8" }, "today");
    const withLogo = await buildResultCardPdf(card("Zainab"), { name: "Test Academy", primaryColor: "#1d4ed8", logo }, "today");
    expect(withLogo.length).toBeGreaterThan(plain.length + 10_000);
    const broken = await buildResultCardPdf(
      card("Zainab"),
      { name: "Test Academy", primaryColor: "#1d4ed8", logo: { bytes: new Uint8Array([1, 2, 3]), type: "png" } },
      "today",
    );
    expect((await PDFDocument.load(broken)).getPageCount()).toBe(1);
  });

  it("makes a safe file name", () => {
    expect(resultCardFileName(card("Anusha Tariq"))).toBe("Result-T1-Anusha-Tariq.pdf");
    expect(resultCardFileName(card('a/b\\c"d'))).toBe("Result-T1-abcd.pdf");
    expect(resultCardFileName(card("زینب"))).toMatch(/^Result-T1-.+\.pdf$/);
  });
});
