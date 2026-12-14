"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { cn } from "@/lib/utils";

export type FilterDef = {
  name: string;
  label: string;
  options: { value: string; label: string }[];
  allLabel?: string;
};

/**
 * URL-driven filter selects: every change updates the query string.
 * `current` holds values the page picked itself (defaults); they are written
 * into the URL on the next change so the page can load everything at once.
 */
export function FilterBar({
  filters,
  search,
  current,
}: {
  filters: FilterDef[];
  search?: { name: string; placeholder: string };
  current?: Record<string, string>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  const update = (name: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, currentValue] of Object.entries(current ?? {})) if (!next.has(key)) next.set(key, currentValue);
    if (value) next.set(name, value);
    else next.delete(name);
    next.delete("page");
    startTransition(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
  };

  const active = filters.some((f) => params.get(f.name)) || (search && params.get(search.name));

  return (
    <div className={cn("mb-5 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200/70 bg-white/80 p-3 shadow-[var(--shadow-soft)] backdrop-blur transition-opacity", pending && "opacity-60")}>
      {search && (
        <label className="min-w-48 flex-1">
          <span className="mb-1 block text-xs font-semibold text-slate-500">Search</span>
          <input
            type="search"
            key={params.get(search.name) ?? ""}
            defaultValue={params.get(search.name) ?? ""}
            placeholder={search.placeholder}
            onKeyDown={(event) => {
              if (event.key === "Enter") update(search.name, event.currentTarget.value.trim());
            }}
            onBlur={(event) => {
              if ((params.get(search.name) ?? "") !== event.currentTarget.value.trim()) {
                update(search.name, event.currentTarget.value.trim());
              }
            }}
            className="block h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm transition placeholder:text-slate-400 hover:border-slate-300 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100"
          />
        </label>
      )}
      {filters.map((filter) => (
        <label key={filter.name} className="min-w-36 flex-1 sm:flex-none">
          <span className="mb-1 block text-xs font-semibold text-slate-500">{filter.label}</span>
          <Select value={params.get(filter.name) ?? current?.[filter.name] ?? ""} onChange={(event) => update(filter.name, event.target.value)}>
            <option value="">{filter.allLabel ?? "All"}</option>
            {filter.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </label>
      ))}
      {active && (
        <Button
          variant="ghost"
          onClick={() => startTransition(() => router.replace(pathname, { scroll: false }))}
          className="text-slate-500"
        >
          <X className="h-4 w-4" aria-hidden />
          Clear
        </Button>
      )}
    </div>
  );
}
