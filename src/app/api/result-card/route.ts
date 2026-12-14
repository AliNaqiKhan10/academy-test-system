import type { NextRequest } from "next/server";
import { brand } from "@/config/brand";
import { getCurrentUser, getSessionUserId } from "@/lib/auth/session";
import { getStudentRecordForProfile, loadResultCard } from "@/lib/data/results";
import { formatLongDate, zonedNow } from "@/lib/datetime";
import { readLocalLogo } from "@/lib/brand-icon";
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
  const phaseId = request.nextUrl.searchParams.get("phase") ?? "";
  if (!UUID.test(phaseId)) return plain(400, "Missing or invalid phase.");

  // Load the user and (for students) their class-list record together.
  const userId = await getSessionUserId();
  if (!userId) return plain(401, "Please sign in.");
  const [user, ownRecord] = await Promise.all([getCurrentUser(), getStudentRecordForProfile(userId)]);
  if (!user || !user.isActive) return plain(401, "Please sign in.");

  let student: string | NonNullable<typeof ownRecord>;
  if (user.role === "admin") {
    const requested = request.nextUrl.searchParams.get("student") ?? "";
    if (!UUID.test(requested)) return plain(400, "Missing or invalid student.");
    student = requested;
  } else {
    // Students always get their own card; any ?student= is ignored.
    if (!ownRecord) return plain(404, "Your results are not linked yet.");
    student = ownRecord;
  }

  const data = await loadResultCard(student, phaseId);
  if (!data || data.result.counted === 0) return plain(404, "No result for this phase yet.");

  const logoFile = await readLocalLogo();
  const logo = logoFile && logoFile.type !== "webp" ? { bytes: logoFile.bytes, type: logoFile.type } : null;
  const bytes = await buildResultCardPdf(data, { name: brand.academyName, primaryColor: brand.primaryColor, logo }, formatLongDate(zonedNow().date));
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${resultCardFileName(data)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
