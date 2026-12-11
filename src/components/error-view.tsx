"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";

/** Friendly error UI. Never shows raw error details to users. */
export function ErrorView({ retry, digest, homeHref = "/" }: { retry: () => void; digest?: string; homeHref?: string }) {
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
        <AlertTriangle className="h-7 w-7" aria-hidden />
      </span>
      <h1 className="mt-4 text-xl font-semibold text-slate-900">Something went wrong</h1>
      <p className="mt-2 text-sm text-slate-500">
        We couldn&apos;t load this page. Please try again; if it keeps happening, contact the academy office.
      </p>
      {digest && <p className="mt-2 font-mono text-xs text-slate-400">Reference: {digest}</p>}
      <div className="mt-6 flex gap-2">
        <Button onClick={() => retry()}>
          <RotateCcw className="h-4 w-4" aria-hidden />
          Try again
        </Button>
        <Link href={homeHref} className={buttonClasses("outline")}>
          Go home
        </Link>
      </div>
    </div>
  );
}
