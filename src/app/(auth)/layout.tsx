import { CalendarCheck, BookOpenCheck, BarChart3 } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { brand } from "@/config/brand";

const highlights = [
  { icon: CalendarCheck, text: "See today's and upcoming tests at a glance" },
  { icon: BookOpenCheck, text: "Full syllabus for every test, always current" },
  { icon: BarChart3, text: "Track progress through each phase" },
];

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main id="main" className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-brand-800 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-2xl"
        />
        <div
          aria-hidden
          className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-brand/60 blur-3xl"
        />
        <div className="relative flex items-center gap-3">
          <BrandLogo size={44} showName={false} />
          <span className="text-lg font-semibold">{brand.name}</span>
        </div>
        <div className="relative max-w-md">
          <h2 className="text-3xl font-semibold leading-tight">{brand.tagline}</h2>
          <ul className="mt-8 space-y-4">
            {highlights.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-white/90">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-white/70">
          © {new Date().getFullYear()} {brand.name}
        </p>
      </section>

      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <BrandLogo size={40} />
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}
