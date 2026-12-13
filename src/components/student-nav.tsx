"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/dashboard", label: "Tests", icon: CalendarDays, match: ["/dashboard", "/tests"] },
  { href: "/results", label: "Results", icon: Award, match: ["/results"] },
];

export function StudentNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main">
      <ul className="flex items-center gap-1">
        {ITEMS.map(({ href, label, icon: Icon, match }) => {
          const active = match.some((base) => pathname === base || pathname.startsWith(`${base}/`));
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:px-3",
                  active ? "bg-brand-50 text-brand-700" : "text-slate-500 hover:bg-slate-100 hover:text-slate-900",
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
