import { BarChart3, BookOpenCheck, CalendarCheck, CheckCircle2, Clock } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { brand } from "@/config/brand";

const highlights = [
  { icon: CalendarCheck, text: "Today's and upcoming tests at a glance" },
  { icon: BookOpenCheck, text: "The full syllabus for every test, always current" },
  { icon: BarChart3, text: "Progress through every phase of the session" },
];

/** Decorative preview of the student view. Purely visual. */
function SchedulePreview() {
  return (
    <div aria-hidden className="relative mt-12 hidden h-52 xl:block">
      <div className="absolute left-0 top-6 w-72 -rotate-3 rounded-2xl bg-white/95 p-4 text-slate-900 shadow-2xl shadow-black/30">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 flex-col items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200">
            <span className="text-[0.6rem] font-bold uppercase">Mon</span>
            <span className="text-lg font-bold leading-none">14</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-slate-400">Phase 6</p>
            <p className="font-semibold">Mathematics</p>
          </div>
          <span className="flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[0.65rem] font-semibold text-amber-800 ring-1 ring-amber-200">
            <Clock className="h-3 w-3" /> Today
          </span>
        </div>
        <div className="mt-3 flex flex-wrap gap-1">
          {["Chapter 5", "Exercise 5.2", "Theorems"].map((t) => (
            <span key={t} className="rounded-md bg-slate-100 px-2 py-0.5 text-[0.7rem] font-medium text-slate-600">
              {t}
            </span>
          ))}
        </div>
      </div>
      <div className="absolute left-[17rem] top-0 w-56 rotate-3 rounded-2xl bg-white/95 p-4 text-slate-900 shadow-2xl shadow-black/30">
        <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-slate-400">Phase 5</p>
        <div className="mt-1 flex items-center justify-between">
          <p className="font-semibold">8 of 9 done</p>
          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full w-[88%] rounded-full bg-gradient-to-r from-brand-400 to-brand" />
        </div>
      </div>
    </div>
  );
}

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main id="main" className="app-backdrop grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="brand-gradient relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-16">
        <div aria-hidden className="dot-grid absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_75%)]" />
        <div aria-hidden className="absolute -right-20 top-1/3 h-72 w-72 rounded-full border border-white/10" />
        <div aria-hidden className="absolute -right-8 top-[38%] h-48 w-48 rounded-full border border-white/10" />

        <div className="relative flex items-center gap-3">
          <span className="rounded-full bg-white/95 p-0.5 shadow-lg shadow-black/20">
            <BrandLogo size={36} showName={false} />
          </span>
          <span className="text-lg font-semibold tracking-tight">{brand.name}</span>
        </div>

        <div className="relative max-w-lg">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90 ring-1 ring-inset ring-white/15 backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            Student test portal
          </p>
          <h2 className="text-4xl font-semibold leading-[1.15] xl:text-5xl">{brand.tagline}</h2>
          <ul className="mt-8 space-y-3.5">
            {highlights.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-white/90">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 ring-1 ring-inset ring-white/15">
                  <Icon className="h-[18px] w-[18px]" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
          <SchedulePreview />
        </div>

        <p className="relative text-sm text-white/60">
          © {new Date().getFullYear()} {brand.name}
        </p>
      </section>

      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md animate-rise">
          <div className="mb-8 flex justify-center lg:hidden">
            <BrandLogo size={44} />
          </div>
          <div className="rounded-3xl border border-slate-200/70 bg-white/90 p-7 shadow-[var(--shadow-lift)] backdrop-blur sm:p-9">
            {children}
          </div>
          <p className="mt-6 text-center text-xs text-slate-400">
            Accounts are created by the academy. Need help? Ask at the office.
          </p>
        </div>
      </section>
    </main>
  );
}
