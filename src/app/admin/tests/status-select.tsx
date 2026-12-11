"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Select } from "@/components/ui/form";
import type { ManualStatusDb } from "@/types/database";
import { setTestStatus } from "../actions/tests";

/** Inline status override: Automatic (date-based), Done, Cancelled or Postponed. */
export function StatusSelect({ id, value, label }: { id: string; value: ManualStatusDb | null; label: string }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return (
    <Select
      aria-label={`Status for ${label}`}
      value={value ?? "auto"}
      disabled={pending}
      className="h-8 w-36 text-xs"
      onChange={(event) => {
        const formData = new FormData();
        formData.set("id", id);
        formData.set("manual_status", event.target.value);
        startTransition(async () => {
          const result = await setTestStatus(null, formData);
          if (result.ok) {
            toast.success(result.message);
            router.refresh();
          } else {
            toast.error(result.message);
          }
        });
      }}
    >
      <option value="auto">Automatic</option>
      <option value="done">Mark done</option>
      <option value="cancelled">Cancelled</option>
      <option value="postponed">Postponed</option>
    </Select>
  );
}
