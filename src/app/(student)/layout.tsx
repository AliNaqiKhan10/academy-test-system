import Link from "next/link";
import { NavigationTracker } from "@/components/back-link";
import { StudentNav } from "@/components/student-nav";
import { BrandLogo } from "@/components/brand-logo";
import { LiveRefresh } from "@/components/live-refresh";
import { SignOutButton } from "@/components/sign-out-button";
import { brand } from "@/config/brand";
import { requireStudent } from "@/lib/auth/session";
import { initials } from "@/lib/utils";

export default async function StudentLayout({ children }: LayoutProps<"/">) {
  const user = await requireStudent();
  return (
    <div className="app-backdrop flex min-h-screen flex-col print:bg-white">
      <header className="sticky top-0 z-30 border-b border-slate-200/60 bg-white/70 backdrop-blur-xl print:hidden">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3 sm:gap-6">
            <Link href="/dashboard" className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
              <BrandLogo size={34} />
            </Link>
            <StudentNav />
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold leading-tight text-slate-900">{user.fullName}</p>
              <p className="text-xs text-slate-500">{user.batchName ?? "No class assigned"}</p>
            </div>
            <span
              aria-hidden
              className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-sm font-bold text-white shadow-[var(--shadow-glow)] ring-2 ring-white"
            >
              {initials(user.fullName)}
            </span>
            <SignOutButton compact />
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8 print:p-0">
        {children}
      </main>
      <footer className="py-8 text-center text-xs text-slate-400 print:hidden">
        <span className="font-medium text-slate-500">{brand.name}</span>
        {brand.supportEmail && (
          <>
            {" · "}
            <a href={`mailto:${brand.supportEmail}`} className="hover:text-brand hover:underline">
              {brand.supportEmail}
            </a>
          </>
        )}
      </footer>
      <LiveRefresh />
      <NavigationTracker />
    </div>
  );
}
