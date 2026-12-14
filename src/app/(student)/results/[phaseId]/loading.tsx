import { Skeleton } from "@/components/ui/misc";

export default function ResultCardLoading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading your result card">
      <div className="flex justify-between">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-10 w-56 rounded-xl" />
      </div>
      <Skeleton className="h-28 rounded-3xl" />
      <div className="space-y-2 rounded-3xl border border-slate-200 bg-white p-6">
        {Array.from({ length: 9 }).map((_, i) => (
          <Skeleton key={i} className="h-9" />
        ))}
      </div>
    </div>
  );
}
