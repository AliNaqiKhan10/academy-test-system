import type { Metadata } from "next";
import Link from "next/link";
import { Compass } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { buttonClasses } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <BrandLogo size={40} />
      <span className="mt-10 flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand">
        <Compass className="h-7 w-7" aria-hidden />
      </span>
      <p className="mt-4 text-sm font-semibold text-brand">404</p>
      <h1 className="mt-1 text-2xl font-semibold text-slate-900">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-500">The page you&apos;re looking for doesn&apos;t exist or has moved.</p>
      <Link href="/" className={buttonClasses("primary", "md", "mt-6")}>
        Go to my home page
      </Link>
    </main>
  );
}
