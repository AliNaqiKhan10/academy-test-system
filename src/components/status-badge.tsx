import { CalendarClock, CheckCircle2, Clock, PauseCircle, XCircle } from "lucide-react";
import { STATUS_LABELS, type TestStatus } from "@/lib/status";
import { cn } from "@/lib/utils";

const styles: Record<TestStatus, string> = {
  today: "bg-amber-100 text-amber-800 ring-amber-200",
  upcoming: "bg-sky-100 text-sky-800 ring-sky-200",
  done: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  cancelled: "bg-slate-200 text-slate-700 ring-slate-300",
  postponed: "bg-violet-100 text-violet-800 ring-violet-200",
};

const icons = {
  today: Clock,
  upcoming: CalendarClock,
  done: CheckCircle2,
  cancelled: XCircle,
  postponed: PauseCircle,
} satisfies Record<TestStatus, unknown>;

export function StatusBadge({ status, className }: { status: TestStatus; className?: string }) {
  const Icon = icons[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset",
        styles[status],
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {STATUS_LABELS[status]}
    </span>
  );
}
