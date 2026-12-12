"use client";

import { useFormStatus } from "react-dom";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { cn } from "@/lib/utils";

function Submit({ compact, className }: { compact?: boolean; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(
        "inline-flex items-center gap-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60",
        compact ? "h-9 w-9 justify-center" : "h-9 px-3",
        className,
      )}
      aria-label="Sign out"
    >
      <LogOut className="h-4 w-4" aria-hidden />
      {!compact && <span>{pending ? "Signing out…" : "Sign out"}</span>}
    </button>
  );
}

export function SignOutButton({ compact, className }: { compact?: boolean; className?: string }) {
  return (
    <form action={signOut}>
      <Submit compact={compact} className={className} />
    </form>
  );
}
