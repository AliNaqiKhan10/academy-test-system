import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { LiveRefresh } from "@/components/live-refresh";
import { SignOutButton } from "@/components/sign-out-button";
import { brand } from "@/config/brand";
import { requireStudent } from "@/lib/auth/session";
import { initials } from "@/lib/utils";

export default async function StudentLayout({ children }: LayoutProps<"/">) {
  const user = await requireStudent();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/dashboard" className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
            <BrandLogo size={32} />
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium leading-tight text-slate-900">{user.fullName}</p>
              <p className="text-xs text-slate-500">{user.batchName ?? "No class assigned"}</p>
            </div>
            <span
              aria-hidden
              className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800"
            >
              {initials(user.fullName)}
            </span>
            <SignOutButton compact />
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        {brand.name}
        {brand.supportEmail && (
          <>
            {" · "}
            <a href={`mailto:${brand.supportEmail}`} className="hover:underline">
              {brand.supportEmail}
            </a>
          </>
        )}
      </footer>
      <LiveRefresh />
    </div>
  );
}
