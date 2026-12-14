import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ResultCard } from "@/components/result-card";
import { ResultCardActions } from "@/components/result-card-actions";
import { requireAdmin } from "@/lib/auth/session";
import { loadResultCard } from "@/lib/data/results";
import { formatLongDate, zonedNow } from "@/lib/datetime";

export const metadata: Metadata = { title: "Result card" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export default async function AdminResultCardPage({ searchParams }: PageProps<"/admin/results/card">) {
  const params = await searchParams;
  const studentId = one(params.student);
  const phaseId = one(params.phase);
  if (!UUID.test(studentId) || !UUID.test(phaseId)) notFound();

  const [, data] = await Promise.all([requireAdmin(), loadResultCard(studentId, phaseId)]);
  if (!data) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/admin/results?class=${data.student.batchId}&phase=${phaseId}`}
          scroll={false}
          className="inline-flex items-center gap-1.5 rounded text-sm font-medium text-slate-600 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to results
        </Link>
        <ResultCardActions pdfHref={`/api/result-card?phase=${phaseId}&student=${studentId}`} />
      </div>
      <ResultCard data={data} issuedOn={formatLongDate(zonedNow().date)} />
    </div>
  );
}
