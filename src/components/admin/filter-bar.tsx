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

/** URL-driven filter selects: every change updates the query string. */
export function FilterBar({ filters, search }: { filters: FilterDef[]; search?: { name: string; placeholder: string } }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  const update = (name: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(name, value);
    else next.delete(name);
    next.delete("page");
    startTransition(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
  };

  const active = filters.some((f) => params.get(f.name)) || (search && params.get(search.name));

  return (
    <div className={cn("mb-4 flex flex-wrap items-end gap-3 transition-opacity", pending && "opacity-60")}>
      {search && (
        <label className="min-w-48 flex-1">
          <span className="mb-1 block text-xs font-medium text-slate-500">Search</span>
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
            className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm shadow-sm placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-200"
          />
        </label>
      )}
      {filters.map((filter) => (
        <label key={filter.name} className="min-w-36 flex-1 sm:flex-none">
          <span className="mb-1 block text-xs font-medium text-slate-500">{filter.label}</span>
          <Select value={params.get(filter.name) ?? ""} onChange={(event) => update(filter.name, event.target.value)}>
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
