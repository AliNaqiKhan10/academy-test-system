import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { ResultCard } from "@/components/result-card";
import { ResultCardActions } from "@/components/result-card-actions";
import { getSessionUserId, requireStudent } from "@/lib/auth/session";
import { getStudentRecordForProfile, loadResultCard } from "@/lib/data/results";
import { formatLongDate, zonedNow } from "@/lib/datetime";

export const metadata: Metadata = { title: "Result card" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ResultCardPage({ params }: PageProps<"/results/[phaseId]">) {
  const { phaseId } = await params;
  if (!UUID.test(phaseId)) notFound();

  const userId = await getSessionUserId();
  const [, record] = await Promise.all([requireStudent(), userId ? getStudentRecordForProfile(userId) : null]);
  if (!record) notFound();
  const data = await loadResultCard(record, phaseId);
  if (!data || data.result.counted === 0) notFound();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <BackLink
          href="/results"
          className="inline-flex items-center gap-1.5 rounded text-sm font-medium text-slate-600 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          All results
        </BackLink>
        <ResultCardActions pdfHref={`/api/result-card?phase=${phaseId}`} />
      </div>
      <ResultCard data={data} issuedOn={formatLongDate(zonedNow().date)} />
    </div>
  );
}
