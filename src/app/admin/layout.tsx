import Link from "next/link";
import { AdminNav } from "@/components/admin/admin-nav";
import { BrandLogo } from "@/components/brand-logo";
import { SignOutButton } from "@/components/sign-out-button";
import { brand } from "@/config/brand";
import { requireAdmin } from "@/lib/auth/session";
import { initials } from "@/lib/utils";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireAdmin();
  return (
    <div className="app-backdrop min-h-screen lg:grid lg:grid-cols-[16.5rem_1fr] print:block print:bg-white">
      <aside className="brand-gradient sticky top-0 hidden h-screen print:!hidden overflow-hidden text-white lg:flex lg:flex-col">
        <div aria-hidden className="dot-grid absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_40%)]" />
        <div className="relative flex h-20 items-center gap-3 px-5">
          <Link
            href="/admin"
            className="flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <span className="rounded-xl bg-white/95 p-1 shadow-lg shadow-black/20">
              <BrandLogo size={30} showName={false} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{brand.shortName}</span>
              <span className="block text-xs text-white/60">Admin panel</span>
            </span>
          </Link>
        </div>
        <div className="relative flex-1 px-3 py-3">
          <AdminNav tone="dark" />
        </div>
        <div className="relative m-3 rounded-2xl bg-white/10 p-3 ring-1 ring-inset ring-white/10 backdrop-blur">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-slate-900">
              {initials(user.fullName)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user.fullName}</p>
              <p className="truncate text-xs text-white/60">{user.email}</p>
            </div>
            <SignOutButton compact className="text-white/80 hover:bg-white/10 hover:text-white" />
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200/60 bg-white/75 backdrop-blur-xl lg:hidden print:hidden">
          <div className="flex h-14 items-center justify-between px-4">
            <BrandLogo size={28} />
            <SignOutButton compact />
          </div>
          <AdminNav orientation="horizontal" />
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-10 print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
