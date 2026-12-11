"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { ActionState } from "@/lib/validation/auth";

type Action = (prev: ActionState, formData: FormData) => Promise<NonNullable<ActionState>>;

/**
 * A button that asks for confirmation, then runs a Server Action with the
 * given fields and shows a toast with the result.
 */
export function ConfirmAction({
  action,
  fields,
  title,
  description,
  confirmLabel = "Confirm",
  tone = "danger",
  children,
  buttonProps,
}: {
  action: Action;
  fields: Record<string, string>;
  title: string;
  description: string;
  confirmLabel?: string;
  tone?: "danger" | "primary";
  children: ReactNode;
  buttonProps?: ButtonProps;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const run = () =>
    startTransition(async () => {
      const formData = new FormData();
      Object.entries(fields).forEach(([key, value]) => formData.set(key, value));
      const result = await action(null, formData);
      if (result.ok) {
        toast.success(result.message ?? "Done.");
        setOpen(false);
        router.refresh();
      } else {
        toast.error(result.message ?? "Something went wrong.");
      }
    });

  return (
    <>
      <Button variant="ghost" size="sm" {...buttonProps} onClick={() => setOpen(true)}>
        {children}
      </Button>
      <Dialog open={open} onClose={() => !pending && setOpen(false)} title={title} description={description} size="sm">
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            Cancel
          </Button>
          <Button variant={tone} onClick={run} loading={pending}>
            {confirmLabel}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
