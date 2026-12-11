import { Skeleton } from "@/components/ui/misc";

export default function TestDetailLoading() {
  return (
    <div className="mx-auto max-w-3xl space-y-4" aria-busy="true" aria-label="Loading test">
      <Skeleton className="h-4 w-32" />
      <div className="rounded-xl border border-slate-200 bg-white p-7">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-2 h-8 w-64" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </div>
        <Skeleton className="mt-8 h-24" />
      </div>
    </div>
  );
}
