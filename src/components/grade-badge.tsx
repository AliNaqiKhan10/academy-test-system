import type { Grade } from "@/lib/results";
import { cn } from "@/lib/utils";

const TONES: Record<Grade, string> = {
  "A+": "bg-emerald-100 text-emerald-800 ring-emerald-200",
  A: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  B: "bg-sky-50 text-sky-700 ring-sky-200",
  C: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  D: "bg-amber-50 text-amber-800 ring-amber-200",
  E: "bg-orange-50 text-orange-700 ring-orange-200",
  F: "bg-red-50 text-red-700 ring-red-200",
};

export function GradeBadge({ grade, size = "sm", className }: { grade: Grade | null; size?: "sm" | "lg"; className?: string }) {
  if (!grade) return <span className="text-slate-400">—</span>;
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-lg font-bold ring-1 ring-inset",
        size === "sm" ? "min-w-8 px-1.5 py-0.5 text-xs" : "min-w-14 px-3 py-1.5 text-2xl",
        TONES[grade],
        className,
      )}
    >
      {grade}
    </span>
  );
}
