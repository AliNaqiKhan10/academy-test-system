import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import type { ResultCardData } from "@/lib/data/results";
import { GRADES, PASS_PERCENT, formatMarks, formatPercent, type Grade, type SubjectResult } from "@/lib/results";

const GRADE_COLORS: Record<Grade, string> = {
  "A+": "#047857",
  A: "#059669",
  B: "#0369a1",
  C: "#4338ca",
  D: "#b45309",
  E: "#c2410c",
  F: "#b91c1c",
};

function hex(color: string): RGB {
  const value = color.replace("#", "");
  const full = value.length === 3 ? [...value].map((c) => c + c).join("") : value;
  const n = Number.parseInt(full, 16);
  if (Number.isNaN(n) || full.length !== 6) return rgb(0.11, 0.31, 0.85);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

const SLATE_900 = hex("#0f172a");
const SLATE_600 = hex("#475569");
const SLATE_400 = hex("#94a3b8");
const SLATE_200 = hex("#e2e8f0");
const SLATE_50 = hex("#f8fafc");
const WHITE = rgb(1, 1, 1);
const GREEN = hex("#047857");
const RED = hex("#b91c1c");

function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

/**
 * The standard PDF fonts only cover Western European characters. Anything
 * else (for example an Urdu name) is replaced so the PDF still renders.
 */
function makeSafe(font: PDFFont) {
  const cache = new Map<string, boolean>();
  return (text: string) =>
    [...text]
      .map((ch) => {
        if (!cache.has(ch)) {
          try {
            font.encodeText(ch);
            cache.set(ch, true);
          } catch {
            cache.set(ch, false);
          }
        }
        return cache.get(ch) ? ch : "?";
      })
      .join("");
}

/** logo: PNG or JPEG bytes drawn in the header when given. */
export type PdfBrand = { name: string; primaryColor: string; logo?: { bytes: Uint8Array; type: "png" | "jpeg" } | null };

export async function buildResultCardPdf(data: ResultCardData, brand: PdfBrand, issuedOn: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Result card - ${data.student.fullName} - ${data.phase.code ?? data.phase.name}`);
  pdf.setAuthor(brand.name);
  pdf.setCreator(brand.name);

  const page = pdf.addPage([595.28, 841.89]); // A4
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const safe = makeSafe(regular);
  const primary = hex(brand.primaryColor);
  const { width, height } = page.getSize();
  const margin = 40;

  const text = (
    p: PDFPage,
    value: string,
    x: number,
    y: number,
    opts: { size?: number; font?: PDFFont; color?: RGB; align?: "left" | "right" | "center"; maxWidth?: number } = {},
  ) => {
    const font = opts.font ?? regular;
    const size = opts.size ?? 10;
    let content = safe(value);
    if (opts.maxWidth) {
      while (content.length > 1 && font.widthOfTextAtSize(content, size) > opts.maxWidth) content = content.slice(0, -2) + "…";
    }
    const w = font.widthOfTextAtSize(content, size);
    const left = opts.align === "right" ? x - w : opts.align === "center" ? x - w / 2 : x;
    p.drawText(content, { x: left, y, size, font, color: opts.color ?? SLATE_900 });
  };

  // ---- Header band
  const bandHeight = 96;
  page.drawRectangle({ x: 0, y: height - bandHeight, width, height: bandHeight, color: primary });
  let titleX = margin;
  if (brand.logo) {
    try {
      const image = brand.logo.type === "png" ? await pdf.embedPng(brand.logo.bytes) : await pdf.embedJpg(brand.logo.bytes);
      const d = 64;
      const cy = height - bandHeight / 2;
      page.drawCircle({ x: margin + d / 2, y: cy, size: d / 2 + 2, color: WHITE });
      page.drawImage(image, { x: margin, y: cy - d / 2, width: d, height: d });
      titleX = margin + d + 14;
    } catch {
      // An unreadable logo never blocks the result card.
    }
  }
  text(page, brand.name, titleX, height - 46, { size: 20, font: bold, color: WHITE, maxWidth: width - 180 - titleX });
  text(page, "RESULT CARD", titleX, height - 66, { size: 10, font: bold, color: WHITE });
  text(page, "PHASE", width - margin, height - 34, { size: 8, font: bold, color: WHITE, align: "right" });
  text(page, data.phase.code ?? data.phase.name, width - margin, height - 60, {
    size: 24,
    font: bold,
    color: WHITE,
    align: "right",
    maxWidth: 160,
  });
  if (data.phase.code) {
    text(page, data.phase.name, width - margin, height - 78, { size: 9, color: WHITE, align: "right", maxWidth: 160 });
  }

  // ---- Student details
  let y = height - bandHeight - 34;
  const detail = (label: string, value: string, x: number, maxWidth: number, size = 12) => {
    text(page, label.toUpperCase(), x, y + 14, { size: 7.5, font: bold, color: SLATE_400 });
    text(page, value, x, y - 2, { size, font: bold, maxWidth });
  };
  detail("Student", data.student.fullName, margin, 250, 15);
  detail("Class", data.student.batchName ?? "-", 320, 120);
  detail("Roll no.", data.student.rollNumber ?? "-", 460, 95);
  y -= 26;
  page.drawLine({ start: { x: margin, y }, end: { x: width - margin, y }, thickness: 0.75, color: SLATE_200 });

  // ---- Marks table
  const cols = { subject: margin + 8, total: 300, obtained: 365, percent: 425, grade: 480, status: width - margin - 8 };
  y -= 24;
  const header = (label: string, x: number, align: "left" | "right" | "center") =>
    text(page, label.toUpperCase(), x, y, { size: 7.5, font: bold, color: SLATE_600, align });
  header("Subject", cols.subject, "left");
  header("Total", cols.total, "right");
  header("Obtained", cols.obtained, "right");
  header("%", cols.percent, "right");
  header("Grade", cols.grade, "center");
  header("Status", cols.status, "right");
  y -= 8;
  page.drawLine({ start: { x: margin, y }, end: { x: width - margin, y }, thickness: 1, color: SLATE_200 });

  const rowHeight = 24;
  const status = (s: SubjectResult): [string, RGB] => {
    if (s.state === "none") return ["Not taken", SLATE_400];
    if (s.state === "absent") return ["Absent", RED];
    return s.passed ? ["Pass", GREEN] : ["Fail", RED];
  };

  data.result.subjects.forEach((subject, index) => {
    y -= rowHeight;
    if (index % 2 === 1) page.drawRectangle({ x: margin, y, width: width - margin * 2, height: rowHeight, color: SLATE_50 });
    const baseline = y + 8;
    const muted = subject.state === "none";
    page.drawCircle({ x: cols.subject + 3, y: baseline + 3.5, size: 3.5, color: hex(subject.subjectColor) });
    text(page, subject.subjectName, cols.subject + 13, baseline, { size: 10, color: muted ? SLATE_400 : SLATE_900, maxWidth: 220 });
    text(page, subject.totalMarks === null ? "-" : String(subject.totalMarks), cols.total, baseline, {
      color: muted ? SLATE_400 : SLATE_600,
      align: "right",
    });
    text(page, subject.state === "absent" ? "A" : subject.state === "none" ? "-" : formatMarks(subject.obtained), cols.obtained, baseline, {
      font: bold,
      color: muted ? SLATE_400 : SLATE_900,
      align: "right",
    });
    text(page, subject.percent === null ? "-" : formatPercent(subject.percent), cols.percent, baseline, {
      color: muted ? SLATE_400 : SLATE_600,
      align: "right",
    });
    text(page, subject.grade ?? "-", cols.grade, baseline, {
      font: bold,
      color: subject.grade ? hex(GRADE_COLORS[subject.grade]) : SLATE_400,
      align: "center",
    });
    const [label, color] = status(subject);
    text(page, label, cols.status, baseline, { size: 9, font: bold, color, align: "right" });
  });

  // Totals row
  page.drawLine({ start: { x: margin, y }, end: { x: width - margin, y }, thickness: 1.5, color: SLATE_200 });
  y -= rowHeight;
  const r = data.result;
  const baseline = y + 8;
  text(page, "Total", cols.subject, baseline, { font: bold });
  text(page, r.total ? String(r.total) : "-", cols.total, baseline, { font: bold, align: "right" });
  text(page, r.counted ? formatMarks(r.obtained) : "-", cols.obtained, baseline, { font: bold, align: "right" });
  text(page, r.percent === null ? "-" : formatPercent(r.percent), cols.percent, baseline, { font: bold, align: "right" });
  text(page, r.grade ?? "-", cols.grade, baseline, {
    font: bold,
    color: r.grade ? hex(GRADE_COLORS[r.grade]) : SLATE_400,
    align: "center",
  });

  // ---- Summary boxes
  y -= 30;
  const boxHeight = 62;
  const gap = 10;
  const boxWidth = (width - margin * 2 - gap * 3) / 4;
  const box = (i: number, label: string, value: string, sub: string | null, color: RGB = SLATE_900) => {
    const x = margin + i * (boxWidth + gap);
    page.drawRectangle({
      x,
      y: y - boxHeight,
      width: boxWidth,
      height: boxHeight,
      color: SLATE_50,
      borderColor: SLATE_200,
      borderWidth: 0.75,
    });
    text(page, label.toUpperCase(), x + 10, y - 16, { size: 7.5, font: bold, color: SLATE_400 });
    text(page, value, x + 10, y - 38, { size: 17, font: bold, color, maxWidth: boxWidth - 20 });
    if (sub) text(page, sub, x + 10, y - 52, { size: 8, color: SLATE_600, maxWidth: boxWidth - 20 });
  };
  box(0, "Percentage", r.percent === null ? "-" : formatPercent(r.percent), null);
  box(1, "Grade", r.grade ?? "-", r.remark, r.grade ? hex(GRADE_COLORS[r.grade]) : SLATE_400);
  box(2, "Class position", data.position ? ordinal(data.position.rank) : "-", data.position ? `out of ${data.position.of}` : null);
  box(3, "Result", r.passed === null ? "-" : r.passed ? "PASS" : "FAIL", null, r.passed ? GREEN : RED);
  y -= boxHeight + 28;

  // ---- Footer
  const scale = GRADES.filter((g) => g.grade !== "F")
    .map((g) => `${g.grade} ${g.min}%+`)
    .join("  ·  ");
  text(page, `Grading: ${scale}  ·  F below ${PASS_PERCENT}%`, margin, y, { size: 8, color: SLATE_600 });
  text(page, "Absent counts as 0. Subjects not taken are not counted in the total.", margin, y - 12, { size: 8, color: SLATE_600 });

  const signY = Math.min(y - 80, 110);
  text(page, `Issued on ${issuedOn}`, margin, signY, { size: 9, color: SLATE_600 });
  for (const [i, label] of ["Principal", "Class teacher"].entries()) {
    const x = width - margin - 120 - i * 150;
    page.drawLine({ start: { x, y: signY + 12 }, end: { x: x + 120, y: signY + 12 }, thickness: 0.75, color: SLATE_400 });
    text(page, label, x + 60, signY, { size: 9, color: SLATE_600, align: "center" });
  }
  text(page, brand.name, width / 2, 28, { size: 7.5, color: SLATE_400, align: "center" });

  return pdf.save();
}

/** "Result-T1-Ali-Khan.pdf": safe for every browser and file system. */
export function resultCardFileName(data: ResultCardData): string {
  const part = (value: string) =>
    value
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 60);
  const name = part(data.student.fullName) || "student";
  const phase = part(data.phase.code ?? data.phase.name) || "phase";
  return `Result-${phase}-${name}.pdf`;
}
