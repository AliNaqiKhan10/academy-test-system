import { CalendarClock, CheckCircle2, Clock, PauseCircle, XCircle } from "lucide-react";
import { STATUS_LABELS, type TestStatus } from "@/lib/status";
import { cn } from "@/lib/utils";

const styles: Record<TestStatus, string> = {
  today: "bg-amber-50 text-amber-800 ring-amber-200",
  upcoming: "bg-sky-50 text-sky-800 ring-sky-200",
  done: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  cancelled: "bg-slate-100 text-slate-600 ring-slate-200",
  postponed: "bg-violet-50 text-violet-800 ring-violet-200",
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
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
        styles[status],
        className,
      )}
    >
      {status === "today" ? (
        <span className="relative flex h-2 w-2" aria-hidden>
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
        </span>
      ) : (
        <Icon className="h-3.5 w-3.5" aria-hidden />
      )}
      {STATUS_LABELS[status]}
    </span>
  );
}
