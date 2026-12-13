import type { NextRequest } from "next/server";
import { brand } from "@/config/brand";
import { getCurrentUser } from "@/lib/auth/session";
import { getStudentRecordForProfile, loadResultCard } from "@/lib/data/results";
import { formatLongDate, zonedNow } from "@/lib/datetime";
import { buildResultCardPdf, resultCardFileName } from "@/lib/result-pdf";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function plain(status: number, message: string) {
  return new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

/**
 * GET /api/result-card?phase=<id>[&student=<id>]
 * Students always get their own card (any ?student= is ignored); admins pass
 * the student. RLS enforces the same thing again in every query.
 */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isActive) return plain(401, "Please sign in.");

  const phaseId = request.nextUrl.searchParams.get("phase") ?? "";
  if (!UUID.test(phaseId)) return plain(400, "Missing or invalid phase.");

  let studentId: string;
  if (user.role === "admin") {
    studentId = request.nextUrl.searchParams.get("student") ?? "";
    if (!UUID.test(studentId)) return plain(400, "Missing or invalid student.");
  } else {
    const record = await getStudentRecordForProfile(user.id);
    if (!record) return plain(404, "Your results are not linked yet.");
    studentId = record.id;
  }

  const data = await loadResultCard(studentId, phaseId);
  if (!data || data.result.counted === 0) return plain(404, "No result for this phase yet.");

  const bytes = await buildResultCardPdf(data, { name: brand.name, primaryColor: brand.primaryColor }, formatLongDate(zonedNow().date));
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${resultCardFileName(data)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
