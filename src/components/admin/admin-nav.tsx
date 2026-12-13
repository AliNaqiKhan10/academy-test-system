"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, BookOpen, CalendarRange, GraduationCap, LayoutDashboard, Layers, Users } from "lucide-react";
import { cn } from "@/lib/utils";

export const ADMIN_NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/tests", label: "Tests", icon: CalendarRange },
  { href: "/admin/results", label: "Results", icon: Award },
  { href: "/admin/phases", label: "Phases", icon: Layers },
  { href: "/admin/subjects", label: "Subjects", icon: BookOpen },
  { href: "/admin/classes", label: "Classes", icon: GraduationCap },
  { href: "/admin/students", label: "Students", icon: Users },
] as const;

export function AdminNav({
  orientation = "vertical",
  tone = "light",
}: {
  orientation?: "vertical" | "horizontal";
  tone?: "light" | "dark";
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin">
      <ul className={cn(orientation === "vertical" ? "space-y-1" : "flex gap-1.5 overflow-x-auto px-4 pb-2.5")}>
        {ADMIN_NAV.map((item) => {
          const { href, label, icon: Icon } = item;
          const active = "exact" in item ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2",
                  tone === "dark"
                    ? active
                      ? "bg-white text-brand-800 shadow-lg shadow-black/15 focus-visible:ring-white"
                      : "text-white/75 hover:bg-white/10 hover:text-white focus-visible:ring-white"
                    : active
                      ? "bg-gradient-to-b from-brand-600 to-brand-700 text-white shadow-[var(--shadow-glow)] focus-visible:ring-brand"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-brand",
                )}
              >
                <Icon className={cn("h-[18px] w-[18px]", tone === "dark" && active && "text-brand")} aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
